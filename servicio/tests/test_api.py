from fastapi.testclient import TestClient

from app import modelo
from app.main import app

TIPICA = dict(tasa_parpadeo=16, dur_parpadeo_ms=150, perclos=0.04, vel_sacada=2.6, inestabilidad_fijacion=0.01,
              tr_medio_ms=260, tr_desv_ms=45, tasa_errores=0.04, desv_trazo=0.06, jerk_medio=28)
CANSADA = dict(tasa_parpadeo=12, dur_parpadeo_ms=330, perclos=0.2, vel_sacada=1.7, inestabilidad_fijacion=0.026,
               tr_medio_ms=430, tr_desv_ms=130, tasa_errores=0.28, desv_trazo=0.14, jerk_medio=55)


def cliente():
    modelo.cargar()
    return TestClient(app)


def test_salud():
    assert cliente().get("/salud").json()["estado"] == "ok"


def test_predice_niveles_extremos():
    c = cliente()
    bien = c.post("/predecir", json={"caracteristicas": TIPICA}).json()
    mal = c.post("/predecir", json={"caracteristicas": CANSADA}).json()
    assert bien["nivel_id"] == 0 and mal["nivel_id"] == 2
    assert bien["indice"] < 30 < 70 < mal["indice"]
    assert len(bien["recomendaciones"]) == 3


def test_rechaza_fuera_de_rango():
    r = cliente().post("/predecir", json={"caracteristicas": {**TIPICA, "perclos": 5}})
    assert r.status_code == 422


def test_historial_y_etiqueta():
    c = cliente()
    r = c.post("/predecir", json={"caracteristicas": TIPICA, "nombre": "prueba"}).json()
    assert r["token"]
    ok = c.post(f"/evaluaciones/{r['id']}/etiqueta", json={"nivel": 1, "token": r["token"]})
    assert ok.status_code == 200
    assert c.post("/evaluaciones/999999/etiqueta", json={"nivel": 1, "token": "x"}).status_code == 404
    assert c.get("/historial?limite=5").json()[0]["id"] == r["id"]


def test_etiqueta_exige_el_token_correcto():
    c = cliente()
    r = c.post("/predecir", json={"caracteristicas": TIPICA}).json()
    malo = c.post(f"/evaluaciones/{r['id']}/etiqueta", json={"nivel": 2, "token": "token-falso"})
    assert malo.status_code == 404
    sin_token = c.post(f"/evaluaciones/{r['id']}/etiqueta", json={"nivel": 2})
    assert sin_token.status_code == 422


def test_historial_protegido_con_pin(monkeypatch):
    from app import config
    c = cliente()
    monkeypatch.setattr(config, "ADMIN_PIN", "1234")
    assert c.get("/historial").status_code == 401
    assert c.get("/historial", headers={"X-Admin-Pin": "mal"}).status_code == 401
    assert c.get("/historial", headers={"X-Admin-Pin": "1234"}).status_code == 200
    assert c.get("/salud").json()["historial_protegido"] is True


def test_peso_tactil_por_defecto_es_04():
    assert cliente().get("/salud").json()["peso_tactil"] == 0.4


def test_motor_traza_coincide_con_el_ensamblador():
    c = cliente()
    info = c.get("/motor/info").json()
    assert "nf_clasificar" in info["fuente"] and info["simbolo"] == "nf_clasificar"
    t = c.post("/motor/traza", json={"caracteristicas": CANSADA}).json()
    assert abs(sum(t["probabilidades"]) - 1) < 1e-12 and len(t["exponenciales"]) == 3
    assert t["maximo"] == max(t["puntajes"])
    if info["disponible"]:
        assert t["asm"]["error_maximo"] < 1e-9
