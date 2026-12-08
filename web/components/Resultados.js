"use client";
import { useState } from "react";
import { Check, Printer, RotateCcw, TriangleAlert } from "lucide-react";
import { METRICAS, NIVELES, NOMBRES_MOTOR, PROYECTO, formatearMetrica } from "@/lib/config";
import { etiquetar } from "@/lib/api";
import Medidor from "./Medidor";
import MapaCalor from "./MapaCalor";

function dentroDeReferencia(m, valor) {
  return m.ref ? valor >= m.ref[0] && valor <= m.ref[1] : null;
}

export default function Resultados({ resultado, alNueva }) {
  const [etiqueta, setEtiqueta] = useState(null);
  const [errorEtiqueta, setErrorEtiqueta] = useState("");

  if (!resultado) {
    return (
      <section className="vacio">
        <h1 className="titulo-seccion">Resultado</h1>
        <p>Todavía no hiciste ninguna evaluación en esta sesión.</p>
        <button type="button" className="boton" onClick={alNueva}>Iniciar evaluación</button>
      </section>
    );
  }
  const nivel = NIVELES[resultado.nivel_id];
  const fecha = new Date(resultado.fecha).toLocaleString("es-BO", { dateStyle: "long", timeStyle: "short" });
  const q = resultado.calidad;

  const guardarEtiqueta = async (n) => {
    setErrorEtiqueta("");
    try { await etiquetar(resultado.id, n, resultado.token); setEtiqueta(n); } catch (e) { setErrorEtiqueta(e.message); }
  };

  // El nombre del archivo PDF que sugiere el navegador: NeuroFitAI_Resultado_<alias>_<fecha>
  const imprimir = () => {
    const anterior = document.title;
    const alias = (resultado.nombre || "evaluacion").replace(/[^\p{L}\p{N}_-]+/gu, "_");
    const dia = new Date(resultado.fecha).toISOString().slice(0, 10);
    document.title = `NeuroFitAI_Resultado_${alias}_${dia}`;
    window.addEventListener("afterprint", () => { document.title = anterior; }, { once: true });
    window.print();
  };

  return (
    <section className="resultados" aria-labelledby="titulo-resultado">
      <header className="solo-impresion">
        <img src="/escudo-ficct.png" alt="" width="46" />
        <div>
          <strong>{PROYECTO.nombre} · Informe de evaluación</strong>
          <span>{PROYECTO.universidad} · FICCT · Proyecto N.º {PROYECTO.numero}</span>
        </div>
      </header>

      <h1 id="titulo-resultado" className="titulo-seccion">Resultado</h1>
      <p className="meta">{resultado.nombre ? `${resultado.nombre} · ` : ""}{fecha} · Motor: {NOMBRES_MOTOR[resultado.motor] ?? resultado.motor}{resultado.peso_tactil < 1 ? ` · Pruebas táctiles ponderadas al ${Math.round(resultado.peso_tactil * 100)} %` : ""}</p>

      {resultado.origen_datos === "simulado" && (
        <p className="aviso" role="note">
          <TriangleAlert size={18} aria-hidden="true" />
          <span>Este modelo se entrenó con <b>datos simulados</b>: el resultado es una demostración del sistema, no una medición validada.</span>
        </p>
      )}

      <div className="resultados__cabeza">
        <Medidor valor={resultado.indice} color={nivel.color} />
        <div>
          <p className="nivel" style={{ color: nivel.color }}>{nivel.nombre}</p>
          <p className="nivel__resumen">{nivel.resumen}</p>
          <ul className="probabilidades" aria-label="Probabilidad por nivel">
            {NIVELES.map((n) => (
              <li key={n.id}>
                <span>{n.nombre}</span>
                <span className="probabilidades__pista"><i style={{ width: `${resultado.probabilidades[n.id] * 100}%`, background: n.color }} /></span>
                <b>{Math.round(resultado.probabilidades[n.id] * 100)} %</b>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <h2>Qué hacer ahora</h2>
      <ul className="recomendaciones">
        {resultado.recomendaciones.map((r) => <li key={r}>{r}</li>)}
      </ul>

      <h2>Tus 10 métricas</h2>
      <div className="grupos-metricas">
        {["Ojos", "Manos"].map((grupo) => (
          <div key={grupo} className="grupo-metricas">
            <h3>{grupo === "Ojos" ? "Medidas con la cámara" : "Medidas con la pantalla táctil"}</h3>
            <dl className="metricas">
              {METRICAS.filter((m) => m.grupo === grupo).map((m) => {
                const v = resultado.caracteristicas[m.clave];
                const dentro = dentroDeReferencia(m, v);
                return (
                  <div key={m.clave} className="metrica">
                    <dt>{m.nombre}<small>{m.info}</small></dt>
                    <dd>
                      <b>{formatearMetrica(m, v)}</b> <span>{m.unidad}</span>
                      {dentro !== null && (
                        <em className={dentro ? "chip chip--ok" : "chip chip--atencion"}>
                          {dentro ? "En el rango habitual" : "Fuera del rango habitual"}
                        </em>
                      )}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </div>
        ))}
      </div>

      <div className="mapa-fila">
        <div>
          <h2>Hacia dónde miraste</h2>
          <MapaCalor puntos={resultado.calor} />
          <p className="nota-chica">
            Los colores cálidos marcan donde tu mirada estuvo más tiempo. Es una estimación: no usa un calibrador de pantalla, sino los puntos guía de la propia prueba.
          </p>
        </div>
        {q && (
          <div className="calidad">
            <h2>Calidad de la medición</h2>
            <ul>
              <li>Rostro detectado: <b>{Math.round(q.fraccionValida * 100)} %</b> del tiempo</li>
              <li>Parpadeos contados: <b>{q.parpadeos}</b></li>
              <li>Sacadas detectadas: <b>{q.sacadas}</b></li>
              <li>Ventanas de fijación usadas: <b>{q.ventanasFijacion}</b></li>
              {q.base ? <li>Apertura base del ojo (EAR): <b>{q.base.toFixed(3)}</b></li> : null}
            </ul>
            <p className="nota-chica">Útil para calibrar: cuenta tus parpadeos reales y compáralos con los contados.</p>
          </div>
        )}
      </div>

      <div className="etiquetar no-imprimir">
        <h2>Ayuda a mejorar el modelo</h2>
        <p>¿Cómo te sientes realmente ahora? Tu respuesta se guarda junto a estas métricas y sirve para reentrenar el modelo con datos reales.</p>
        <div className="etiquetar__botones" role="group" aria-label="Cómo te sientes realmente">
          {NIVELES.map((n) => (
            <button key={n.id} type="button" className={etiqueta === n.id ? "boton-nivel boton-nivel--activo" : "boton-nivel"}
              style={{ "--c": n.color }} onClick={() => guardarEtiqueta(n.id)}>
              {etiqueta === n.id && <Check size={16} aria-hidden="true" />} {n.nombre}
            </button>
          ))}
        </div>
        {errorEtiqueta && <p className="error" role="alert">{errorEtiqueta}</p>}
      </div>

      <div className="acciones no-imprimir">
        <button type="button" className="boton" onClick={alNueva}><RotateCcw size={18} /> Nueva evaluación</button>
        <button type="button" className="boton boton--suave" onClick={imprimir}><Printer size={18} /> Guardar como PDF</button>
      </div>
      <p className="nota-chica pie-informe">Herramienta de apoyo para la prevención. No reemplaza una evaluación médica. {PROYECTO.nombre} · {PROYECTO.facultad}.</p>
    </section>
  );
}
