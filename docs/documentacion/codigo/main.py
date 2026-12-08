"""NeuroFit AI :: servicio de inferencia (FastAPI).

Recibe las 10 métricas medidas en el navegador, las pasa por el modelo de
Machine Learning y devuelve el nivel (Óptimo / Estrés moderado / Fatiga severa)
y un índice de fatiga de 0 a 100. También guarda el historial.
"""
from contextlib import asynccontextmanager

import hmac

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from . import config, db, modelo, motor_asm, traza_motor
from .caracteristicas import CARACTERISTICAS, NIVELES, NOMBRES, RECOMENDACIONES
from .config import CORS_ORIGINS
from .esquemas import Etiqueta, PeticionPrediccion


@asynccontextmanager
async def ciclo_de_vida(_: FastAPI):
    modelo.cargar()
    motor_asm.cargar()
    yield


app = FastAPI(title="NeuroFit AI", version="1.0.0", lifespan=ciclo_de_vida)
app.add_middleware(CORSMiddleware, allow_origins=CORS_ORIGINS, allow_methods=["GET", "POST"], allow_headers=["*"])


def exigir_pin(x_admin_pin: str | None = Header(default=None)):
    """Si el servicio tiene ADMIN_PIN, el historial solo se entrega con el PIN correcto."""
    if config.ADMIN_PIN and not hmac.compare_digest(x_admin_pin or "", config.ADMIN_PIN):
        raise HTTPException(401, "Se requiere el PIN de administrador")


@app.get("/salud")
def salud():
    return {"estado": "ok", "modelo_cargado": modelo.esta_cargado(), "motor_asm": motor_asm.disponible(), "historial_protegido": bool(config.ADMIN_PIN),
            "peso_tactil": modelo.atenuar({n: 0.0 for n in NOMBRES})[1]}


@app.get("/modelo")
def info_modelo():
    m = modelo.metricas()
    if not m:
        raise HTTPException(503, "Modelo no entrenado. Ejecuta: python -m entrenamiento.entrenar")
    return {**m, "niveles": NIVELES, "caracteristicas": {k: v[2] for k, v in CARACTERISTICAS.items()}}


@app.post("/predecir")
def predecir(peticion: PeticionPrediccion):
    datos = peticion.caracteristicas.model_dump()
    resultado = modelo.predecir(datos, peticion.motor)
    id_, token = db.guardar(peticion.nombre, datos, resultado)
    return {
        "id": id_,
        "token": token,
        **resultado,
        "recomendaciones": RECOMENDACIONES[resultado["nivel_id"]],
        "origen_datos": modelo.metricas().get("origen_datos", "desconocido"),
    }


@app.get("/motor/info")
def motor_info():
    """Datos del motor en ensamblador y su código fuente (para la pantalla Motor ASM)."""
    return traza_motor.info()


@app.post("/motor/traza")
def motor_traza(peticion: PeticionPrediccion):
    """Paso a paso de la clasificación y comparación con el resultado real del ensamblador."""
    if not (motor_asm.disponible() or modelo.esta_cargado()):
        raise HTTPException(503, "Modelo no entrenado. Ejecuta: python -m entrenamiento.entrenar")
    return traza_motor.traza(peticion.caracteristicas.model_dump())


@app.get("/historial", dependencies=[Depends(exigir_pin)])
def historial(limite: int = 50):
    return db.listar(max(1, min(limite, 200)))


@app.post("/evaluaciones/{id_}/etiqueta")
def etiquetar(id_: int, cuerpo: Etiqueta):
    if not db.etiquetar(id_, cuerpo.nivel, cuerpo.token):
        raise HTTPException(404, "Evaluación no encontrada o token inválido")
    return {"id": id_, "etiqueta": cuerpo.nivel}
