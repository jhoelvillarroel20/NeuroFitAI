"use client";
import { useState } from "react";
import { Activity, Cpu, Gauge, History, House, Network, ScanEye } from "lucide-react";
import Evaluar from "@/components/Evaluar";
import Historial from "@/components/Historial";
import Inicio from "@/components/Inicio";
import MotorAsm from "@/components/MotorAsm";
import Proyecto from "@/components/Proyecto";
import Resultados from "@/components/Resultados";
import { PROYECTO } from "@/lib/config";

const VISTAS = [
  { id: "inicio", nombre: "Inicio", Icono: House },
  { id: "evaluar", nombre: "Evaluación", Icono: ScanEye },
  { id: "resultados", nombre: "Resultado", Icono: Gauge },
  { id: "motor", nombre: "Motor ASM", Icono: Cpu },
  { id: "historial", nombre: "Historial", Icono: History },
  { id: "proyecto", nombre: "Proyecto", Icono: Network },
];

export default function Aplicacion() {
  const [vista, setVista] = useState("inicio");
  const [resultado, setResultado] = useState(null);
  const [evaluacion, setEvaluacion] = useState(0); // al cambiar, se reinicia la evaluación

  const nueva = () => { setEvaluacion((n) => n + 1); setVista("evaluar"); };
  const terminar = (r) => { setResultado(r); setVista("resultados"); };

  return (
    <div className="app">
      <nav className="riel" aria-label="Secciones">
        <div className="riel__marca">
          <Activity size={22} aria-hidden="true" />
          <span>{PROYECTO.nombre}</span>
        </div>
        <ul>
          {VISTAS.map(({ id, nombre, Icono }) => (
            <li key={id}>
              <button type="button" className={id === vista ? "riel__item riel__item--activo" : "riel__item"}
                aria-current={id === vista ? "page" : undefined} onClick={() => setVista(id)}>
                <Icono size={20} aria-hidden="true" />
                <span>{nombre}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="riel__pie">
          <img src="/escudo-ficct.png" alt="Escudo de la FICCT" width="38" />
          <p>FICCT · UAGRM<br />Santa Cruz de la Sierra, {PROYECTO.anio}</p>
        </div>
      </nav>

      <main className="contenido">
        {vista === "inicio" && <Inicio alEmpezar={nueva} />}
        {vista === "evaluar" && <Evaluar key={evaluacion} alTerminar={terminar} />}
        {vista === "resultados" && <Resultados resultado={resultado} alNueva={nueva} />}
        {vista === "motor" && <MotorAsm resultado={resultado} />}
        {vista === "historial" && <Historial alEmpezar={nueva} />}
        {vista === "proyecto" && <Proyecto />}
      </main>
    </div>
  );
}
