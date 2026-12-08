"""Modelos de entrada/salida de la API (se generan desde caracteristicas.py)."""
from typing import Literal

from pydantic import BaseModel, Field, create_model

from .caracteristicas import CARACTERISTICAS

Caracteristicas = create_model(
    "Caracteristicas",
    **{nombre: (float, Field(ge=lo, le=hi)) for nombre, (lo, hi, _) in CARACTERISTICAS.items()},
)


class PeticionPrediccion(BaseModel):
    caracteristicas: Caracteristicas
    nombre: str | None = Field(default=None, max_length=60)
    motor: Literal["asm", "sklearn"] = "asm"


class Etiqueta(BaseModel):
    nivel: int = Field(ge=0, le=2, description="0 Óptimo, 1 Estrés moderado, 2 Fatiga severa")
    token: str = Field(min_length=1, max_length=64, description="Token entregado por /predecir")
