"use client";
// =====================================================================
// NeuroFit AI :: cámara + detección de malla facial (MediaPipe en el navegador)
// El video NO sale del dispositivo: solo se calculan números (EAR, posición del iris).
// =====================================================================
import { useCallback, useEffect, useRef, useState } from "react";
import { MODELO_URL } from "./config";
import { medirCuadro } from "./ocular.mjs";

async function crearDetector() {
  const { FaceLandmarker, FilesetResolver } = await import("@mediapipe/tasks-vision");
  const vision = await FilesetResolver.forVisionTasks("/mediapipe"); // copiado por scripts/copiar-wasm.mjs
  const opciones = (delegate) => ({
    baseOptions: { modelAssetPath: MODELO_URL, delegate },
    runningMode: "VIDEO",
    numFaces: 1,
  });
  try {
    return await FaceLandmarker.createFromOptions(vision, opciones("GPU"));
  } catch {
    return await FaceLandmarker.createFromOptions(vision, opciones("CPU"));
  }
}

function traducirError(e) {
  switch (e?.name) {
    case "NotAllowedError": return "Permiso de cámara denegado. Actívalo en la barra de direcciones del navegador y vuelve a intentar.";
    case "NotFoundError": return "No se encontró ninguna cámara conectada.";
    case "NotReadableError": return "Otra aplicación está usando la cámara. Ciérrala y vuelve a intentar.";
    default:
      if (e instanceof TypeError || /fetch|network|load/i.test(e?.message || "")) {
        return "No se pudo descargar el modelo de visión. La primera vez se necesita internet; para usarlo sin conexión guarda el modelo en public/modelos/ y configura NEXT_PUBLIC_MODELO_URL (ver README).";
      }
      return e?.message || "Error desconocido al iniciar la cámara.";
  }
}

export function useDeteccion() {
  const videoRef = useRef(null);
  const [estado, setEstado] = useState("apagada"); // apagada | cargando | lista | error
  const [error, setError] = useState("");
  const [aspecto, setAspecto] = useState(4 / 3);
  const detector = useRef(null);
  const flujo = useRef(null);
  const raf = useRef(0);
  const activo = useRef(false);
  const oyentes = useRef(new Set());
  const ultimoVideoT = useRef(-1);

  const detener = useCallback(() => {
    activo.current = false;
    cancelAnimationFrame(raf.current);
    flujo.current?.getTracks().forEach((t) => t.stop());
    flujo.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setEstado((e) => (e === "error" ? e : "apagada"));
  }, []);

  const bucle = useCallback(() => {
    if (!activo.current) return;
    const v = videoRef.current;
    if (v && v.readyState >= 2 && v.currentTime !== ultimoVideoT.current) {
      ultimoVideoT.current = v.currentTime;
      const t = performance.now();
      const resultado = detector.current.detectForVideo(v, t);
      const lm = resultado.faceLandmarks?.[0];
      const asp = v.videoWidth && v.videoHeight ? v.videoWidth / v.videoHeight : 4 / 3;
      const cuadro = lm
        ? { t, ok: true, lm, ...medirCuadro(lm, asp) }
        : { t, ok: false, lm: null, ear: 0, gx: 0.5, gy: 0 };
      oyentes.current.forEach((f) => f(cuadro));
    }
    raf.current = requestAnimationFrame(bucle);
  }, []);

  /** Enciende cámara y modelo. Devuelve true si todo quedó listo. */
  const iniciar = useCallback(async () => {
    setEstado("cargando");
    setError("");
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Este navegador no permite usar la cámara. Usa Chrome, Edge o Safari actualizados y abre la página desde localhost o HTTPS.");
      }
      detector.current ??= await crearDetector();
      flujo.current = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } },
        audio: false,
      });
      const v = videoRef.current;
      v.srcObject = flujo.current;
      await v.play();
      setAspecto(v.videoWidth && v.videoHeight ? v.videoWidth / v.videoHeight : 4 / 3);
      activo.current = true;
      setEstado("lista");
      bucle();
      return true;
    } catch (e) {
      flujo.current?.getTracks().forEach((t) => t.stop());
      flujo.current = null;
      setError(traducirError(e));
      setEstado("error");
      return false;
    }
  }, [bucle]);

  /** Registra una función que recibe cada cuadro medido. Devuelve la función para cancelar. */
  const suscribir = useCallback((f) => {
    oyentes.current.add(f);
    return () => oyentes.current.delete(f);
  }, []);

  useEffect(() => () => {
    detener();
    detector.current?.close?.();
    detector.current = null; // en modo desarrollo React monta dos veces: no reutilizar un detector cerrado
  }, [detener]);

  return { videoRef, estado, error, aspecto, iniciar, detener, suscribir };
}
