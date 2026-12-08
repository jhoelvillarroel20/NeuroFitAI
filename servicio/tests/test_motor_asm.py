import json

import numpy as np
import pytest

from app import motor_asm
from app.caracteristicas import NOMBRES
from app.config import RUTA_PESOS_ASM

pytestmark = pytest.mark.skipif(not motor_asm.cargar(), reason="motor ensamblador no compilado (make -C motor)")


def referencia(x):
    p = json.loads(RUTA_PESOS_ASM.read_text())
    z = (np.array(x) - p["mu"]) / p["sigma"]
    l = np.array(p["W"]) @ z + p["b"]
    e = np.exp(l - l.max())
    pr = e / e.sum()
    return pr, 100 * (0.5 * pr[1] + pr[2])


def test_asm_igual_que_numpy():
    rng = np.random.default_rng(1)
    base = np.array([16, 150, .04, 2.6, .01, 260, 45, .04, .06, 28])
    for _ in range(200):
        x = base * rng.uniform(0.5, 2.5, 10)
        probs, indice = motor_asm.clasificar(list(x))
        ref, ref_i = referencia(x)
        assert np.allclose(probs, ref, atol=1e-9) and abs(indice - ref_i) < 1e-7
        assert abs(sum(probs) - 1) < 1e-12


def test_valores_extremos_no_desbordan():
    probs, _ = motor_asm.clasificar([90, 3000, 1, 30, 1, 3000, 3000, 1, 3, 2000])
    assert all(np.isfinite(probs)) and abs(sum(probs) - 1) < 1e-9
