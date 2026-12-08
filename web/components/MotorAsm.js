"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Cpu, LoaderCircle, Terminal } from "lucide-react";
import { obtenerInfoMotor, obtenerTrazaMotor } from "@/lib/api";
import { METRICAS, NIVELES } from "@/lib/config";

const EJEMPLOS = {
  optimo: { tasa_parpadeo: 16, dur_parpadeo_ms: 150, perclos: 0.04, vel_sacada: 2.6, inestabilidad_fijacion: 0.01, tr_medio_ms: 260, tr_desv_ms: 45, tasa_errores: 0.04, desv_trazo: 0.06, jerk_medio: 28 },
  fatiga: { tasa_parpadeo: 12, dur_parpadeo_ms: 330, perclos: 0.2, vel_sacada: 1.7, inestabilidad_fijacion: 0.026, tr_medio_ms: 430, tr_desv_ms: 130, tasa_errores: 0.28, desv_trazo: 0.14, jerk_medio: 55 },
};

const ETAPAS = [
  { id: 1, titulo: "Estandarizar", formula: "z = (x − μ) / σ", instr: "movsd · subsd · divsd" },
  { id: 2, titulo: "Puntajes", formula: "l = b + Σ W·z", instr: "lea · mulsd · addsd" },
  { id: 3, titulo: "Máximo", formula: "m = max(l)", instr: "maxsd" },
  { id: 4, titulo: "Exponencial", formula: "eˣ = 2ᶠ · 2ⁿ", instr: "fldl2e · frndint · f2xm1 · fscale" },
  { id: 5, titulo: "Softmax e índice", formula: "p = e / Σe", instr: "divsd · mulsd" },
];

// Estado simbólico de la pila x87 durante la macro EXP_X87 (st0 a la izquierda)
const PILA_X87 = [
  ["fld qword [rsp+112]", "[x]"], ["fldl2e", "[log₂e, x]"], ["fmulp st1, st0", "[y]"], ["fld st0", "[y, y]"],
  ["frndint", "[n, y]"], ["fsub st1, st0", "[n, f]"], ["fxch st1", "[f, n]"], ["f2xm1", "[2ᶠ−1, n]"],
  ["fld1", "[1, 2ᶠ−1, n]"], ["faddp st1, st0", "[2ᶠ, n]"], ["fscale", "[2ᶠ·2ⁿ, n]"], ["fstp st1", "[eˣ]"],
];

const f = (v, d = 4) => (Number.isFinite(v) ? v.toLocaleString("es-BO", { minimumFractionDigits: d, maximumFractionDigits: d }) : "—");
const SUP = { "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };
const exp = (v) => {
  const [m, e] = v.toExponential(3).split("e");
  return `${m} × 10${String(Number(e)).split("").map((c) => SUP[c] ?? c).join("")}`;
};
const nombre = (clave) => METRICAS.find((m) => m.clave === clave)?.nombre ?? clave;

/** Rangos de líneas (base 0) del código fuente que corresponden a cada etapa, a partir de las marcas "; ---- n)". */
function calcularRangos(lineas) {
  const marcas = {};
  lineas.forEach((t, i) => { const m = t.match(/^\s*;\s*-{4}\s*(\d)\)/); if (m) marcas[Number(m[1])] = i; });
  const fin = lineas.findIndex((t) => /^\s*ret\b/.test(t));
  const r = {};
  for (let e = 1; e <= 5; e++) {
    const ini = marcas[e];
    const sig = e === 5 ? (fin >= 0 ? fin + 1 : lineas.length) : marcas[e + 1];
    r[e] = ini !== undefined ? [[ini, (sig ?? lineas.length) - 1]] : [];
  }
  const a = lineas.findIndex((t) => /^\s*%macro\s+EXP_X87/.test(t));
  const b = lineas.findIndex((t) => /^\s*%endmacro/.test(t));
  if (a >= 0 && b > a && r[4]) r[4].unshift([a, b]);
  return r;
}

