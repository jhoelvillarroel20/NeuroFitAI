// =====================================================================
// NeuroFit AI :: análisis ocular (funciones puras, sin React ni cámara)
// Entrada: puntos de la malla facial de MediaPipe (478 landmarks).
// Salida: EAR por cuadro y, al terminar la prueba, las 5 métricas oculares.
// =====================================================================

// Índices de MediaPipe Face Mesh: [esquina, párpado sup 1, sup 2, esquina, párpado inf 2, inf 1]
export const OJO_A = [33, 160, 158, 133, 153, 144];
export const OJO_B = [362, 385, 387, 263, 373, 380];
export const IRIS_A = 468; // centro del iris (ojo A)
export const IRIS_B = 473; // centro del iris (ojo B)

// Umbrales iniciales. Están SIN calibrar con datos reales: ajústalos con tus pruebas.
export const UMBRALES = {
  cierre: 0.72,       // parpadeo si EAR < 72 % del EAR con ojos abiertos
  apertura: 0.82,     // el ojo se considera abierto de nuevo sobre 82 % (histéresis)
  perclos: 0.25,      // "casi cerrado" ≈ EAR < 25 % del abierto (≈ 80 % de cierre)
  minParpadeoMs: 50,  // cierres más cortos se descartan como ruido
  sacada: 0.9,        // velocidad (anchos de ojo/s) sobre la que un movimiento es sacada
  ignorarFijacionMs: 600, // tras cambiar el punto guía, se ignora el movimiento de ajuste
};

export const media = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
export const desviacion = (a) => {
  if (a.length < 2) return 0;
  const m = media(a);
  return Math.sqrt(media(a.map((v) => (v - m) ** 2)));
};
export const mediana = (a) => {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y);
  const k = Math.floor(s.length / 2);
  return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2;
};

// ---------- por cuadro ----------
function medirOjo(lm, idx, iris, aspecto) {
  const P = (i) => ({ x: lm[i].x * aspecto, y: lm[i].y }); // se corrige la deformación 4:3 del video
  const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const [p1, p2, p3, p4, p5, p6] = idx.map(P);
  const ear = (d(p2, p6) + d(p3, p5)) / (2 * d(p1, p4)); // Eye Aspect Ratio
  const xs = idx.map((i) => P(i).x);
  const minX = Math.min(...xs);
  const ancho = Math.max(...xs) - minX;
  const cy = media(idx.map((i) => P(i).y));
  const ir = P(iris);
  return { ear, gx: (ir.x - minX) / ancho, gy: (ir.y - cy) / ancho };
}

/** Mide un cuadro: EAR promedio de ambos ojos y posición relativa del iris dentro del ojo. */
export function medirCuadro(lm, aspecto = 4 / 3) {
  const a = medirOjo(lm, OJO_A, IRIS_A, aspecto);
  const b = medirOjo(lm, OJO_B, IRIS_B, aspecto);
  return { ear: (a.ear + b.ear) / 2, gx: (a.gx + b.gx) / 2, gy: (a.gy + b.gy) / 2 };
}

// ---------- calibración ----------
/** EAR "ojos abiertos" de la persona: mediana de los cuadros válidos de la calibración. */
export function calcularBase(muestras) {
  const v = muestras.filter((m) => m.ok).map((m) => m.ear);
  return { base: mediana(v), validos: v.length };
}

// ---------- análisis de la prueba de 30 s ----------
/**
 * @param muestras [{t (ms), ok, ear, gx, gy, obj (índice del punto guía), tObj (ms desde que apareció)}]
 * @param base     EAR con ojos abiertos de la calibración
 */
