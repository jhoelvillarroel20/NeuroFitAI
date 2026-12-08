"use client";
import { useEffect, useState } from "react";

// Semicírculo de 0 a 100 con tres zonas. La aguja entra animada al montar.
const CX = 120, CY = 120, RADIO = 96;
const punto = (valor, r) => {
  const ang = ((180 - valor * 1.8) * Math.PI) / 180;
  return [CX + r * Math.cos(ang), CY - r * Math.sin(ang)];
};
const arco = (a, b) => {
  const [x1, y1] = punto(a, RADIO), [x2, y2] = punto(b, RADIO);
  return `M ${x1} ${y1} A ${RADIO} ${RADIO} 0 0 1 ${x2} ${y2}`;
};

export default function Medidor({ valor, color }) {
  const [v, setV] = useState(0);
  useEffect(() => { const id = setTimeout(() => setV(valor), 80); return () => clearTimeout(id); }, [valor]);
  return (
    <figure className="medidor">
      <svg viewBox="0 0 240 150" role="img" aria-label={`Índice de fatiga: ${valor} de 100`}>
        <path d={arco(0, 100)} className="medidor__riel" />
        <path d={arco(0, 33)} stroke="var(--ok)" className="medidor__zona" />
        <path d={arco(34, 66)} stroke="var(--medio)" className="medidor__zona" />
        <path d={arco(67, 100)} stroke="var(--alto)" className="medidor__zona" />
        <g className="medidor__aguja" style={{ transform: `rotate(${v * 1.8 - 90}deg)`, transformOrigin: `${CX}px ${CY}px`, transformBox: "view-box" }}>
          <line x1={CX} y1={CY} x2={CX} y2={CY - RADIO + 14} stroke={color} strokeWidth="4" strokeLinecap="round" />
        </g>
        <circle cx={CX} cy={CY} r="8" fill={color} />
        <text x="22" y="142" className="medidor__marca">0</text>
        <text x="218" y="142" className="medidor__marca" textAnchor="end">100</text>
      </svg>
      <figcaption>
        <span className="medidor__valor" style={{ color }}>{Math.round(valor)}</span>
        <span className="medidor__unidad">de 100</span>
      </figcaption>
    </figure>
  );
}
