"use client";
// =====================================================================
// NeuroFit AI :: los 4 pasos de la evaluación
//   PasoCalibracion  (4 s)  mide cómo es tu ojo abierto
//   PasoOcular       (30 s) sigues un punto; se miden parpadeo y mirada
//   PasoReaccion     (15 s) tocas estímulos que aparecen al azar
//   PasoTrazo        (15 s) sigues un círculo con el dedo o el mouse
// =====================================================================
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DURACION, PUNTO_MS } from "@/lib/config";
import { useTemporizador } from "@/lib/hooks";
import { analizarOcular, calcularBase, mapaDeCalor } from "@/lib/ocular.mjs";
import { TR_OMISION_MS, caracteristicasReaccion, caracteristicasTrazo } from "@/lib/tactil.mjs";

function Progreso({ restante, total, etiqueta }) {
  return (
    <div className="progreso" role="timer" aria-label={etiqueta}>
      <div className="progreso__barra" style={{ width: `${100 * (1 - restante / total)}%` }} />
      <span>{Math.ceil(restante)} s</span>
    </div>
  );
}

function Instrucciones({ titulo, texto, boton, alIniciar }) {
  return (
    <div className="instrucciones">
      <h3>{titulo}</h3>
      <p>{texto}</p>
      <button type="button" className="boton" onClick={alIniciar}>{boton}</button>
    </div>
  );
}

// ---------------------------------------------------------------- calibración
export function PasoCalibracion({ det, onListo, onFalla }) {
  const muestras = useRef([]);
  useEffect(() => det.suscribir((c) => muestras.current.push({ ok: c.ok, ear: c.ear })), [det.suscribir]);
  const restante = useTemporizador(true, DURACION.calibracion, () => {
    const { base, validos } = calcularBase(muestras.current);
    if (validos < 40 || base < 0.1) {
      onFalla("No pude ver bien tus ojos. Acércate a la cámara, mira al frente y busca luz de frente (no a tu espalda).");
    } else onListo(base);
  });
  return (
    <div className="escenario escenario--oscuro">
      <Progreso restante={restante} total={DURACION.calibracion} etiqueta="Calibración" />
      <div className="punto punto--fijo" style={{ left: "50%", top: "50%" }} />
      <p className="escenario__texto">Mira el punto y mantén los ojos abiertos con naturalidad.</p>
    </div>
  );
}

// ---------------------------------------------------------------- prueba ocular
const GRILLA = [
  { x: 0.5, y: 0.5 }, { x: 0.12, y: 0.18 }, { x: 0.88, y: 0.18 }, { x: 0.12, y: 0.82 }, { x: 0.88, y: 0.82 },
  { x: 0.5, y: 0.14 }, { x: 0.5, y: 0.86 }, { x: 0.12, y: 0.5 }, { x: 0.88, y: 0.5 },
];
function generarObjetivos(n = 18) {
  const lista = [];
  let ultimo = -1;
  while (lista.length < n) {
    let k;
    do { k = Math.floor(Math.random() * GRILLA.length); } while (k === ultimo);
    lista.push(GRILLA[k]);
    ultimo = k;
  }
  return lista;
}

