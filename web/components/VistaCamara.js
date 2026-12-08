"use client";
import { useEffect, useRef, useState } from "react";
import { CameraOff, LoaderCircle, ScanFace } from "lucide-react";
import { IRIS_A, IRIS_B, OJO_A, OJO_B } from "@/lib/ocular.mjs";

function dibujar(cv, cuadro, aspecto) {
  const ancho = 320, alto = Math.round(320 / aspecto);
  if (cv.width !== ancho || cv.height !== alto) { cv.width = ancho; cv.height = alto; }
  const ctx = cv.getContext("2d");
  ctx.clearRect(0, 0, ancho, alto);
  if (!cuadro.ok) return;
  const punto = (i, r, color) => {
    ctx.beginPath();
    ctx.arc(cuadro.lm[i].x * ancho, cuadro.lm[i].y * alto, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  };
  [...OJO_A, ...OJO_B].forEach((i) => punto(i, 1.8, "#7ff0e0"));
  [IRIS_A, IRIS_B].forEach((i) => punto(i, 3.2, "#a39bff"));
}

/** Vista previa espejada con los puntos del ojo y el iris que está leyendo el modelo. */
export default function VistaCamara({ det }) {
  const lienzo = useRef(null);
  const ultimoAviso = useRef(0);
  const [lectura, setLectura] = useState({ ok: false, ear: 0 });
  const { suscribir, aspecto, estado, error, videoRef } = det;

  useEffect(
    () =>
      suscribir((c) => {
        if (lienzo.current) dibujar(lienzo.current, c, aspecto);
        if (c.t - ultimoAviso.current > 250) { ultimoAviso.current = c.t; setLectura({ ok: c.ok, ear: c.ear }); }
      }),
    [suscribir, aspecto]
  );

  return (
    <div className="camara">
      <div className="camara__marco" style={{ aspectRatio: aspecto }}>
        <div className="camara__espejo">
          <video ref={videoRef} playsInline muted />
          <canvas ref={lienzo} aria-hidden="true" />
        </div>
        {estado !== "lista" && (
          <div className="camara__aviso" role="status">
            {estado === "cargando" && <><LoaderCircle className="girar" size={22} /><span>Cargando modelo de visión…</span></>}
            {estado === "apagada" && <><CameraOff size={22} /><span>Cámara apagada</span></>}
            {estado === "error" && <><CameraOff size={22} /><span>No se pudo iniciar la cámara</span></>}
          </div>
        )}
      </div>
      {estado === "lista" && (
        <p className={lectura.ok ? "camara__estado camara__estado--ok" : "camara__estado camara__estado--no"} role="status">
          <ScanFace size={16} aria-hidden="true" />
          {lectura.ok ? `Rostro detectado · apertura del ojo ${lectura.ear.toFixed(2)}` : "No veo tu rostro: acércate y busca más luz"}
        </p>
      )}
    </div>
  );
}
