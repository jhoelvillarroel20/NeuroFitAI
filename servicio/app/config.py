"""Rutas y variables de entorno del servicio."""
import os
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
RUTA_MODELO = RAIZ / "modelo" / "modelo.joblib"
RUTA_METRICAS = RAIZ / "modelo" / "metricas.json"
RUTA_LIB_ASM = RAIZ / "motor" / "libneurofit.so"
RUTA_PESOS_ASM = RAIZ / "modelo" / "lr_pesos.json"
RUTA_DB = Path(os.getenv("NEUROFIT_DB", RAIZ / "datos" / "neurofit.db"))
RUTA_DATASET_REAL = RAIZ / "datos" / "dataset_real.csv"
CORS_ORIGINS = [o.strip() for o in os.getenv("CORS_ORIGINS", "http://localhost:3000").split(",") if o.strip()]

# PIN opcional para ver el historial (recomendado cuando la web se comparte por internet).
# Si está vacío, el historial es abierto (uso local).
ADMIN_PIN = os.getenv("ADMIN_PIN", "")
