// =====================================================================
// NeuroFit AI :: configuración central. Edita aquí los datos del proyecto.
// =====================================================================

// Por defecto la web llama a /api (reenviado al servicio). Solo cambia esto si el servicio está en otro servidor.
export const API_URL = (process.env.NEXT_PUBLIC_API_URL || "/api").replace(/\/$/, "");

// Modelo de MediaPipe. Para usarlo sin internet: descárgalo en public/modelos/ y cambia esta variable.
export const MODELO_URL =
  process.env.NEXT_PUBLIC_MODELO_URL ||
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

// Duración de cada etapa, en segundos
export const DURACION = { calibracion: 4, cuenta: 3, ocular: 30, reaccion: 15, trazo: 15 };
export const PUNTO_MS = 1900; // cuánto permanece quieto el punto guía

// Datos del proyecto (pantalla "Proyecto" y pie de página).
export const PROYECTO = {
  nombre: "NeuroFit AI",
  numero: 43,
  descripcion:
    "Plataforma de evaluación de fatiga cognitiva y estrés mediante seguimiento ocular y dinámica táctil, con visión por computadora y un motor de clasificación programado en ensamblador x86-64.",
  universidad: "Universidad Autónoma Gabriel René Moreno",
  facultad: "Facultad de Ingeniería en Ciencias de la Computación y Telecomunicaciones",
  materia: "Programación Ensamblador",
  tutor: "MSc. Ing. Valentín Guzmán Flores",
  integrantes: [
    { nombre: "Villarroel Rocha Jhoel Arturo", registro: "225003491", carrera: "Ing. Sistemas" },
    { nombre: "Torrico Maquera Gustavo Gilmer", registro: "225003317", carrera: "Ing. Sistemas" },
    { nombre: "Rodriguez Ramirez Patricia", registro: "225002965", carrera: "Ing. Sistemas" },
    { nombre: "Chiri Condori Juan David", registro: "225032260", carrera: "Ing. Sistemas" },
    { nombre: "Osorio Portanda Pablo Alejandro", registro: "225002310", carrera: "Ing. Sistemas" },
  ],
  anio: 2026,
};

// Motor de clasificación preferido: "asm" (ensamblador NASM) o "sklearn" (Python).
// Si el motor asm no está compilado, el servicio usa sklearn automáticamente.
export const MOTOR = "asm";
export const NOMBRES_MOTOR = { asm: "Ensamblador x86-64 (NASM)", sklearn: "Python (scikit-learn)" };

export const NIVELES = [
  { id: 0, nombre: "Óptimo", color: "var(--ok)", resumen: "Tus señales están dentro de lo esperado en un estado de alerta." },
  { id: 1, nombre: "Estrés moderado", color: "var(--medio)", resumen: "Tus señales muestran un desgaste que conviene atender pronto." },
  { id: 2, nombre: "Fatiga severa", color: "var(--alto)", resumen: "Tus señales indican un agotamiento alto: conviene descansar antes de seguir." },
];

// Las 10 métricas. `min`/`max` coinciden con servicio/app/caracteristicas.py.
// `ref` es un rango orientativo de la literatura; null = sin referencia fiable (compara con tu historial).
export const METRICAS = [
  { clave: "tasa_parpadeo", grupo: "Ojos", nombre: "Frecuencia de parpadeo", unidad: "por min", dec: 1, min: 0, max: 90, ref: [10, 25],
    info: "Cuántas veces parpadeas por minuto. Con fatiga suele desordenarse." },
  { clave: "dur_parpadeo_ms", grupo: "Ojos", nombre: "Duración del parpadeo", unidad: "ms", dec: 0, min: 0, max: 3000, ref: [80, 250],
    info: "Un parpadeo largo es señal de párpados pesados." },
  { clave: "perclos", grupo: "Ojos", nombre: "PERCLOS", unidad: "% del tiempo", dec: 1, min: 0, max: 1, ref: [0, 0.1], porcentaje: true,
    info: "Porcentaje del tiempo con los ojos casi cerrados. Es un indicador clásico de somnolencia." },
  { clave: "vel_sacada", grupo: "Ojos", nombre: "Velocidad de sacada", unidad: "anchos de ojo/s", dec: 2, min: 0, max: 30, ref: null,
    info: "Qué tan rápido saltan tus ojos de un punto a otro. Baja cuando estás cansado." },
  { clave: "inestabilidad_fijacion", grupo: "Ojos", nombre: "Inestabilidad de la mirada", unidad: "anchos de ojo", dec: 3, min: 0, max: 1, ref: null,
    info: "Cuánto se mueve tu mirada mientras intentas mantenerla quieta." },
  { clave: "tr_medio_ms", grupo: "Manos", nombre: "Tiempo de reacción", unidad: "ms", dec: 0, min: 0, max: 3000, ref: [200, 300],
    info: "Tiempo medio que tardas en tocar un estímulo." },
  { clave: "tr_desv_ms", grupo: "Manos", nombre: "Variación del tiempo de reacción", unidad: "ms", dec: 0, min: 0, max: 3000, ref: null,
    info: "Qué tan irregulares son tus reacciones. Con fatiga hay lapsos largos." },
  { clave: "tasa_errores", grupo: "Manos", nombre: "Errores", unidad: "% de intentos", dec: 1, min: 0, max: 1, ref: [0, 0.1], porcentaje: true,
    info: "Estímulos que no tocaste a tiempo y toques fuera de lugar." },
  { clave: "desv_trazo", grupo: "Manos", nombre: "Desviación del trazo", unidad: "radios", dec: 3, min: 0, max: 3, ref: null,
    info: "Qué tan lejos te alejas del círculo guía, relativo a su tamaño." },
  { clave: "jerk_medio", grupo: "Manos", nombre: "Temblor del trazo (jerk)", unidad: "radios/s³", dec: 1, min: 0, max: 2000, ref: null,
    info: "Qué tan brusco es el movimiento de tu mano; a más jerk, menos fluidez." },
];

export function formatearMetrica(m, valor) {
  const v = m.porcentaje ? valor * 100 : valor;
  return v.toLocaleString("es-BO", { minimumFractionDigits: m.porcentaje ? 1 : m.dec, maximumFractionDigits: m.porcentaje ? 1 : m.dec });
}
