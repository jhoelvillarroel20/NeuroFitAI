"""Puente Python -> motor en ensamblador (motor/neurofit.asm) mediante ctypes.

Si la librería no está compilada (por ejemplo en Windows sin WSL), `disponible()`
devuelve False y el servicio usa scikit-learn automáticamente.
"""
import ctypes
import json

from .config import RUTA_LIB_ASM, RUTA_PESOS_ASM

_lib = None
_pesos = None


def cargar() -> bool:
    global _lib, _pesos
    _lib = _pesos = None
    if not (RUTA_LIB_ASM.exists() and RUTA_PESOS_ASM.exists()):
        return False
    try:
        lib = ctypes.CDLL(str(RUTA_LIB_ASM))
    except OSError:
        return False
    p = json.loads(RUTA_PESOS_ASM.read_text(encoding="utf-8"))
    D = ctypes.c_double
    lib.nf_clasificar.argtypes = [ctypes.POINTER(D)] * 6
    lib.nf_clasificar.restype = None
    _pesos = {
        "mu": (D * 10)(*p["mu"]),
        "sigma": (D * 10)(*p["sigma"]),
        "W": (D * 30)(*[v for fila in p["W"] for v in fila]),
        "b": (D * 3)(*p["b"]),
    }
    _lib = lib
    return True


def disponible() -> bool:
    return _lib is not None


def clasificar(x: list[float]) -> tuple[list[float], float]:
    """Devuelve ([p0, p1, p2], índice 0-100) calculados por nf_clasificar (ensamblador)."""
    D = ctypes.c_double
    entrada = (D * 10)(*x)
    salida = (D * 4)()
    _lib.nf_clasificar(entrada, _pesos["mu"], _pesos["sigma"], _pesos["W"], _pesos["b"], salida)
    return [salida[0], salida[1], salida[2]], salida[3]
