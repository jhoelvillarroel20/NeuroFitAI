"""Fuente única de verdad de las 10 características que mide la web.

Cada una tiene (mínimo, máximo, unidad). La API rechaza valores fuera de rango
y el entrenamiento usa el mismo orden de columnas.
"""

CARACTERISTICAS = {
    # --- módulo ocular (cámara web) ---
    "tasa_parpadeo": (0.0, 90.0, "parpadeos/min"),
    "dur_parpadeo_ms": (0.0, 3000.0, "ms"),
    "perclos": (0.0, 1.0, "fracción del tiempo"),
    "vel_sacada": (0.0, 30.0, "anchos de ojo/s"),
    "inestabilidad_fijacion": (0.0, 1.0, "anchos de ojo"),
    # --- módulo motriz (pantalla táctil) ---
    "tr_medio_ms": (0.0, 3000.0, "ms"),
    "tr_desv_ms": (0.0, 3000.0, "ms"),
    "tasa_errores": (0.0, 1.0, "fracción"),
    "desv_trazo": (0.0, 3.0, "radios"),
    "jerk_medio": (0.0, 2000.0, "radios/s³"),
}

NOMBRES = list(CARACTERISTICAS)
NIVELES = ["Óptimo", "Estrés moderado", "Fatiga severa"]

RECOMENDACIONES = {
    0: [
        "Tu estado es óptimo. Aprovecha este momento para las tareas que más concentración piden.",
        "Mantén tus pausas regulares: una de 5 minutos cada 50 minutos de trabajo.",
        "Hidrátate y revisa tu postura frente a la pantalla.",
    ],
    1: [
        "Hay señales de estrés moderado. Haz una pausa de 10 minutos lejos de la pantalla.",
        "Aplica la regla 20-20-20: cada 20 minutos mira algo a 6 metros durante 20 segundos.",
        "Evita tareas críticas durante la próxima hora o revísalas con otra persona.",
    ],
    2: [
        "Se detecta fatiga severa. Evita conducir, operar equipos o tomar decisiones críticas.",
        "Descansa de verdad: dormir o una siesta corta de 20 minutos ayuda más que otra taza de café.",
        "Si esta sensación se repite varios días, consulta a un profesional de salud.",
    ],
}
