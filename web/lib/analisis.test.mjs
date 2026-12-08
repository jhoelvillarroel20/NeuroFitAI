import test from "node:test";
import assert from "node:assert/strict";
import { analizarOcular, calcularBase, mapaDeCalor, medirCuadro } from "./ocular.mjs";
import { caracteristicasReaccion, caracteristicasTrazo } from "./tactil.mjs";

// 30 s a 30 fps con 10 parpadeos de ~150 ms
function simularOcular() {
  const m = [];
  for (let i = 0; i < 900; i++) {
    const t = i * (1000 / 30);
    const parp = [...Array(10).keys()].some((k) => t >= 1500 + k * 2800 && t < 1500 + k * 2800 + 150);
    const obj = Math.floor(t / 1900);
    m.push({ t, ok: true, ear: parp ? 0.05 : 0.3, gx: 0.5 + 0.003 * Math.sin(i), gy: 0.01, obj, tObj: t - obj * 1900 });
  }
  return m;
}

test("calibración devuelve el EAR abierto", () => {
  assert.equal(calcularBase([{ ok: true, ear: 0.3 }, { ok: true, ear: 0.31 }, { ok: false, ear: 0 }]).validos, 2);
});

test("parpadeos y PERCLOS de una señal sintética", () => {
  const { caracteristicas: c, calidad } = analizarOcular(simularOcular(), 0.3);
  assert.equal(calidad.parpadeos, 10);
  assert.ok(Math.abs(c.tasa_parpadeo - 20) < 2, `tasa ${c.tasa_parpadeo}`);
  assert.ok(c.dur_parpadeo_ms >= 130 && c.dur_parpadeo_ms <= 200, `dur ${c.dur_parpadeo_ms}`);
  assert.ok(c.perclos > 0.03 && c.perclos < 0.08, `perclos ${c.perclos}`);
});

test("sin rostro la fracción válida es 0", () => {
  const m = simularOcular().map((x) => ({ ...x, ok: false }));
  assert.equal(analizarOcular(m, 0.3).calidad.fraccionValida, 0);
});

test("medirCuadro con un ojo sintético", () => {
  const lm = Array.from({ length: 478 }, () => ({ x: 0.5, y: 0.5 }));
  const poner = (idx, iris) => {
    // esquinas en x=0.4 y 0.5; párpados abiertos 0.04 de alto
    [[idx[0], 0.4, 0.5], [idx[3], 0.5, 0.5], [idx[1], 0.42, 0.48], [idx[2], 0.48, 0.48], [idx[4], 0.48, 0.52], [idx[5], 0.42, 0.52]]
      .forEach(([i, x, y]) => (lm[i] = { x, y }));
    lm[iris] = { x: 0.45, y: 0.5 };
  };
  poner([33, 160, 158, 133, 153, 144], 468);
  poner([362, 385, 387, 263, 373, 380], 473);
  const r = medirCuadro(lm, 1);
  assert.ok(Math.abs(r.ear - 0.4) < 1e-9);
  assert.ok(Math.abs(r.gx - 0.5) < 1e-9);
});

test("mapa de calor lleva el iris hacia la posición del punto guía", () => {
  const objetivos = [{ x: 0.1, y: 0.5 }, { x: 0.9, y: 0.5 }];
  const m = [];
  for (let i = 0; i < 60; i++) {
    const obj = i < 30 ? 0 : 1;
    m.push({ t: i * 33, ok: true, ear: 0.3, gx: obj ? 0.4 : 0.6, gy: 0, obj, tObj: 700 + i });
  }
  const pts = mapaDeCalor(m, objetivos, 0.3);
  assert.ok(Math.abs(pts[0][0] - 0.1) < 0.01 && Math.abs(pts.at(-1)[0] - 0.9) < 0.01);
});

test("reacción: promedio y tasa de errores", () => {
  const r = caracteristicasReaccion({ rts: [250, 300, 350], anticipaciones: 1, omisiones: 1, estimulos: 4 });
  assert.equal(r.tr_medio_ms, 300);
  assert.equal(r.tasa_errores, 2 / 5);
});

test("trazo: círculo perfecto = poca desviación y poco jerk", () => {
  const pts = [];
  for (let i = 0; i < 300; i++) {
    const t = i * 16, ang = (t / 2000) * 2 * Math.PI;
    pts.push({ t, x: 200 + 100 * Math.cos(ang), y: 200 + 100 * Math.sin(ang), s: 0 });
  }
  const r = caracteristicasTrazo(pts, 200, 200, 100);
  assert.ok(r.valido && r.desv_trazo < 0.001 && r.jerk_medio < 5, JSON.stringify(r));
});

test("trazo: temblor aumenta el jerk", () => {
  const hacer = (ruido) => {
    const pts = [];
    for (let i = 0; i < 300; i++) {
      const t = i * 16, ang = (t / 2000) * 2 * Math.PI;
      pts.push({ t, x: 200 + (100 + ruido * Math.sin(i * 2.7)) * Math.cos(ang), y: 200 + (100 + ruido * Math.cos(i * 3.1)) * Math.sin(ang), s: 0 });
    }
    return caracteristicasTrazo(pts, 200, 200, 100);
  };
  assert.ok(hacer(6).jerk_medio > hacer(0).jerk_medio * 5);
  assert.ok(hacer(6).desv_trazo > hacer(0).desv_trazo);
});