export function PasoOcular({ det, base, onTerminar }) {
  const [fase, setFase] = useState("cuenta"); // cuenta | grabando | fin
  const [idx, setIdx] = useState(0);
  const objetivos = useMemo(() => generarObjetivos(), []);
  const muestras = useRef([]);
  const inicio = useRef(0);
  const objetivoActual = useRef({ i: 0, t0: 0 });

  const cuenta = useTemporizador(fase === "cuenta", DURACION.cuenta, () => {
    inicio.current = performance.now();
    objetivoActual.current = { i: 0, t0: inicio.current };
    setFase("grabando");
  });
  const restante = useTemporizador(fase === "grabando", DURACION.ocular, () => {
    setFase("fin");
    const analisis = analizarOcular(muestras.current, base);
    onTerminar({ ...analisis, calor: mapaDeCalor(muestras.current, objetivos, base) });
  });

  // guardar cada cuadro mientras se graba
  useEffect(() => {
    if (fase !== "grabando") return;
    return det.suscribir((c) =>
      muestras.current.push({
        t: c.t - inicio.current, ok: c.ok, ear: c.ear, gx: c.gx, gy: c.gy,
        obj: objetivoActual.current.i, tObj: c.t - objetivoActual.current.t0,
      })
    );
  }, [fase, det.suscribir]);

  // mover el punto guía
  useEffect(() => {
    if (fase !== "grabando") return;
    const id = setInterval(() => {
      objetivoActual.current = { i: objetivoActual.current.i + 1, t0: performance.now() };
      setIdx(objetivoActual.current.i);
    }, PUNTO_MS);
    return () => clearInterval(id);
  }, [fase]);

  const p = objetivos[Math.min(idx, objetivos.length - 1)];
  return (
    <div className="escenario escenario--oscuro">
      {fase === "grabando" && <Progreso restante={restante} total={DURACION.ocular} etiqueta="Prueba ocular" />}
      {fase === "cuenta" && (
        <div className="cuenta" aria-live="assertive">
          <span>{Math.ceil(cuenta)}</span>
          <p>Sigue el punto con la mirada, sin mover la cabeza.</p>
        </div>
      )}
      {fase !== "cuenta" && <div className="punto punto--guia" style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }} />}
    </div>
  );
}

// ---------------------------------------------------------------- prueba de reacción
export function PasoReaccion({ onTerminar }) {
  const [fase, setFase] = useState("instrucciones"); // instrucciones | cuenta | activo | fin
  const [estimulo, setEstimulo] = useState(null);
  const reg = useRef({ rts: [], anticipaciones: 0, omisiones: 0, estimulos: 0, aparicion: 0, visible: false });
  const timers = useRef([]);
  const programar = useRef(null);

  programar.current = () => {
    const espera = 600 + Math.random() * 1000;
    timers.current.push(setTimeout(() => {
      reg.current.visible = true;
      reg.current.aparicion = performance.now();
      setEstimulo({ x: 0.12 + Math.random() * 0.76, y: 0.18 + Math.random() * 0.64 });
      timers.current.push(setTimeout(() => {
        if (!reg.current.visible) return;
        reg.current.visible = false;
        reg.current.omisiones++;
        reg.current.estimulos++;
        setEstimulo(null);
        programar.current();
      }, TR_OMISION_MS));
    }, espera));
  };

  const cuenta = useTemporizador(fase === "cuenta", DURACION.cuenta, () => setFase("activo"));
  const restante = useTemporizador(fase === "activo", DURACION.reaccion, () => {
    timers.current.forEach(clearTimeout);
    reg.current.visible = false;
    setEstimulo(null);
    setFase("fin");
    onTerminar(caracteristicasReaccion(reg.current));
  });

  useEffect(() => {
    if (fase !== "activo") return;
    programar.current();
    return () => timers.current.forEach(clearTimeout);
  }, [fase]);

  const tocarEstimulo = (e) => {
    e.stopPropagation();
    if (!reg.current.visible) return;
    reg.current.rts.push(performance.now() - reg.current.aparicion);
    reg.current.estimulos++;
    reg.current.visible = false;
    setEstimulo(null);
    programar.current();
  };
  const tocarFondo = () => { if (fase === "activo") reg.current.anticipaciones++; };

  if (fase === "instrucciones") {
    return (
      <div className="escenario escenario--claro">
        <Instrucciones
          titulo="Prueba de reacción"
          texto="Aparecerán círculos en la pantalla en momentos al azar. Tócalos lo más rápido que puedas. No toques cuando no haya nada."
          boton="Comenzar"
          alIniciar={() => setFase("cuenta")}
        />
      </div>
    );
  }
  return (
    <div className="escenario escenario--claro escenario--tactil" onPointerDown={tocarFondo}>
      {fase === "activo" && <Progreso restante={restante} total={DURACION.reaccion} etiqueta="Prueba de reacción" />}
      {fase === "cuenta" && <div className="cuenta"><span>{Math.ceil(cuenta)}</span><p>Prepara el dedo.</p></div>}
      {estimulo && (
        <button type="button" className="estimulo" aria-label="Tocar" onPointerDown={tocarEstimulo}
          style={{ left: `${estimulo.x * 100}%`, top: `${estimulo.y * 100}%` }} />
      )}
    </div>
  );
}

