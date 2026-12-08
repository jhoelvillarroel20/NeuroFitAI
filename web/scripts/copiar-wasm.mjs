// Copia los archivos WASM de MediaPipe a public/mediapipe para que la detección
// facial funcione sin depender de un CDN (útil en la feria si falla el internet).
import { cpSync, existsSync, mkdirSync } from "node:fs";

const origen = "node_modules/@mediapipe/tasks-vision/wasm";
const destino = "public/mediapipe";
if (existsSync(origen)) {
  mkdirSync(destino, { recursive: true });
  cpSync(origen, destino, { recursive: true });
  console.log("MediaPipe WASM copiado a", destino);
}
