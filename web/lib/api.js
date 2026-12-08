import { API_URL, METRICAS, MOTOR } from "./config";

// Si un .env.local antiguo apunta a localhost pero la web se abre desde otro equipo (por ejemplo un
// celular), localhost sería el propio celular: se usa entonces /api, que sí llega al servicio.
function base() {
  const apuntaALocal = /^https?:\/\/(localhost|127\.0\.0\.1)/.test(API_URL);
  if (apuntaALocal && typeof window !== "undefined" && !["localhost", "127.0.0.1"].includes(window.location.hostname)) return "/api";
  return API_URL;
}

async function pedir(ruta, opciones) {
  let r;
  try {
    r = await fetch(`${base()}${ruta}`, opciones);
  } catch {
    throw new Error("No se pudo conectar con el servicio de IA. Verifica que esté en marcha (uvicorn app.main:app --port 8000).");
  }
  if (!r.ok) {
    let detalle = "";
    try { detalle = (await r.json()).detail; } catch {}
    const e = new Error(typeof detalle === "string" && detalle ? detalle : `El servicio respondió con error ${r.status}.`);
    e.status = r.status;
    throw e;
  }
  return r.json();
}

// Evita enviar NaN o valores fuera de rango (por ejemplo si un sensor falla un instante)
function sanear(caracteristicas) {
  const salida = {};
  for (const m of METRICAS) {
    const v = Number(caracteristicas[m.clave]);
    salida[m.clave] = Number.isFinite(v) ? Math.min(m.max, Math.max(m.min, v)) : 0;
  }
  return salida;
}

export const predecir = (caracteristicas, nombre) =>
  pedir("/predecir", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ caracteristicas: sanear(caracteristicas), nombre: nombre || null, motor: MOTOR }),
  });

export const obtenerHistorial = (limite = 50, pin = "") =>
  pedir(`/historial?limite=${limite}`, pin ? { headers: { "X-Admin-Pin": pin } } : undefined);
export const obtenerModelo = () => pedir("/modelo");
export const etiquetar = (id, nivel, token) =>
  pedir(`/evaluaciones/${id}/etiqueta`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nivel, token }),
  });

export const obtenerInfoMotor = () => pedir("/motor/info");
export const obtenerTrazaMotor = (caracteristicas) =>
  pedir("/motor/traza", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ caracteristicas: sanear(caracteristicas) }),
  });
