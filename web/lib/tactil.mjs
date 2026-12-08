// =====================================================================
// NeuroFit AI :: análisis motriz/táctil (funciones puras)
// =====================================================================
import { desviacion, media } from "./ocular.mjs";

export const TR_OMISION_MS = 1500; // tiempo que se asigna cuando no se toca el estímulo

/** Prueba de reacción: tiempos de respuesta, anticipaciones y omisiones. */
export function caracteristicasReaccion({ rts, anticipaciones, omisiones, estimulos }) {
  const validos = rts.length ? rts : [TR_OMISION_MS];
  return {
    tr_medio_ms: media(validos),
    tr_desv_ms: desviacion(validos),
    tasa_errores: (anticipaciones + omisiones) / Math.max(1, estimulos + anticipaciones),
  };
}

function remuestrear(pts, dt) {
  const salida = [];
  let j = 0;
  for (let t = pts[0].t; t <= pts[pts.length - 1].t; t += dt) {
    while (j < pts.length - 2 && pts[j + 1].t < t) j++;
    const a = pts[j], b = pts[j + 1];
    const f = b.t === a.t ? 0 : (t - a.t) / (b.t - a.t);
    salida.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f });
  }
  return salida;
}

/**
 * Prueba de trazo sobre un círculo guía.
 * puntos: [{t (ms), x, y, s (número de trazo)}]; (cx, cy) centro y R radio del círculo guía, en píxeles.
 * - desv_trazo: distancia media al círculo, en radios.
 * - jerk_medio: promedio de |d³posición/dt³| en radios/s³ (temblor y falta de fluidez).
 */
export function caracteristicasTrazo(puntos, cx, cy, R, pasoMs = 50) {
  if (puntos.length < 10) return { valido: false, desv_trazo: 0, jerk_medio: 0 };
  const desv = media(puntos.map((p) => Math.abs(Math.hypot(p.x - cx, p.y - cy) - R) / R));

  const trazos = new Map();
  for (const p of puntos) {
    if (!trazos.has(p.s)) trazos.set(p.s, []);
    trazos.get(p.s).push(p);
  }
  const dts = pasoMs / 1000;
  const jerks = [];
  for (const pts of trazos.values()) {
    if (pts.length < 4 || pts.at(-1).t - pts[0].t < 8 * pasoMs) continue;
    const r = remuestrear(pts, pasoMs);
    const v = [];
    for (let i = 1; i < r.length; i++) v.push(Math.hypot(r[i].x - r[i - 1].x, r[i].y - r[i - 1].y) / R / dts);
    const vs = v.map((_, i) => media(v.slice(Math.max(0, i - 1), i + 2))); // suavizado de 3 puntos
    const a = [];
    for (let i = 1; i < vs.length; i++) a.push((vs[i] - vs[i - 1]) / dts);
    for (let i = 1; i < a.length; i++) jerks.push(Math.abs((a[i] - a[i - 1]) / dts));
  }
  return { valido: jerks.length >= 30, desv_trazo: desv, jerk_medio: media(jerks) };
}