// ---------------------------------------------------------------- prueba de trazo
export function PasoTrazo({ onTerminar }) {
  const [fase, setFase] = useState("instrucciones");
  const caja = useRef(null);
  const lienzo = useRef(null);
  const geom = useRef({ w: 0, h: 0, cx: 0, cy: 0, R: 0 });
  const puntos = useRef([]);
  const trazo = useRef({ s: -1, activo: false, ultimo: null });
  const t0 = useRef(0);

  const cuenta = useTemporizador(fase === "cuenta", DURACION.cuenta, () => { t0.current = performance.now(); setFase("activo"); });
  const restante = useTemporizador(fase === "activo", DURACION.trazo, () => {
    setFase("fin");
    const g = geom.current;
    onTerminar(caracteristicasTrazo(puntos.current, g.cx, g.cy, g.R));
  });

  const dibujarGuia = useCallback(() => {
    const cv = lienzo.current, g = geom.current;
    if (!cv || !g.R) return;
    const ctx = cv.getContext("2d");
    ctx.clearRect(0, 0, g.w, g.h);
    ctx.setLineDash([7, 7]);
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#0e5a63";
    ctx.beginPath(); ctx.arc(g.cx, g.cy, g.R, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }, []);

  useEffect(() => {
    if (fase === "instrucciones") return;
    const ajustar = () => {
      const cv = lienzo.current, c = caja.current;
      if (!cv || !c) return;
      const w = c.clientWidth, h = c.clientHeight, dpr = window.devicePixelRatio || 1;
      cv.width = w * dpr; cv.height = h * dpr;
      cv.getContext("2d").setTransform(dpr, 0, 0, dpr, 0, 0);
      geom.current = { w, h, cx: w / 2, cy: h / 2, R: 0.36 * Math.min(w, h) };
      dibujarGuia();
    };
    ajustar();
    const ro = new ResizeObserver(ajustar);
    ro.observe(caja.current);
    return () => ro.disconnect();
  }, [fase === "instrucciones", dibujarGuia]);

  const posicion = (ev) => {
    const r = lienzo.current.getBoundingClientRect();
    return { x: ev.clientX - r.left, y: ev.clientY - r.top, t: ev.timeStamp - t0.current };
  };
  const alBajar = (e) => {
    if (fase !== "activo") return;
    lienzo.current.setPointerCapture(e.pointerId);
    trazo.current = { s: trazo.current.s + 1, activo: true, ultimo: null };
  };
  const alMover = (e) => {
    if (fase !== "activo" || !trazo.current.activo) return;
    const eventos = e.nativeEvent.getCoalescedEvents?.() ?? [];
    const lista = eventos.length ? eventos : [e.nativeEvent];
    const ctx = lienzo.current.getContext("2d");
    ctx.lineWidth = 3; ctx.strokeStyle = "#4a43c4"; ctx.lineCap = "round";
    for (const ev of lista) {
      const p = posicion(ev);
      puntos.current.push({ ...p, s: trazo.current.s });
      if (trazo.current.ultimo) {
        ctx.beginPath(); ctx.moveTo(trazo.current.ultimo.x, trazo.current.ultimo.y); ctx.lineTo(p.x, p.y); ctx.stroke();
      }
      trazo.current.ultimo = p;
    }
  };
  const alSoltar = () => { trazo.current.activo = false; trazo.current.ultimo = null; };

  if (fase === "instrucciones") {
    return (
      <div className="escenario escenario--claro">
        <Instrucciones
          titulo="Prueba de trazo"
          texto="Recorre con el dedo (o el mouse) el círculo punteado, una y otra vez, con suavidad y sin salirte de la línea."
          boton="Comenzar"
          alIniciar={() => setFase("cuenta")}
        />
      </div>
    );
  }
  return (
    <div className="escenario escenario--claro" ref={caja}>
      {fase === "activo" && <Progreso restante={restante} total={DURACION.trazo} etiqueta="Prueba de trazo" />}
      {fase === "cuenta" && <div className="cuenta cuenta--sobre"><span>{Math.ceil(cuenta)}</span></div>}
      <canvas ref={lienzo} className="lienzo" onPointerDown={alBajar} onPointerMove={alMover}
        onPointerUp={alSoltar} onPointerCancel={alSoltar} />
    </div>
  );
}
