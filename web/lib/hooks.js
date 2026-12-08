"use client";
import { useEffect, useRef, useState } from "react";

/** Cuenta regresiva en segundos. Llama a onFin una sola vez cuando llega a 0. */
export function useTemporizador(activo, duracionS, onFin) {
  const [restante, setRestante] = useState(duracionS);
  const fin = useRef(onFin);
  fin.current = onFin;
  useEffect(() => {
    if (!activo) { setRestante(duracionS); return; }
    const t0 = performance.now();
    let raf = 0, ultimo = 0, terminado = false;
    const tick = (ahora) => {
      const s = duracionS - (ahora - t0) / 1000;
      if (s <= 0) {
        setRestante(0);
        if (!terminado) { terminado = true; fin.current(); }
        return;
      }
      if (ahora - ultimo > 100) { ultimo = ahora; setRestante(s); }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [activo, duracionS]);
  return restante;
}
