"""Genera un dataset SIMULADO para poder arrancar el proyecto.

IMPORTANTE: son datos inventados a partir de rangos razonables de la literatura
(parpadeo, PERCLOS, tiempo de reacción). Sirven para probar el sistema completo,
pero NO para afirmar que el modelo detecta fatiga real. Para la versión final
recolecta datos reales (ver README, sección "Datos reales").
"""
import numpy as np
import pandas as pd

from app.caracteristicas import CARACTERISTICAS, NOMBRES

# (media, desviación) por nivel: 0 Óptimo, 1 Estrés moderado, 2 Fatiga severa
PERFILES = {
    0: dict(tasa_parpadeo=(16, 4), dur_parpadeo_ms=(150, 35), perclos=(0.04, 0.025), vel_sacada=(2.6, 0.5),
            inestabilidad_fijacion=(0.010, 0.004), tr_medio_ms=(260, 35), tr_desv_ms=(45, 15),
            tasa_errores=(0.04, 0.04), desv_trazo=(0.06, 0.02), jerk_medio=(28, 8)),
    1: dict(tasa_parpadeo=(22, 6), dur_parpadeo_ms=(210, 50), perclos=(0.09, 0.04), vel_sacada=(2.2, 0.55),
            inestabilidad_fijacion=(0.016, 0.006), tr_medio_ms=(320, 50), tr_desv_ms=(75, 25),
            tasa_errores=(0.12, 0.08), desv_trazo=(0.09, 0.03), jerk_medio=(40, 11)),
    2: dict(tasa_parpadeo=(12, 7), dur_parpadeo_ms=(330, 80), perclos=(0.20, 0.07), vel_sacada=(1.7, 0.5),
            inestabilidad_fijacion=(0.026, 0.009), tr_medio_ms=(430, 80), tr_desv_ms=(130, 40),
            tasa_errores=(0.28, 0.12), desv_trazo=(0.14, 0.045), jerk_medio=(55, 15)),
}


def generar(n_por_nivel: int = 400, semilla: int = 7) -> pd.DataFrame:
    rng = np.random.default_rng(semilla)
    bloques = []
    for nivel, perfil in PERFILES.items():
        datos = {}
        for nombre in NOMBRES:
            media, desv = perfil[nombre]
            lo, hi, _ = CARACTERISTICAS[nombre]
            datos[nombre] = np.clip(rng.normal(media, desv, n_por_nivel), lo, hi)
        bloque = pd.DataFrame(datos)
        bloque["nivel"] = nivel
        bloques.append(bloque)
    df = pd.concat(bloques, ignore_index=True)
    # 5 % de etiquetas ruidosas: en la vida real los límites entre niveles se mezclan
    ruido = rng.random(len(df)) < 0.05
    df.loc[ruido, "nivel"] = rng.integers(0, 3, int(ruido.sum()))
    return df.sample(frac=1, random_state=semilla).reset_index(drop=True)
