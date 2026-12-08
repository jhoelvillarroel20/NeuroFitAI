"use client";
import { useEffect, useRef } from "react";
import { ShieldCheck } from "lucide-react";
import { DURACION, PROYECTO } from "@/lib/config";

function Ojo() {
  const iris = useRef(null);
  const marco = useRef(null);
  // El iris sigue al puntero: la primera cosa que ve la persona es un ojo que la mira.
  useEffect(() => {
    const mover = (e) => {
      const r = marco.current.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) / window.innerWidth;
      const dy = (e.clientY - (r.top + r.height / 2)) / window.innerHeight;
      iris.current.style.transform = `translate(${dx * 90}px, ${dy * 46}px)`;
    };
    window.addEventListener("pointermove", mover);
    return () => window.removeEventListener("pointermove", mover);
  }, []);
  return (
    <div className="ojo" ref={marco} aria-hidden="true">
      <svg viewBox="0 0 400 240">
        <defs>
          <clipPath id="almendra"><path d="M20 120 Q200 -30 380 120 Q200 270 20 120 Z" /></clipPath>
          <radialGradient id="iris-grad" cx="50%" cy="45%" r="60%">
            <stop offset="0%" stopColor="#9d96ff" /><stop offset="60%" stopColor="#5148d6" /><stop offset="100%" stopColor="#1f1a78" />
          </radialGradient>
        </defs>
        <path d="M20 120 Q200 -30 380 120 Q200 270 20 120 Z" fill="#f1f8f8" />
        <g clipPath="url(#almendra)">
          <g ref={iris} className="ojo__iris">
            <circle cx="200" cy="120" r="64" fill="url(#iris-grad)" />
            <circle cx="200" cy="120" r="64" fill="none" stroke="#17135e" strokeWidth="4" />
            <circle cx="200" cy="120" r="27" fill="#08072a" />
            <circle cx="219" cy="100" r="9" fill="#fff" opacity=".85" />
          </g>
          <rect className="ojo__parpado" x="0" y="-30" width="400" height="300" />
        </g>
        <path d="M20 120 Q200 -30 380 120 Q200 270 20 120 Z" fill="none" stroke="#bfe6e6" strokeWidth="5" />
      </svg>
    </div>
  );
}

export default function Inicio({ alEmpezar }) {
  return (
    <section className="inicio" aria-labelledby="titulo-inicio">
      <div className="inicio__hero">
        <div className="inicio__texto">
          <h1 id="titulo-inicio">Mide tu fatiga mental en un minuto</h1>
          <p className="lede">
            Cuando estás agotado, parpadeas más lento, tu mirada se vuelve menos estable y tus dedos tardan más en responder.
            {" "}{PROYECTO.nombre} mide esas señales con tu cámara y tu pantalla y te da un índice de 0 a 100.
          </p>
          <button type="button" className="boton boton--grande" onClick={alEmpezar}>Empezar evaluación</button>
          <p className="nota"><ShieldCheck size={16} aria-hidden="true" /> El video se procesa en tu dispositivo y no se envía a ningún servidor.</p>
        </div>
        <Ojo />
      </div>

      <h2>Cómo funciona</h2>
      <ol className="pasos-inicio">
        <li><b>Mira un punto ({DURACION.ocular} s)</b><span>La cámara mide cuánto parpadeas y cómo se mueven tus ojos.</span></li>
        <li><b>Toca y traza ({DURACION.reaccion + DURACION.trazo} s)</b><span>Respondes a estímulos y sigues un círculo con el dedo o el mouse.</span></li>
        <li><b>Recibe tu índice</b><span>Un modelo de IA lo clasifica como Óptimo, Estrés moderado o Fatiga severa y te sugiere qué hacer.</span></li>
      </ol>
      <p className="nota-chica">Dura menos de dos minutos con la preparación. Es una herramienta de apoyo, no un diagnóstico médico.</p>
    </section>
  );
}
