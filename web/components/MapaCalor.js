"use client";
import { useEffect, useRef } from "react";

const W = 480, H = 300;

function paleta() {
  const cv = document.createElement("canvas");
  cv.width = 256; cv.height = 1;
  const ctx = cv.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 256, 0);
  [[0, "rgba(60,80,255,0)"], [0.25, "rgba(60,160,255,.75)"], [0.5, "rgba(40,220,160,.85)"], [0.75, "rgba(250,220,60,.92)"], [1, "rgba(235,50,40,1)"]]
    .forEach(([p, c]) => g.addColorStop(p, c));
  ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 1);
  return ctx.getImageData(0, 0, 256, 1).data;
}

/** Dónde estuvo tu mirada (aproximado: la prueba misma calibra la posición del iris). */
export default function MapaCalor({ puntos }) {
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current;
    const ctx = cv.getContext("2d");
    ctx.fillStyle = "#0b3a41"; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(255,255,255,.08)";
    for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo((W / 4) * i, 0); ctx.lineTo((W / 4) * i, H); ctx.stroke(); }
    for (let i = 1; i < 3; i++) { ctx.beginPath(); ctx.moveTo(0, (H / 3) * i); ctx.lineTo(W, (H / 3) * i); ctx.stroke(); }
    if (!puntos?.length) return;

    // 1) acumular densidad en el canal alfa
    const capa = document.createElement("canvas");
    capa.width = W; capa.height = H;
    const c2 = capa.getContext("2d");
    for (const [x, y] of puntos) {
      const g = c2.createRadialGradient(x * W, y * H, 0, x * W, y * H, 34);
      g.addColorStop(0, "rgba(0,0,0,.10)"); g.addColorStop(1, "rgba(0,0,0,0)");
      c2.fillStyle = g; c2.fillRect(x * W - 34, y * H - 34, 68, 68);
    }
    // 2) colorear según la densidad
    const img = c2.getImageData(0, 0, W, H);
    const colores = paleta();
    for (let i = 0; i < img.data.length; i += 4) {
      const a = img.data[i + 3];
      img.data[i] = colores[a * 4]; img.data[i + 1] = colores[a * 4 + 1];
      img.data[i + 2] = colores[a * 4 + 2]; img.data[i + 3] = colores[a * 4 + 3];
    }
    c2.putImageData(img, 0, 0);
    ctx.drawImage(capa, 0, 0);
  }, [puntos]);
  return <canvas ref={ref} width={W} height={H} className="mapa-calor" role="img" aria-label="Mapa de calor de la mirada durante la prueba ocular" />;
}
