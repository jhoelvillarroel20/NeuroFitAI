"""Carga del modelo entrenado y predicción."""
import json
import os

import joblib
import numpy as np
from fastapi import HTTPException

from .caracteristicas import NIVELES, NOMBRES
from . import motor_asm
from .config import RUTA_METRICAS, RUTA_MODELO, RUTA_PESOS_ASM

_pipeline = None
_mu = None  # media de cada característica en el entrenamiento (para atenuar)

# Peso por defecto de las pruebas táctiles (0 a 1). 0.4 porque en laptop se hacen con trackpad, que es
# menos preciso que un dedo. Se puede cambiar al iniciar:  PESO_TACTIL=1 uvicorn app.main:app ...
PESO_TACTIL_DEFECTO = 0.4

# Métricas que dependen del dispositivo de entrada (dedo, trackpad o mouse)
TACTILES = ("tr_medio_ms", "tr_desv_ms", "tasa_errores", "desv_trazo", "jerk_medio")


def cargar() -> bool:
    global _pipeline, _mu
    _mu = json.loads(RUTA_PESOS_ASM.read_text(encoding="utf-8"))["mu"] if RUTA_PESOS_ASM.exists() else None
    if RUTA_MODELO.exists():
        _pipeline = joblib.load(RUTA_MODELO)["pipeline"]
        return True
    _pipeline = None
    return False


def atenuar(datos: dict) -> tuple[dict, float]:
    """Reduce la influencia de las métricas táctiles según la variable PESO_TACTIL (0 a 1).

    Acerca cada métrica táctil a su media de entrenamiento:  x' = mu + a * (x - mu).
    Con a = 1 no cambia nada; con a = 0 esas métricas dejan de influir. Por defecto a = 0.4. Solo se aplica al calcular
    el nivel: en el historial y en el CSV de datos reales se guardan los valores originales.
    """
    try:
        a = min(1.0, max(0.0, float(os.getenv("PESO_TACTIL", str(PESO_TACTIL_DEFECTO)))))
    except ValueError:
        a = 1.0
    if a >= 1.0 or _mu is None:
        return datos, 1.0
    ajustados = dict(datos)
    for i, nombre in enumerate(NOMBRES):
        if nombre in TACTILES:
            ajustados[nombre] = _mu[i] + a * (datos[nombre] - _mu[i])
    return ajustados, a


def esta_cargado() -> bool:
    return _pipeline is not None


def metricas() -> dict:
    if RUTA_METRICAS.exists():
        return json.loads(RUTA_METRICAS.read_text(encoding="utf-8"))
    return {}


def predecir(datos: dict, motor: str = "asm") -> dict:
    datos, peso_tactil = atenuar(datos)
    if motor == "asm" and motor_asm.disponible():
        probs, indice = motor_asm.clasificar([datos[n] for n in NOMBRES])
        nivel_id = max(range(3), key=probs.__getitem__)
        return {"nivel_id": nivel_id, "nivel": NIVELES[nivel_id], "indice": round(indice, 1),
                "probabilidades": [round(v, 4) for v in probs], "motor": "asm", "peso_tactil": peso_tactil}
    if _pipeline is None:
        raise HTTPException(503, "Modelo no entrenado. Ejecuta: python -m entrenamiento.entrenar")
    x = np.array([[datos[n] for n in NOMBRES]])
    p = _pipeline.predict_proba(x)[0]
    clases = list(_pipeline.classes_)
    probs = [float(p[clases.index(i)]) if i in clases else 0.0 for i in range(3)]
    nivel_id = int(np.argmax(probs))
    # Índice 0-100: valor esperado del nivel (Óptimo = 0, Estrés = 50, Fatiga = 100)
    indice = round(100 * (0.5 * probs[1] + 1.0 * probs[2]), 1)
    return {
        "nivel_id": nivel_id,
        "nivel": NIVELES[nivel_id],
        "indice": indice,
        "probabilidades": [round(v, 4) for v in probs],
        "motor": "sklearn",
        "peso_tactil": peso_tactil,
    }