export function analizarOcular(muestras, base) {
  const U = UMBRALES;
  const cierre = base * U.cierre;
  const apertura = base * U.apertura;
  const casiCerrado = base * U.perclos;

  // tiempo válido (con rostro detectado); cada cuadro aporta como máximo 200 ms
  let tiempoValido = 0, tiempoCasiCerrado = 0;
  for (let i = 1; i < muestras.length; i++) {
    const dt = Math.min(muestras[i].t - muestras[i - 1].t, 200);
    if (muestras[i].ok) {
      tiempoValido += dt;
      if (muestras[i].ear < casiCerrado) tiempoCasiCerrado += dt;
    }
  }
  const total = muestras.length ? muestras.at(-1).t - muestras[0].t : 0;

  // parpadeos (máquina de estados con histéresis)
  const duraciones = [];
  let cerrado = false, tIni = 0;
  for (const m of muestras) {
    if (!m.ok) { cerrado = false; continue; }
    if (!cerrado && m.ear < cierre) { cerrado = true; tIni = m.t; }
    else if (cerrado && m.ear > apertura) {
      cerrado = false;
      if (m.t - tIni >= U.minParpadeoMs) duraciones.push(m.t - tIni);
    }
  }

  // sacadas: velocidad del iris entre cuadros consecutivos sin parpadeo
  const velocidades = [];
  for (let i = 1; i < muestras.length; i++) {
    const a = muestras[i - 1], b = muestras[i];
    const dt = b.t - a.t;
    if (!a.ok || !b.ok || dt <= 0 || dt > 100) continue;
    if (a.ear < apertura || b.ear < apertura) continue;
    const v = Math.hypot(b.gx - a.gx, b.gy - a.gy) / (dt / 1000);
    if (v > U.sacada) velocidades.push(v);
  }

  // estabilidad de la fijación: dispersión del iris mientras el punto guía está quieto
  const grupos = new Map();
  for (const m of muestras) {
    if (!m.ok || m.ear < apertura || m.tObj < U.ignorarFijacionMs) continue;
    if (!grupos.has(m.obj)) grupos.set(m.obj, []);
    grupos.get(m.obj).push(m);
  }
  const dispersiones = [];
  for (const g of grupos.values()) {
    if (g.length < 8) continue;
    dispersiones.push(Math.hypot(desviacion(g.map((m) => m.gx)), desviacion(g.map((m) => m.gy))));
  }

  const minutos = tiempoValido / 60000;
  return {
    caracteristicas: {
      tasa_parpadeo: minutos > 0 ? duraciones.length / minutos : 0,
      dur_parpadeo_ms: media(duraciones),
      perclos: tiempoValido > 0 ? tiempoCasiCerrado / tiempoValido : 0,
      vel_sacada: media(velocidades),
      inestabilidad_fijacion: media(dispersiones),
    },
    calidad: {
      fraccionValida: total > 0 ? tiempoValido / total : 0,
      parpadeos: duraciones.length,
      sacadas: velocidades.length,
      ventanasFijacion: dispersiones.length,
    },
  };
}

// ---------- mapa de calor ----------
function regresion(xs, ys) {
  const mx = media(xs), my = media(ys);
  const vx = media(xs.map((x) => (x - mx) ** 2));
  if (vx < 1e-8) return null;
  const a = media(xs.map((x, i) => (x - mx) * (ys[i] - my))) / vx;
  return { a, b: my - a * mx };
}

/**
 * Convierte la posición del iris en posición de pantalla (0-1) usando los puntos guía como
 * referencia: la propia prueba sirve de calibración. objetivos[i] = {x, y} en 0-1.
 */
export function mapaDeCalor(muestras, objetivos, base, maxPuntos = 700) {
  const U = UMBRALES;
  const buenas = muestras.filter((m) => m.ok && m.ear > base * U.apertura && m.tObj >= U.ignorarFijacionMs);
  const porObj = new Map();
  for (const m of buenas) {
    if (!porObj.has(m.obj)) porObj.set(m.obj, []);
    porObj.get(m.obj).push(m);
  }
  const gxs = [], gys = [], txs = [], tys = [];
  for (const [i, g] of porObj) {
    if (g.length < 8 || !objetivos[i]) continue;
    gxs.push(mediana(g.map((m) => m.gx))); gys.push(mediana(g.map((m) => m.gy)));
    txs.push(objetivos[i].x); tys.push(objetivos[i].y);
  }
  const rx = regresion(gxs, txs) ?? { a: -4, b: 0.5 + 4 * 0.5 };   // respaldo si no hay variación
  const ry = regresion(gys, tys) ?? { a: 4, b: 0.5 };
  const limitar = (v) => Math.min(1, Math.max(0, v));
  const todos = buenas.map((m) => [limitar(rx.a * m.gx + rx.b), limitar(ry.a * m.gy + ry.b)]);
  const paso = Math.max(1, Math.ceil(todos.length / maxPuntos));
  return todos.filter((_, i) => i % paso === 0);
}
