# NeuroFit AI

Evaluación de fatiga cognitiva y estrés con **cámara** (parpadeo y mirada) y **pantalla táctil** (reacción y trazo).
Organización por capas, inspirada en DeepAsm64: cada una es simple de entender.

```
NeuroFitAI/
├── web/        Interfaz (Next.js + React). Mide con la cámara (MediaPipe) y la pantalla táctil.
├── docs/       Documentación LaTeX (APA) y PDF compilado
├── servicio/   API (FastAPI) + historial (SQLite) + modelo (scikit-learn)
│   └── motor/  Motor de clasificación en ENSAMBLADOR x86-64 (NASM): neurofit.asm

└── docker-compose.yml
```

## Cómo funciona
1. El navegador calcula **10 métricas** (5 oculares, 5 táctiles). El video no sale del dispositivo.
2. Envía esos 10 números a `POST /predecir`.
3. El motor en ensamblador (`servicio/motor/neurofit.asm`) calcula la regresión logística con softmax; Python solo se lo llama por `ctypes`. Devuelve el nivel (Óptimo / Estrés moderado / Fatiga severa), un índice 0–100 y recomendaciones.

| Archivo clave | Qué hace |
|---|---|
| `web/lib/ocular.mjs` | EAR, parpadeos, PERCLOS, sacadas, fijación, mapa de calor |
| `web/lib/tactil.mjs` | Tiempo de reacción, errores, desviación y jerk del trazo |
| `web/lib/deteccion.js` | Cámara + MediaPipe Face Landmarker |
| `web/components/Pasos.js` | Los 4 pasos de la evaluación |
| `web/lib/config.js` | **Aquí completas** integrantes, tutor y materia; duraciones y rangos de referencia |
| `servicio/motor/neurofit.asm` | **Motor en NASM**: estandarización (SSE2), producto punto, softmax con x87 |
| `servicio/app/caracteristicas.py` | Las 10 características y sus rangos (fuente única) |
| `servicio/entrenamiento/` | Datos simulados, entrenamiento y exportación de datos reales |

## Requisitos
Node.js 20+, Python 3.11+, una webcam y Chrome o Edge. La cámara solo funciona en `localhost` o HTTPS.
Para el motor en ensamblador: **Linux, WSL2 (Windows) o Docker** con `nasm` (`sudo apt install nasm make`). El ensamblador está escrito para Linux x86-64; en Windows nativo el servicio funciona igual pero usa scikit-learn (la pantalla Resultado indica qué motor se usó).

## Ejecutar (2 terminales)
**Servicio de IA**
```bash
cd servicio
python -m venv .venv && source .venv/bin/activate     # Windows: .venv\Scripts\activate
pip install -r requirements.txt
make -C motor                                         # compila el motor en ensamblador (Linux/WSL)
python -m entrenamiento.entrenar                      # crea el modelo y exporta los pesos al motor
uvicorn app.main:app --port 8000                      # docs en http://localhost:8000/docs
```
**Web**
```bash
cd web
cp .env.example .env.local                            # Windows: copy .env.example .env.local
npm install
npm run dev                                           # http://localhost:3000
# (para celular o compartir: npm run build && npm start, ver LEEME_EJECUCION.txt)
```
O todo junto: `docker compose up --build`.

Guía detallada paso a paso: **LEEME_EJECUCION.txt**.

Pruebas: `cd servicio && pytest` (10) y `cd web && npm test` (8).

Instalación de cero, celular, compartir, datos reales, peso de las pruebas táctiles (`PESO_TACTIL`, 0.4 por defecto) y la pantalla **Motor ASM**: **LEEME_EJECUCION.txt**. Guion de la feria: **GUION_FERIA_INVESTIGACION.txt**. Diapositivas: **Presentacion_NeuroFitAI.pptx**.

## Datos reales (lo más importante)
El modelo inicial se entrena con **datos simulados**: sirve para probar el sistema, **no** para afirmar que detecta fatiga. Para validarlo:
1. Reúne 15–30 personas; cada una hace 2–3 evaluaciones (por ejemplo, al inicio y al final de la jornada).
2. Tras cada resultado, la persona marca cómo se siente realmente: se guarda como etiqueta.
3. `python -m entrenamiento.exportar_dataset`, `python -m entrenamiento.resumen_datos` y luego `python -m entrenamiento.entrenar --real` (valida separando personas si hay alias).
4. Los umbrales de `web/lib/ocular.mjs` (`UMBRALES`) están sin calibrar: ajústalos con tus datos.

## Sin internet (feria)
El WASM de MediaPipe se copia solo a `web/public/mediapipe` al instalar. El modelo `face_landmarker.task` se descarga de Google la primera vez; para usarlo sin conexión guárdalo en `web/public/modelos/` y pon `NEXT_PUBLIC_MODELO_URL=/modelos/face_landmarker.task` en `.env.local`.

## Aviso
Herramienta de apoyo a la prevención. No es un dispositivo médico ni un diagnóstico.
