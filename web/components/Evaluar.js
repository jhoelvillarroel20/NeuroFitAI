"use client";
import { useRef, useState } from "react";
import { Camera, Check, LoaderCircle, RotateCcw, ShieldCheck, TriangleAlert } from "lucide-react";
import { predecir } from "@/lib/api";
import { useDeteccion } from "@/lib/deteccion";
import VistaCamara from "./VistaCamara";
import { PasoCalibracion, PasoOcular, PasoReaccion, PasoTrazo } from "./Pasos";

const ETAPAS = [
  { id: "camara", nombre: "Cámara", pasos: ["inicio", "calibrar"] },
  { id: "ocular", nombre: "Mirada", pasos: ["ocular"] },
  { id: "reaccion", nombre: "Reacción", pasos: ["reaccion"] },
  { id: "trazo", nombre: "Trazo", pasos: ["trazo"] },
  { id: "analisis", nombre: "Análisis", pasos: ["enviando"] },
];

export default function Evaluar({ alTerminar }) {
  const det = useDeteccion();
  const [paso, setPaso] = useState("inicio"); // inicio | calibrar | ocular | reaccion | trazo | enviando | falla
  const [nombre, setNombre] = useState("");
  const [falla, setFalla] = useState(null); // { mensaje, volverA }
  const [intento, setIntento] = useState(0);
  const datos = useRef({});

  const fallar = (mensaje, volverA) => { setFalla({ mensaje, volverA }); setPaso("falla"); };
  const reintentar = () => {
    const destino = falla.volverA;
    setFalla(null);
    if (destino === "enviar") return enviar();
    setIntento((i) => i + 1);
    setPaso(destino);
  };

  const empezar = async () => { if (await det.iniciar()) setPaso("calibrar"); };

  const alCalibrar = (base) => { datos.current.base = base; setPaso("ocular"); };

  const alOcular = (res) => {
    if (res.calidad.fraccionValida < 0.6) {
      return fallar(`Perdí tu rostro durante la prueba (solo lo vi el ${Math.round(res.calidad.fraccionValida * 100)} % del tiempo). Busca luz de frente, mantén el rostro dentro del recuadro y repite.`, "calibrar");
    }
    datos.current.ocular = res;
    det.detener(); // ya no se necesita la cámara: se libera
    setPaso("reaccion");
  };

  const alReaccion = (c) => { datos.current.reaccion = c; setPaso("trazo"); };

  const alTrazo = (c) => {
    if (!c.valido) return fallar("No registré suficiente trazo. Recorre el círculo punteado de forma continua durante los 15 segundos.", "trazo");
    datos.current.trazo = c;
    enviar();
  };

  const enviar = async () => {
    setPaso("enviando");
    const d = datos.current;
    const caracteristicas = {
      ...d.ocular.caracteristicas, ...d.reaccion,
      desv_trazo: d.trazo.desv_trazo, jerk_medio: d.trazo.jerk_medio,
    };
    try {
      const r = await predecir(caracteristicas, nombre.trim());
      alTerminar({ ...r, caracteristicas, calor: d.ocular.calor, calidad: { ...d.ocular.calidad, base: d.base }, nombre: nombre.trim(), fecha: new Date().toISOString() });
    } catch (e) {
      fallar(e.message, "enviar");
    }
  };

  const etapaActual = paso === "falla" ? ETAPAS.findIndex((e) => e.pasos.includes(falla.volverA === "enviar" ? "enviando" : falla.volverA)) : ETAPAS.findIndex((e) => e.pasos.includes(paso));
  const camaraVisible = ["inicio", "calibrar", "ocular"].includes(paso) || (paso === "falla" && falla.volverA === "calibrar");

  return (
    <section className="evaluar" aria-labelledby="titulo-evaluar">
      <h1 id="titulo-evaluar" className="titulo-seccion">Evaluación</h1>
      <ol className="etapas" aria-label="Progreso">
        {ETAPAS.map((e, i) => (
          <li key={e.id} className={i < etapaActual ? "etapa etapa--hecha" : i === etapaActual ? "etapa etapa--actual" : "etapa"}
            aria-current={i === etapaActual ? "step" : undefined}>
            <span className="etapa__marca">{i < etapaActual ? <Check size={14} /> : i + 1}</span>
            <span className="etapa__nombre">{e.nombre}</span>
          </li>
        ))}
      </ol>

      <div className="evaluar__cuerpo">
        <div className="evaluar__principal">
          {paso === "inicio" && (
            <div className="bienvenida">
              <h2>Antes de empezar</h2>
              <ul className="lista-simple">
                <li>Siéntate frente a la pantalla, con el rostro bien iluminado de frente.</li>
                <li>No muevas la cabeza durante la prueba de mirada.</li>
                <li>Tendrás a mano un dedo o un mouse para las dos pruebas siguientes.</li>
              </ul>
              <label className="campo">
                <span>Alias o código de participante (opcional)</span>
                <input value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={60} placeholder="Ej.: P01 (usa siempre el mismo)" />
              </label>
              <p className="nota"><ShieldCheck size={16} aria-hidden="true" /> El video se procesa en este dispositivo y no se envía. Al servidor solo llegan 10 números.</p>
              {det.estado === "error" && <p className="error" role="alert"><TriangleAlert size={16} aria-hidden="true" /> {det.error}</p>}
              <button type="button" className="boton" onClick={empezar} disabled={det.estado === "cargando"}>
                {det.estado === "cargando" ? <><LoaderCircle className="girar" size={18} /> Activando cámara…</> : <><Camera size={18} /> Activar cámara y empezar</>}
              </button>
            </div>
          )}
          {paso === "calibrar" && <PasoCalibracion key={intento} det={det} onListo={alCalibrar} onFalla={(m) => fallar(m, "calibrar")} />}
          {paso === "ocular" && <PasoOcular key={intento} det={det} base={datos.current.base} onTerminar={alOcular} />}
          {paso === "reaccion" && <PasoReaccion key={intento} onTerminar={alReaccion} />}
          {paso === "trazo" && <PasoTrazo key={intento} onTerminar={alTrazo} />}
          {paso === "enviando" && (
            <div className="escenario escenario--claro escenario--centro" role="status">
              <LoaderCircle className="girar" size={34} />
              <p>El modelo está analizando tus 10 métricas…</p>
            </div>
          )}
          {paso === "falla" && (
            <div className="escenario escenario--claro escenario--centro" role="alert">
              <TriangleAlert size={32} />
              <p className="falla__texto">{falla.mensaje}</p>
              <button type="button" className="boton" onClick={reintentar}><RotateCcw size={18} /> {falla.volverA === "enviar" ? "Reintentar envío" : "Repetir esta prueba"}</button>
            </div>
          )}
        </div>
        <aside className="evaluar__lateral" hidden={!camaraVisible}>
          <VistaCamara det={det} />
        </aside>
      </div>
    </section>
  );
}