export default function MotorAsm({ resultado }) {
  const [info, setInfo] = useState(null);
  const [fuenteDatos, setFuenteDatos] = useState(resultado ? "ultimo" : "fatiga");
  const [traza, setTraza] = useState(null);
  const [error, setError] = useState("");
  const [etapa, setEtapa] = useState(4);
  const codigo = useRef(null);

  useEffect(() => { obtenerInfoMotor().then(setInfo).catch((e) => setError(e.message)); }, []);
  useEffect(() => {
    const datos = fuenteDatos === "ultimo" ? resultado?.caracteristicas : EJEMPLOS[fuenteDatos];
    if (!datos) return;
    setTraza(null);
    obtenerTrazaMotor(datos).then((t) => { setTraza(t); setError(""); }).catch((e) => setError(e.message));
  }, [fuenteDatos, resultado]);

  const lineas = useMemo(() => (info?.fuente ? info.fuente.split("\n") : []), [info]);
  const rangos = useMemo(() => calcularRangos(lineas), [lineas]);
  const resaltada = (i) => (rangos[etapa] ?? []).some(([a, b]) => i >= a && i <= b);

  useEffect(() => {
    const el = codigo.current;
    const primera = el?.querySelector(".linea--resaltada");
    if (el && primera) el.scrollTo({ top: Math.max(0, primera.offsetTop - 48), behavior: "smooth" });
  }, [etapa, lineas]);

  const mejor = traza ? traza.probabilidades.indexOf(Math.max(...traza.probabilidades)) : 0;

  return (
    <section className="motor" aria-labelledby="titulo-motor">
      <h1 id="titulo-motor" className="titulo-seccion">Motor ASM</h1>
      <p className="lede">
        Aquí ves cómo el programa escrito en ensamblador x86-64 convierte tus 10 métricas en un nivel y un índice, etapa por etapa.
        Elige una etapa para ver sus números y las líneas de <code>neurofit.asm</code> que la ejecutan.
      </p>

      <div className="motor__chips">
        <span className="chip-motor"><Cpu size={15} aria-hidden="true" /> {info?.disponible ? "Motor ensamblador activo" : "Motor ensamblador no disponible"}</span>
        {info?.objeto && <span className="chip-motor">{info.objeto.instrucciones} instrucciones</span>}
        {info?.objeto && <span className="chip-motor">{info.objeto.bytes_codigo} bytes de código</span>}
        <span className="chip-motor">función <code>nf_clasificar</code></span>
      </div>

      <div className="motor__datos" role="group" aria-label="Datos de entrada">
        <span>Datos de entrada:</span>
        {[["ultimo", "Mi último resultado", !resultado], ["optimo", "Ejemplo Óptimo", false], ["fatiga", "Ejemplo Fatiga", false]].map(([id, texto, off]) => (
          <button key={id} type="button" disabled={off} className={fuenteDatos === id ? "boton-nivel boton-nivel--activo" : "boton-nivel"}
            style={{ "--c": "var(--petroleo)" }} onClick={() => setFuenteDatos(id)}>{texto}</button>
        ))}
      </div>

      {error && <p className="error" role="alert">{error}</p>}
      {!traza && !error && <p className="cargando"><LoaderCircle className="girar" size={18} /> Calculando…</p>}

      {traza && (
        <>
          {traza.peso_tactil < 1 && (
            <p className="nota-chica">Las 5 métricas táctiles se acercaron a su media de entrenamiento (peso {Math.round(traza.peso_tactil * 100)} %) antes de entrar al motor.</p>
          )}

          <ol className="motor__etapas">
            {ETAPAS.map((e) => (
              <li key={e.id}>
                <button type="button" className={etapa === e.id ? "etapa-motor etapa-motor--activa" : "etapa-motor"} onClick={() => setEtapa(e.id)} aria-pressed={etapa === e.id}>
                  <span className="etapa-motor__num">{e.id}</span>
                  <b>{e.titulo}</b>
                  <span className="etapa-motor__formula">{e.formula}</span>
                  <small>{e.instr}</small>
                </button>
              </li>
            ))}
          </ol>

          <div className="motor__detalle">
            {etapa === 1 && (
              <div className="tabla-envoltorio">
                <table className="tabla">
                  <thead><tr><th>Métrica</th><th>x</th><th>μ</th><th>σ</th><th>z</th></tr></thead>
                  <tbody>{traza.nombres.map((n, i) => (
                    <tr key={n}><td>{nombre(n)}</td><td>{f(traza.x[i], 3)}</td><td>{f(traza.mu[i], 3)}</td><td>{f(traza.sigma[i], 3)}</td><td><b>{f(traza.z[i], 4)}</b></td></tr>
                  ))}</tbody>
                </table>
              </div>
            )}
            {etapa === 2 && (
              <div className="tabla-envoltorio">
                <table className="tabla">
                  <thead><tr><th>Métrica</th><th>z</th>{NIVELES.map((n) => <th key={n.id}>W·z ({n.nombre})</th>)}</tr></thead>
                  <tbody>
                    {traza.nombres.map((n, i) => (
                      <tr key={n}><td>{nombre(n)}</td><td>{f(traza.z[i], 3)}</td>{[0, 1, 2].map((k) => <td key={k}>{f(traza.terminos[k][i], 3)}</td>)}</tr>
                    ))}
                    <tr><td>Sesgo b</td><td></td>{[0, 1, 2].map((k) => <td key={k}>{f(traza.b[k], 3)}</td>)}</tr>
                    <tr className="tabla__total"><td><b>Puntaje l</b></td><td></td>{[0, 1, 2].map((k) => <td key={k}><b>{f(traza.puntajes[k], 3)}</b></td>)}</tr>
                  </tbody>
                </table>
              </div>
            )}
            {etapa === 3 && (
              <p className="motor__texto">
                m = máx(l₀, l₁, l₂) = máx({traza.puntajes.map((v) => f(v, 3)).join("; ")}) = <b>{f(traza.maximo, 3)}</b>
                {" "}(clase <b>{NIVELES[traza.puntajes.indexOf(traza.maximo)].nombre}</b>).
                Restar este máximo hace que el mayor exponente sea 0 y e⁰ = 1: así ninguna exponencial se desborda.
              </p>
            )}
            {etapa === 4 && (
              <>
                <div className="tabla-envoltorio">
                  <table className="tabla">
                    <thead><tr><th>Clase</th><th>x = l − m</th><th>y = x·log₂e</th><th>n</th><th>f = y − n</th><th>F2XM1 (2ᶠ−1)</th><th>2ᶠ</th><th>eˣ (FSCALE)</th></tr></thead>
                    <tbody>{traza.exponenciales.map((e, k) => (
                      <tr key={k}><td>{NIVELES[k].nombre}</td><td>{f(e.x, 4)}</td><td>{f(e.y, 4)}</td><td>{e.n}</td><td>{f(e.f, 4)}</td><td>{f(e.f2xm1, 6)}</td><td>{f(e.pot2f, 6)}</td><td><b>{exp(e.valor)}</b></td></tr>
                    ))}</tbody>
                  </table>
                </div>
                <details className="motor__pila">
                <summary>Ver la pila de la FPU x87 durante la macro <code>EXP_X87</code></summary>
                <div className="tabla-envoltorio">
                  <table className="tabla tabla--pila">
                    <thead><tr><th>Instrucción</th><th>Pila (st0 a la izquierda)</th></tr></thead>
                    <tbody>{PILA_X87.map(([i, p]) => <tr key={i}><td><code>{i}</code></td><td>{p}</td></tr>)}</tbody>
                  </table>
                </div>
                </details>
              </>
            )}
            {etapa === 5 && (
              <div className="motor__resultado">
                <ul className="probabilidades" aria-label="Probabilidad por nivel">
                  {NIVELES.map((n) => (
                    <li key={n.id}>
                      <span>{n.nombre}</span>
                      <span className="probabilidades__pista"><i style={{ width: `${traza.probabilidades[n.id] * 100}%`, background: n.color }} /></span>
                      <b>{(traza.probabilidades[n.id] * 100).toFixed(1)} %</b>
                    </li>
                  ))}
                </ul>
                <p className="motor__texto">
                  S = Σ eˣ = {f(traza.suma, 6)}. Índice = 100·(0.5·p₁ + p₂) = <b>{f(traza.indice, 2)}</b> → <b style={{ color: NIVELES[mejor].color }}>{NIVELES[mejor].nombre}</b>
                </p>
              </div>
            )}
          </div>

          <div className="motor__comparacion">
            {traza.asm ? (
              <>
                <p>
                  <b>El ensamblador devolvió:</b> índice {f(traza.asm.indice, 4)}; probabilidades {traza.asm.probabilidades.map((v) => (v * 100).toFixed(2) + " %").join(" · ")}.
                </p>
                <p>
                  Coincide con el paso a paso mostrado aquí (diferencia máxima <b>{traza.asm.error_maximo.toExponential(1)}</b>, es decir, redondeo de doble precisión).
                  Una llamada tarda unos <b>{traza.asm.microsegundos_por_llamada.toFixed(1)} µs</b>, casi todo costo del puente con Python.
                </p>
              </>
            ) : (
              <p>El motor ensamblador no está compilado en este equipo: se muestran solo los cálculos de referencia. Ejecuta <code>make -C motor</code> en <code>servicio/</code>.</p>
            )}
            <p className="nota-chica">Los pasos intermedios se reproducen en Python con las mismas fórmulas y el mismo orden; el resultado final lo calcula y verifica la rutina ensamblada real.</p>
          </div>
        </>
      )}

      {lineas.length > 0 && (
        <>
          <h2>Código fuente: <code>servicio/motor/neurofit.asm</code></h2>
          <div className="motor__codigo" ref={codigo} role="region" aria-label="Código fuente en ensamblador" tabIndex={0}>
            {lineas.map((t, i) => (
              <div key={i} className={resaltada(i) ? "linea linea--resaltada" : "linea"}>
                <span className="linea__num">{i + 1}</span><code>{t || " "}</code>
              </div>
            ))}
          </div>
        </>
      )}

      <h2><Terminal size={20} aria-hidden="true" /> Compruébalo en la terminal</h2>
      <pre className="motor__terminal">{`cd ~/NeuroFitAI/servicio
objdump -d -M intel motor/neurofit.o | less      # instrucciones reales y sus bytes
nm -D motor/libneurofit.so | grep nf_            # símbolo exportado`}</pre>
    </section>
  );
}
