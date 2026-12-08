"""Genera documentacion/tablas_generadas.tex a partir de los datos REALES del proyecto
(pesos del modelo, métricas, perfiles del dataset simulado y una prueba de escritorio).
Ejecutar desde la carpeta docs/:   python generar_tablas.py
"""
import json
import math
import sys
from pathlib import Path

import numpy as np

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "servicio"))
from entrenamiento.generar_datos import PERFILES  # noqa: E402
from app.caracteristicas import NOMBRES  # noqa: E402

M = json.loads((RAIZ / "servicio/modelo/metricas.json").read_text(encoding="utf-8"))
P = json.loads((RAIZ / "servicio/modelo/lr_pesos.json").read_text(encoding="utf-8"))
mu, sg, W, b = (np.array(P[k]) for k in ("mu", "sigma", "W", "b"))

LEGIBLE = {
    "tasa_parpadeo": "Frecuencia de parpadeo (/min)", "dur_parpadeo_ms": "Duración del parpadeo (ms)",
    "perclos": "PERCLOS (fracción)", "vel_sacada": "Velocidad de sacada (ojo/s)",
    "inestabilidad_fijacion": "Inestabilidad de fijación (ojo)", "tr_medio_ms": "Tiempo de reacción medio (ms)",
    "tr_desv_ms": "Desviación del tiempo de reacción (ms)", "tasa_errores": "Tasa de errores (fracción)",
    "desv_trazo": "Desviación del trazo (radios)", "jerk_medio": "Jerk medio (radios/s$^3$)",
}
CORTO = {"tasa_parpadeo": "Parpadeo", "dur_parpadeo_ms": "Dur. parp.", "perclos": "PERCLOS", "vel_sacada": "Sacada",
         "inestabilidad_fijacion": "Fijación", "tr_medio_ms": "TR medio", "tr_desv_ms": "TR desv.",
         "tasa_errores": "Errores", "desv_trazo": "Desv. trazo", "jerk_medio": "Jerk"}


def f(v, d=4):
    s = f"{v:.{d}f}"
    return s.replace("-", "$-$")


def sci(v):
    m, e = f"{v:.4e}".split("e")
    return f"${m}\\times10^{{{int(e)}}}$"


def tabla(etiqueta, titulo, cols, filas, nota=None, ancho_cols=None):
    spec = "|" + "|".join(ancho_cols or ["l"] + ["c"] * (len(cols) - 1)) + "|"
    out = ["\\begin{table}[H]", "\\centering", "\\setlength{\\arrayrulewidth}{0.8pt}", "\\renewcommand{\\arraystretch}{1.25}",
           f"\\caption{{{titulo}}}", f"\\label{{{etiqueta}}}", "{\\small", f"\\begin{{tabular}}{{{spec}}}", "\\hline",
           "\\rowcolor[gray]{0.9}" + " & ".join(f"\\textbf{{{c}}}" for c in cols) + " \\\\", "\\hline"]
    for fila in filas:
        out.append(" & ".join(str(c) for c in fila) + " \\\\ \\hline")
    out += ["\\end{tabular}}", "\\end{table}", ""]
    return "\n".join(out)


T = []
NIV = ["Óptimo", "Estrés moderado", "Fatiga severa"]

# 1) perfiles del dataset simulado
filas = [[LEGIBLE[n]] + [f"{PERFILES[k][n][0]:g} $\\pm$ {PERFILES[k][n][1]:g}" for k in range(3)] for n in NOMBRES]
T.append(tabla("tab:perfiles", "Perfiles (media $\\pm$ desviación estándar) usados para generar el dataset simulado",
               ["Característica"] + NIV, filas, ancho_cols=["p{0.38\\textwidth}", "c", "c", "c"]))

# 2) parámetros del modelo lineal
filas = [[LEGIBLE[n], f(mu[i], 4), f(sg[i], 4), f(W[0][i], 3), f(W[1][i], 3), f(W[2][i], 3)] for i, n in enumerate(NOMBRES)]
filas.append(["Sesgo $b_k$", "--", "--", f(b[0], 4), f(b[1], 4), f(b[2], 4)])
T.append(tabla("tab:pesos", "Parámetros exportados al motor: media y desviación del escalador y pesos de la regresión logística",
               ["Característica", "$\\mu_i$", "$\\sigma_i$", "$W_{0i}$ (Óptimo)", "$W_{1i}$ (Estrés)", "$W_{2i}$ (Fatiga)"], filas,
               ancho_cols=["p{0.32\\textwidth}", "c", "c", "c", "c", "c"]))

# 3) prueba de escritorio
x = np.array([12, 330, 0.20, 1.7, 0.026, 430, 130, 0.28, 0.14, 55.0])
z = (x - mu) / sg
l = W @ z + b
m = l.max()
d = l - m
e = np.exp(d)
s = e.sum()
p = e / s
idx = 100 * (0.5 * p[1] + p[2])
filas = [[LEGIBLE[n], f"{x[i]:g}", f"{mu[i]:.4f}", f"{sg[i]:.4f}", f(z[i], 6)] for i, n in enumerate(NOMBRES)]
T.append(tabla("tab:escritorio_z", "Prueba de escritorio, paso 1: estandarización $z_i=(x_i-\\mu_i)/\\sigma_i$ (instrucciones \\texttt{movsd}, \\texttt{subsd}, \\texttt{divsd})",
               ["Característica", "$x_i$", "$\\mu_i$", "$\\sigma_i$", "$z_i$"], filas, ancho_cols=["p{0.38\\textwidth}", "c", "c", "c", "c"]))
