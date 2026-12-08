"""Historial en SQLite (sin instalar nada). Para producción se puede cambiar por Supabase/PostgreSQL."""
import hmac
import json
import secrets
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone

from .config import RUTA_DB

ESQUEMA = """
create table if not exists evaluaciones (
    id integer primary key autoincrement,
    creado_en text not null,
    nombre text,
    caracteristicas text not null,
    nivel_id integer not null,
    indice real not null,
    probabilidades text not null,
    etiqueta integer,
    token text
);
"""


@contextmanager
def conexion():
    RUTA_DB.parent.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect(RUTA_DB)
    con.row_factory = sqlite3.Row
    try:
        con.execute(ESQUEMA)
        columnas = {f["name"] for f in con.execute("pragma table_info(evaluaciones)")}
        if "token" not in columnas:  # bases creadas con versiones anteriores
            con.execute("alter table evaluaciones add column token text")
        yield con
        con.commit()
    finally:
        con.close()


def guardar(nombre, caracteristicas: dict, resultado: dict) -> tuple[int, str]:
    """Guarda la evaluación y devuelve (id, token). El token permite etiquetarla solo a quien la hizo."""
    token = secrets.token_urlsafe(9)
    with conexion() as con:
        cur = con.execute(
            "insert into evaluaciones (creado_en, nombre, caracteristicas, nivel_id, indice, probabilidades, token)"
            " values (?, ?, ?, ?, ?, ?, ?)",
            (
                datetime.now(timezone.utc).isoformat(timespec="seconds"),
                nombre,
                json.dumps(caracteristicas),
                resultado["nivel_id"],
                resultado["indice"],
                json.dumps(resultado["probabilidades"]),
                token,
            ),
        )
        return cur.lastrowid, token


def listar(limite: int = 50) -> list[dict]:
    with conexion() as con:
        filas = con.execute("select * from evaluaciones order by id desc limit ?", (limite,)).fetchall()
    return [
        {
            "id": f["id"],
            "creado_en": f["creado_en"],
            "nombre": f["nombre"],
            "nivel_id": f["nivel_id"],
            "indice": f["indice"],
            "etiqueta": f["etiqueta"],
        }
        for f in filas
    ]


def etiquetar(id_: int, nivel: int, token: str) -> bool:
    """Guarda la etiqueta solo si el token coincide con el de la evaluación."""
    with conexion() as con:
        fila = con.execute("select token from evaluaciones where id = ?", (id_,)).fetchone()
        if fila is None or not fila["token"] or not hmac.compare_digest(fila["token"], token):
            return False
        con.execute("update evaluaciones set etiqueta = ? where id = ?", (nivel, id_))
        return True


def etiquetadas() -> list[dict]:
    """Evaluaciones con etiqueta real, para reentrenar el modelo."""
    with conexion() as con:
        filas = con.execute("select caracteristicas, etiqueta, nombre, creado_en from evaluaciones where etiqueta is not null order by id").fetchall()
    return [{**json.loads(f["caracteristicas"]), "nivel": f["etiqueta"], "persona": (f["nombre"] or "").strip(), "creado_en": f["creado_en"]} for f in filas]
