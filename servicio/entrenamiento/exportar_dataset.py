"""Convierte las evaluaciones etiquetadas desde la web en datos/dataset_real.csv.

Incluye la columna `persona` (el alias que escribió cada participante) para que el
entrenamiento pueda validar SEPARANDO personas, y `creado_en` para trazabilidad.
"""
import pandas as pd

from app import db
from app.caracteristicas import NOMBRES
from app.config import RUTA_DATASET_REAL

filas = db.etiquetadas()
if not filas:
    raise SystemExit("Aún no hay evaluaciones etiquetadas. Etiquétalas en la pantalla de resultados.")
df = pd.DataFrame(filas)[NOMBRES + ["nivel", "persona", "creado_en"]]
RUTA_DATASET_REAL.parent.mkdir(parents=True, exist_ok=True)
df.to_csv(RUTA_DATASET_REAL, index=False)
print(f"{len(df)} muestras guardadas en {RUTA_DATASET_REAL}")
print("\nMuestras por nivel (0 Óptimo, 1 Estrés, 2 Fatiga):")
print(df["nivel"].value_counts().sort_index().to_string())
sin_alias = int((df["persona"] == "").sum())
print(f"\nParticipantes distintos: {df.loc[df['persona'] != '', 'persona'].nunique()}  |  filas sin alias: {sin_alias}")
if sin_alias:
    print("AVISO: las filas sin alias impiden validar por persona. Pide un alias o código (P01, P02...) a cada participante.")
