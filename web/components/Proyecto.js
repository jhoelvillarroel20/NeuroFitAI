"use client";
import { useEffect, useState } from "react";
import { obtenerModelo } from "@/lib/api";
import { METRICAS, NIVELES, PROYECTO } from "@/lib/config";

const nombreMetrica = (clave) => METRICAS.find((m) => m.clave === clave)?.nombre ?? clave;

function Arquitectura() {
  const caja = (x, y, w, titulo, lineas, fondo) => (
    <g>
      <rect x={x} y={y} width={w} height="88" rx="12" fill={fondo} />
      <text x={x + 14} y={y + 28} className="arq__titulo">{titulo}</text>
      {lineas.map((l, i) => <text key={l} x={x + 14} y={y + 50 + i * 17} className="arq__linea">{l}</text>)}
    </g>
  );
  return (
    <svg viewBox="0 0 760 150" className="arquitectura" role="img"
      aria-label="Arquitectura: el navegador mide con cámara y pantalla táctil, envía 10 números al servicio FastAPI, que usa el modelo y guarda el historial en SQLite">
      <defs><marker id="flecha" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10 z" fill="#0e5a63" /></marker></defs>
      {caja(10, 30, 220, "Navegador (Next.js)", ["Cámara + MediaPipe", "Prueba táctil en canvas", "Dashboard"], "#d9ecec")}
      {caja(270, 30, 220, "Servicio FastAPI", ["Valida las 10 métricas", "Motor en ensamblador NASM", "Índice 0–100"], "#e3e1fa")}
      {caja(530, 30, 220, "SQLite", ["Historial de evaluaciones", "Etiquetas reales", "Exporta dataset"], "#f4ead4")}
      <line x1="232" y1="62" x2="268" y2="62" stroke="#0e5a63" strokeWidth="2" markerEnd="url(#flecha)" />
      <line x1="268" y1="98" x2="232" y2="98" stroke="#0e5a63" strokeWidth="2" markerEnd="url(#flecha)" />
      <line x1="492" y1="80" x2="528" y2="80" stroke="#0e5a63" strokeWidth="2" markerEnd="url(#flecha)" />
      <text x="250" y="20" textAnchor="middle" className="arq__linea">10 números</text>
      <text x="250" y="132" textAnchor="middle" className="arq__linea">resultado</text>
    </svg>
  );
}

export default function Proyecto() {
  const [modelo, setModelo] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => { obtenerModelo().then(setModelo).catch((e) => setError(e.message)); }, []);

  return (
    <section aria-labelledby="titulo-proyecto">
      <h1 id="titulo-proyecto" className="titulo-seccion">Proyecto</h1>
      <p className="lede">{PROYECTO.descripcion}</p>

      <h2>Cómo funciona por dentro</h2>
      <Arquitectura />
      <p className="nota-chica">El video nunca sale del navegador: MediaPipe calcula en tu dispositivo la apertura del ojo y la posición del iris.</p>

      <h2>Motor en ensamblador</h2>
      <p>
        La clasificación final la calcula <code>servicio/motor/neurofit.asm</code>, escrito en NASM x86-64: estandariza las 10 métricas con SSE2,
        calcula los 3 puntajes de una regresión logística (producto punto) y aplica softmax con la FPU x87 (<code>F2XM1</code> y <code>FSCALE</code>).
        Python solo le entrega los números mediante <code>ctypes</code>.
        {modelo && modelo.f1_validacion && <> En validación cruzada esta regresión logística obtuvo F1 = {modelo.f1_validacion["Regresión Logística"]?.toFixed(3)}.</>}
      </p>

      <h2>Modelo de IA (scikit-learn)</h2>
      {error && <p className="error" role="alert">{error}</p>}
      {modelo && (
        <div className="modelo">
          <dl className="datos-modelo">
            <div><dt>Algoritmo</dt><dd>{modelo.algoritmo}</dd></div>
            <div><dt>Datos de entrenamiento</dt><dd>{modelo.origen_datos === "real" ? "Reales" : "Simulados"} · {modelo.n_muestras}</dd></div>
            <div><dt>Exactitud (prueba)</dt><dd>{(modelo.exactitud * 100).toFixed(1)} %</dd></div>
            <div><dt>F1 macro</dt><dd>{modelo.f1_macro.toFixed(3)}</dd></div>
          </dl>
          {modelo.origen_datos === "simulado" && (
            <p className="aviso">Estas métricas son sobre datos simulados y no demuestran que el sistema detecte fatiga real. Recolecta datos reales para validarlo.</p>
          )}
          <h3>Qué métricas pesan más en la decisión</h3>
          <ul className="importancias">
            {Object.entries(modelo.importancias).map(([k, v]) => (
              <li key={k}><span>{nombreMetrica(k)}</span><span className="importancias__pista"><i style={{ width: `${v * 100 * 4}%` }} /></span><b>{(v * 100).toFixed(1)} %</b></li>
            ))}
          </ul>
          <h3>Matriz de confusión</h3>
          <div className="tabla-envoltorio">
            <table className="tabla tabla--matriz">
              <thead><tr><th>Real ↓ / Predicho →</th>{NIVELES.map((n) => <th key={n.id}>{n.nombre}</th>)}</tr></thead>
              <tbody>
                {modelo.matriz_confusion.map((fila, i) => (
                  <tr key={i}><th>{NIVELES[i].nombre}</th>{fila.map((v, j) => <td key={j} className={i === j ? "diagonal" : ""}>{v}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <h2>Tecnologías</h2>
      <p>Ensamblador x86-64 con NASM (motor de clasificación) · Next.js y React (interfaz) · MediaPipe Face Landmarker (visión por computadora) · Canvas HTML5 (prueba táctil) · FastAPI y Pydantic (servicio) · scikit-learn (Random Forest y Regresión Logística) · SQLite · Recharts · Docker.</p>

      <h2>Equipo</h2>
      <p>{PROYECTO.universidad}<br />{PROYECTO.facultad}<br />Materia: {PROYECTO.materia} · Tutor: {PROYECTO.tutor}</p>
      <ul className="lista-simple">{PROYECTO.integrantes.map((i) => <li key={i.registro}>{i.nombre} · {i.registro} · {i.carrera}</li>)}</ul>
    </section>
  );
}
