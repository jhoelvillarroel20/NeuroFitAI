"""Entrena y guarda el modelo.

Uso (desde la carpeta servicio/):
    python -m entrenamiento.entrenar              # usa datos reales si hay suficientes, si no simulados
    python -m entrenamiento.entrenar --simulado   # fuerza datos simulados
    python -m entrenamiento.entrenar --real       # exige datos reales (datos/dataset_real.csv)
"""
import argparse
import json

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score
from sklearn.model_selection import GroupKFold, GroupShuffleSplit, StratifiedKFold, cross_val_score, train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

from app.caracteristicas import NIVELES, NOMBRES
from app.config import RUTA_DATASET_REAL, RUTA_METRICAS, RUTA_MODELO, RUTA_PESOS_ASM
from entrenamiento.generar_datos import generar

MINIMO_REAL = 60  # muestras mínimas para considerar un dataset real utilizable


def cargar_datos(modo: str):
    if modo != "simulado" and RUTA_DATASET_REAL.exists():
        df = pd.read_csv(RUTA_DATASET_REAL)
        if len(df) >= MINIMO_REAL and df["nivel"].nunique() == 3:
            return df, "real"
        if modo == "real":
            raise SystemExit(f"El dataset real tiene {len(df)} filas; se necesitan al menos {MINIMO_REAL} y los 3 niveles.")
    elif modo == "real":
        raise SystemExit(f"No existe {RUTA_DATASET_REAL}. Genera uno con: python -m entrenamiento.exportar_dataset")
    return generar(), "simulado"


def main():
    ap = argparse.ArgumentParser()
    grupo = ap.add_mutually_exclusive_group()
    grupo.add_argument("--real", action="store_true")
    grupo.add_argument("--simulado", action="store_true")
    args = ap.parse_args()
    modo = "real" if args.real else "simulado" if args.simulado else "auto"

    df, origen = cargar_datos(modo)
    X, y = df[NOMBRES].to_numpy(), df["nivel"].to_numpy()
    print(f"Datos {origen}: {len(df)} muestras")

    # Si hay alias de participante, se valida SEPARANDO personas: así una misma persona nunca
    # aparece a la vez en entrenamiento y en prueba (evita resultados inflados).
    grupos = None
    if "persona" in df.columns:
        p = df["persona"].fillna("").astype(str).str.strip()
        if (p != "").all() and p.nunique() >= 4:
            grupos = p.to_numpy()
    if grupos is not None:
        idx_ent, idx_prueba = next(GroupShuffleSplit(n_splits=1, test_size=0.25, random_state=7).split(X, y, grupos))
        if len(set(y[idx_ent])) < 3 or len(set(y[idx_prueba])) < 2:
            grupos = None
    if grupos is None:
        try:
            idx_ent, idx_prueba = train_test_split(np.arange(len(y)), test_size=0.2, stratify=y, random_state=7)
        except ValueError:
            idx_ent, idx_prueba = train_test_split(np.arange(len(y)), test_size=0.2, random_state=7)
        validacion_tipo = "estratificada"
    else:
        validacion_tipo = "por_persona"
        print(f"Validación por persona: {len(set(grupos))} participantes")
    X_ent, X_prueba, y_ent, y_prueba = X[idx_ent], X[idx_prueba], y[idx_ent], y[idx_prueba]

    candidatos = {
        "Random Forest": make_pipeline(StandardScaler(), RandomForestClassifier(
            n_estimators=300, max_depth=8, class_weight="balanced", random_state=7)),
        "Regresión Logística": make_pipeline(StandardScaler(), LogisticRegression(max_iter=2000)),
    }
    if grupos is not None:
        g_ent = grupos[idx_ent]
        validacion = GroupKFold(n_splits=max(2, min(5, len(set(g_ent)))))
        puntajes = {n: float(cross_val_score(m, X_ent, y_ent, cv=validacion, groups=g_ent, scoring="f1_macro").mean())
                    for n, m in candidatos.items()}
    else:
        validacion = StratifiedKFold(5, shuffle=True, random_state=7)
        puntajes = {n: float(cross_val_score(m, X_ent, y_ent, cv=validacion, scoring="f1_macro").mean())
                    for n, m in candidatos.items()}
    for n, v in puntajes.items():
        print(f"  {n}: F1 (validación cruzada) = {v:.3f}")
    mejor = max(puntajes, key=puntajes.get)

    modelo = candidatos[mejor].fit(X_ent, y_ent)
    pred = modelo.predict(X_prueba)
    exactitud = float(accuracy_score(y_prueba, pred))
    f1 = float(f1_score(y_prueba, pred, average="macro"))
    matriz = confusion_matrix(y_prueba, pred, labels=[0, 1, 2]).tolist()
    print(f"Mejor modelo: {mejor} | exactitud en prueba = {exactitud:.3f} | F1 macro = {f1:.3f}")

    # El modelo final se reentrena con todos los datos; las métricas son las de la prueba separada.
    modelo.fit(X, y)
    ultimo = modelo[-1]
    imp = ultimo.feature_importances_ if hasattr(ultimo, "feature_importances_") else np.abs(ultimo.coef_).mean(axis=0)
    imp = imp / imp.sum()

    # Pesos de la regresión logística para el motor en ensamblador (motor/neurofit.asm)
    lr = candidatos["Regresión Logística"].fit(X, y)
    escalador, clasificador = lr[0], lr[-1]
    assert list(clasificador.classes_) == [0, 1, 2], "el motor asm espera los 3 niveles"
    RUTA_PESOS_ASM.parent.mkdir(parents=True, exist_ok=True)
    RUTA_PESOS_ASM.write_text(json.dumps({
        "mu": escalador.mean_.tolist(), "sigma": escalador.scale_.tolist(),
        "W": clasificador.coef_.tolist(), "b": clasificador.intercept_.tolist(),
    }), encoding="utf-8")

    RUTA_MODELO.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump({"pipeline": modelo, "nombres": NOMBRES}, RUTA_MODELO)
    RUTA_METRICAS.write_text(json.dumps({
        "algoritmo": mejor,
        "origen_datos": origen,
        "n_muestras": int(len(df)),
        "validacion": validacion_tipo,
        "n_personas": int(len(set(grupos))) if grupos is not None else None,
        "exactitud": round(exactitud, 4),
        "f1_macro": round(f1, 4),
        "f1_validacion": {n: round(v, 4) for n, v in puntajes.items()},
        "matriz_confusion": matriz,
        "etiquetas": NIVELES,
        "importancias": {n: round(float(v), 4) for n, v in sorted(zip(NOMBRES, imp), key=lambda t: -t[1])},
    }, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Modelo guardado en {RUTA_MODELO}")


if __name__ == "__main__":
    main()
