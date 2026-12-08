"use client";
import { useEffect, useState } from "react";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { LoaderCircle, Lock } from "lucide-react";
import { NIVELES } from "@/lib/config";
import { obtenerHistorial } from "@/lib/api";

const hora = (iso) => new Date(iso).toLocaleString("es-BO", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

export default function Historial({ alEmpezar }) {
  const [filas, setFilas] = useState(null);
  const [error, setError] = useState("");
  const [pedirPin, setPedirPin] = useState(false);
  const [pin, setPin] = useState("");

  const cargar = (clave = "") => {
    setError("");
    obtenerHistorial(60, clave)
      .then((f) => { setFilas(f); setPedirPin(false); })
      .catch((e) => (e.status === 401 ? (setPedirPin(true), clave && setError("PIN incorrecto.")) : setError(e.message)));
  };
  useEffect(() => { cargar(); }, []);

  const serie = filas ? [...filas].reverse().map((f) => ({ ...f, etiquetaX: hora(f.creado_en) })) : [];

  return (
    <section aria-labelledby="titulo-historial">
      <h1 id="titulo-historial" className="titulo-seccion">Historial</h1>
      {pedirPin && (
        <form className="pin" onSubmit={(e) => { e.preventDefault(); cargar(pin); }}>
          <p><Lock size={16} aria-hidden="true" /> El historial está protegido. Ingresa el PIN de administrador.</p>
          <input type="password" value={pin} onChange={(e) => setPin(e.target.value)} aria-label="PIN de administrador" autoComplete="off" />
          <button type="submit" className="boton">Ver historial</button>
        </form>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      {!filas && !error && !pedirPin && <p className="cargando"><LoaderCircle className="girar" size={18} /> Cargando…</p>}
      {filas && filas.length === 0 && (
        <div className="vacio">
          <p>Aún no hay evaluaciones guardadas.</p>
          <button type="button" className="boton" onClick={alEmpezar}>Hacer la primera</button>
        </div>
      )}
      {filas && filas.length > 0 && (
        <>
          <div className="grafica" role="img" aria-label="Evolución del índice de fatiga">
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={serie} margin={{ top: 12, right: 16, bottom: 0, left: -12 }}>
                <CartesianGrid stroke="#d5e1e2" strokeDasharray="3 4" />
                <XAxis dataKey="etiquetaX" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
                <YAxis domain={[0, 100]} ticks={[0, 33, 67, 100]} tick={{ fontSize: 11 }} />
                <ReferenceLine y={33} stroke="var(--ok)" strokeDasharray="4 4" />
                <ReferenceLine y={67} stroke="var(--alto)" strokeDasharray="4 4" />
                <Tooltip formatter={(v) => [`${v} / 100`, "Índice"]} />
                <Line type="monotone" dataKey="indice" stroke="var(--petroleo)" strokeWidth={2.5}
                  dot={({ cx, cy, payload }) => <circle key={payload.id} cx={cx} cy={cy} r={5} fill={NIVELES[payload.nivel_id].color} stroke="#fff" strokeWidth={1.5} />} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="tabla-envoltorio">
            <table className="tabla">
              <thead><tr><th>Fecha</th><th>Nombre</th><th>Nivel detectado</th><th>Índice</th><th>Cómo se sentía</th></tr></thead>
              <tbody>
                {filas.map((f) => (
                  <tr key={f.id}>
                    <td>{hora(f.creado_en)}</td>
                    <td>{f.nombre || "—"}</td>
                    <td><span className="insignia" style={{ "--c": NIVELES[f.nivel_id].color }}>{NIVELES[f.nivel_id].nombre}</span></td>
                    <td>{f.indice}</td>
                    <td>{f.etiqueta === null ? "—" : NIVELES[f.etiqueta].nombre}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
