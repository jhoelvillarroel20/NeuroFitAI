"""Traza paso a paso del motor en ensamblador (para la pantalla "Motor ASM").

El motor (neurofit.asm) solo devuelve el resultado final. Para MOSTRAR cómo llega a él, este módulo
reproduce en Python las mismas operaciones, en el mismo orden (estandarizar, puntajes, máximo,
exponencial con la reducción de rango de la FPU x87, softmax) y compara el resultado final con el que
entrega la rutina ensamblada de verdad. La coincidencia se informa en la respuesta.
"""
import json
import math
import re
import shutil
import subprocess
import time

from . import modelo, motor_asm
from .caracteristicas import NIVELES, NOMBRES
from .config import RAIZ, RUTA_PESOS_ASM

RUTA_ASM = RAIZ / "motor" / "neurofit.asm"
RUTA_OBJ = RAIZ / "motor" / "neurofit.o"
_info_cache: dict | None = None


def info_objeto() -> dict | None:
    """Número de instrucciones y bytes de código del objeto, leídos con objdump si está disponible."""
    global _info_cache
    if _info_cache is not None:
        return _info_cache or None
    _info_cache = {}
    if shutil.which("objdump") and RUTA_OBJ.exists():
        try:
            dis = subprocess.run(["objdump", "-d", "-M", "intel", str(RUTA_OBJ)], capture_output=True, text=True, timeout=10).stdout
            hdr = subprocess.run(["objdump", "-h", str(RUTA_OBJ)], capture_output=True, text=True, timeout=10).stdout
            instrucciones = len(re.findall(r"^\s+[0-9a-f]+:\t", dis, flags=re.M))
            m = re.search(r"\.text\s+([0-9a-f]+)", hdr)
            if instrucciones and m:
                _info_cache = {"instrucciones": instrucciones, "bytes_codigo": int(m.group(1), 16)}
        except (OSError, subprocess.SubprocessError):
            _info_cache = {}
    return _info_cache or None


def info() -> dict:
    return {
        "disponible": motor_asm.disponible(),
        "simbolo": "nf_clasificar",
        "objeto": info_objeto(),
        "fuente": RUTA_ASM.read_text(encoding="utf-8") if RUTA_ASM.exists() else "",
    }


def traza(datos: dict) -> dict:
    usados, peso_tactil = modelo.atenuar(datos)  # lo mismo que recibe el motor en /predecir
    x = [usados[n] for n in NOMBRES]
    p = json.loads(RUTA_PESOS_ASM.read_text(encoding="utf-8"))
    mu, sigma, W, b = p["mu"], p["sigma"], p["W"], p["b"]

    z = [(x[i] - mu[i]) / sigma[i] for i in range(10)]                                  # etapa 1
    terminos = [[W[k][i] * z[i] for i in range(10)] for k in range(3)]                  # etapa 2
    l = [b[k] + sum(terminos[k]) for k in range(3)]
    m = max(l)                                                                          # etapa 3
    exps = []                                                                           # etapa 4 (x87)
    for k in range(3):
        xk = l[k] - m
        y = xk * math.log2(math.e)          # fldl2e + fmulp
        n = round(y)                         # frndint (redondeo al más cercano, empates al par)
        f = y - n                            # fsub
        f2xm1 = 2.0 ** f - 1.0               # f2xm1
        pot = f2xm1 + 1.0                    # fld1 + faddp
        exps.append({"x": xk, "y": y, "n": n, "f": f, "f2xm1": f2xm1, "pot2f": pot, "valor": math.ldexp(pot, n)})  # fscale
    S = sum(e["valor"] for e in exps)
    probs = [e["valor"] / S for e in exps]                                              # etapa 5
    indice = 100.0 * (0.5 * probs[1] + probs[2])

    r = {
        "peso_tactil": peso_tactil,
        "nombres": NOMBRES,
        "x": x, "mu": mu, "sigma": sigma, "z": z,
        "terminos": terminos, "b": b, "puntajes": l, "maximo": m,
        "exponenciales": exps, "suma": S,
        "probabilidades": probs, "indice": indice,
        "nivel": NIVELES[max(range(3), key=probs.__getitem__)],
        "asm": None,
    }
    if motor_asm.disponible():
        pa, ia = motor_asm.clasificar(x)
        repeticiones = 2000
        t0 = time.perf_counter()
        for _ in range(repeticiones):
            motor_asm.clasificar(x)
        us = (time.perf_counter() - t0) / repeticiones * 1e6
        r["asm"] = {
            "probabilidades": pa, "indice": ia,
            "error_maximo": max(max(abs(a - c) for a, c in zip(pa, probs)), abs(ia - indice) / 100.0),
            "microsegundos_por_llamada": us,
        }
    return r