# términos del producto punto para cada clase
filas = []
for i, n in enumerate(NOMBRES):
    filas.append([CORTO[n], f(z[i], 6)] + [f(W[k][i] * z[i], 6) for k in range(3)])
filas.append(["Suma de términos", ""] + [f((W[k] * z).sum(), 6) for k in range(3)])
filas.append(["Sesgo $b_k$", ""] + [f(b[k], 4) for k in range(3)])
filas.append(["\\textbf{Puntaje $l_k$}", ""] + [f"\\textbf{{{f(l[k], 6)}}}" for k in range(3)])
T.append(tabla("tab:escritorio_l", "Prueba de escritorio, paso 2: términos $W_{ki}\\,z_i$ y puntajes $l_k=b_k+\\sum_i W_{ki}z_i$ (bucle \\texttt{.producto\\_punto})",
               ["Término", "$z_i$", "$k=0$", "$k=1$", "$k=2$"], filas, ancho_cols=["l", "c", "c", "c", "c"]))
# exponencial x87 paso a paso
filas = []
for k in range(3):
    y = d[k] * math.log2(math.e)
    n = round(y)
    fr = y - n
    f2 = 2 ** fr - 1
    filas.append([f"$k={k}$", f(d[k], 6), f(y, 6), f"{n}", f(fr, 6), f(f2, 8), f(2 ** fr, 8), sci(e[k])])
T.append(tabla("tab:escritorio_exp", "Prueba de escritorio, paso 3: cálculo de $e^{l_k-\\max l}$ con la FPU x87 (macro \\texttt{EXP\\_X87})",
               ["Clase", "$x=l_k-\\max$", "$y=x\\log_2 e$", "$n$", "$y-n$", "\\texttt{F2XM1}", "$2^{y-n}$", "$e^{x}$ (FSCALE)"], filas,
               ancho_cols=["c"] * 8))
filas = [[f"$p_{k}$ ({NIV[k]})", sci(e[k]), f"{s:.8f}", f"{p[k]:.8f}" if p[k] > 1e-3 else sci(p[k])] for k in range(3)]
filas.append(["\\textbf{Índice}", "", "", f"\\textbf{{{idx:.4f}}}"])
T.append(tabla("tab:escritorio_p", "Prueba de escritorio, pasos 4 y 5: normalización softmax e índice $100\\,(0.5\\,p_1+p_2)$",
               ["Salida", "$e^{x_k}$", "$\\sum e^{x}$", "Valor"], filas, ancho_cols=["l", "c", "c", "c"]))

# 4) métricas
mc = np.array(M["matriz_confusion"])
filas = [[f"{NIV[i]}"] + [str(mc[i][j]) for j in range(3)] + [str(mc[i].sum())] for i in range(3)]
T.append(tabla("tab:confusion", "Matriz de confusión del Random Forest sobre el conjunto de prueba (240 muestras)",
               ["Real $\\downarrow$ / Predicho $\\rightarrow$"] + NIV + ["Total"], filas, ancho_cols=["l", "c", "c", "c", "c"]))
filas = []
for k in range(3):
    tp = mc[k][k]
    pr = tp / mc[:, k].sum()
    rc = tp / mc[k].sum()
    f1 = 2 * pr * rc / (pr + rc)
    filas.append([NIV[k], f"{pr:.3f}", f"{rc:.3f}", f"{f1:.3f}", str(mc[k].sum())])
filas.append(["\\textbf{Exactitud global}", "", "", f"\\textbf{{{M['exactitud']:.4f}}}", str(mc.sum())])
filas.append(["\\textbf{F1 macro}", "", "", f"\\textbf{{{M['f1_macro']:.4f}}}", ""])
T.append(tabla("tab:metricas_clase", "Precisión, exhaustividad (\\textit{recall}) y $F_1$ por clase", ["Clase", "Precisión", "Exhaustividad", "$F_1$", "Soporte"],
               filas, ancho_cols=["l", "c", "c", "c", "c"]))
filas = [[LEGIBLE[k], f"{v * 100:.1f}\\,\\%"] for k, v in M["importancias"].items()]
T.append(tabla("tab:importancias", "Importancia de cada característica en el Random Forest (suma $=100$\\,\\%)", ["Característica", "Importancia"], filas,
               ancho_cols=["p{0.5\\textwidth}", "c"]))
filas = [[k, f"{v:.4f}"] for k, v in M["f1_validacion"].items()]
T.append(tabla("tab:cv", "$F_1$ macro medio en validación cruzada estratificada de 5 pliegues (solo datos de entrenamiento)", ["Algoritmo", "$F_1$ macro"], filas,
               ancho_cols=["l", "c"]))

import re

destino = RAIZ / "docs/documentacion/tablas"
destino.mkdir(exist_ok=True)
for t in T:
    nombre = re.search(r"\\label\{tab:([a-z_]+)\}", t).group(1)
    (destino / f"{nombre}.tex").write_text("% ---- generado por docs/generar_tablas.py: no editar a mano ----\n" + t, encoding="utf-8")
print("tablas generadas:", len(T))
