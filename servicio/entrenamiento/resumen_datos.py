"""Resume los datos reales para calibrar el sistema.

Uso (desde servicio/):   python -m entrenamiento.resumen_datos

Muestra, por característica, la media y desviación en cada nivel y qué tan bien
separa Óptimo de Fatiga severa (d de Cohen). Si una característica casi no separa los
niveles con datos reales, revisa su medición o su umbral en web/lib/ocular.mjs.
"""
import numpy as np
import pandas as pd

from app.caracteristicas import CARACTERISTICAS, NIVELES, NOMBRES
from app.config import RUTA_DATASET_REAL

if not RUTA_DATASET_REAL.exists():
    raise SystemExit("Primero ejecuta: python -m entrenamiento.exportar_dataset")
df = pd.read_csv(RUTA_DATASET_REAL)
print(f"{len(df)} muestras, {df['nivel'].nunique()} niveles presentes")
print(df["nivel"].value_counts().sort_index().rename(dict(enumerate(NIVELES))).to_string(), "\n")

filas = []
for n in NOMBRES:
    fila = {"caracteristica": n, "unidad": CARACTERISTICAS[n][2]}
    for k in range(3):
        v = df.loc[df["nivel"] == k, n]
        fila[f"{NIVELES[k]} (media ± sd)"] = f"{v.mean():.3f} ± {v.std(ddof=1):.3f}" if len(v) > 1 else "—"
    a, b = df.loc[df["nivel"] == 0, n], df.loc[df["nivel"] == 2, n]
    if len(a) > 1 and len(b) > 1:
        sp = np.sqrt(((len(a) - 1) * a.var(ddof=1) + (len(b) - 1) * b.var(ddof=1)) / (len(a) + len(b) - 2))
        d = (b.mean() - a.mean()) / sp if sp > 0 else 0.0
        fila["d Óptimo→Fatiga"] = round(float(d), 2)
        fila["lectura"] = "separa bien" if abs(d) >= 0.8 else "separa algo" if abs(d) >= 0.4 else "casi no separa"
    filas.append(fila)
resumen = pd.DataFrame(filas)
pd.set_option("display.width", 220, "display.max_columns", 20)
print(resumen.to_string(index=False))
ruta = RUTA_DATASET_REAL.parent / "resumen_datos.csv"
resumen.to_csv(ruta, index=False)
print(f"\nGuardado en {ruta}")
