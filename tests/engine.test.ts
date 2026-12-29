import "fake-indexeddb/auto";
import { it, expect } from "vitest";
import { cities, valid, schema } from "../src/maps";
import {
  addTrain,
  car,
  cost,
  edit,
  grow,
  hub,
  loop,
  plan,
  retire,
  reward,
  start,
  station,
  step,
} from "../src/engine";
import { db } from "../src/store";
const city = {
  ...cities[0],
  water: [],
  initial: [0, 1, 2, 2].map((type, i) => ({ type, x: 120 + i * 140, y: 300 })),
};
function game(mode = "Normal") {
  const g = start(city, mode);
  g.next = g.spawn = Infinity;
  return g;
}
const tick = (g: ReturnType<typeof start>, n: number) => {
  for (let i = 0; i < n * 30; i++) step(g);
};
it("38 mapas, determinismo y suelo válido", () => {
  expect(new Set(cities.map((c) => JSON.stringify(c.water))).size).toBe(38);
  for (const c of cities) {
    schema.parse(c);
    const g = start(c),
      h = start(c);
    for (let i = 0; i < 24; i++) {
      grow(g);
      grow(h);
    }
    expect(g.s).toEqual(h.s);
    expect(g.s.length).toBe(27);
    expect(g.s.every((s) => valid(c, s))).toBe(true);
  }
});
it("transbordo y destino más cercano", () => {
  const g = game();
  edit(g, 0, [0, 1]);
  edit(g, 1, [1, 2, 3]);
  expect(Number.isFinite(plan(g, 2)[0][3])).toBe(true);
  g.s[0].q.push({ born: 0, type: 2 });
  tick(g, 20);
  expect(g.score).toBe(1);
  expect(g.rides).toBe(2);
});
it("circuito, duplicados y vuelta", () => {
  const g = game();
  expect(edit(g, 0, [0, 1, 0])).toBeTruthy();
  edit(g, 0, [0, 1, 2, 0]);
  expect(loop(g.lines[0])).toBe(true);
  g.s[2].q.push({ born: 0, type: 0 });
  tick(g, 12);
  expect(g.score).toBe(1);
});
it("capacidad y retirada conservan pasajeros", () => {
  const g = game();
  edit(g, 0, [0, 1]);
  g.stock[2] = 1;
  const t = g.trains[0];
  expect(car(g, t)).toBe(true);
  g.s[1].q = Array.from({ length: 13 }, () => ({ born: 0, type: 0 }));
  tick(g, 3);
  expect(t.p.length).toBe(12);
  edit(g, 0, []);
  expect(g.stock[1]).toBe(2);
  tick(g, 6);
  expect(g.stock[1]).toBe(3);
  expect(g.score + g.s[1].q.length).toBe(13);
});
it("saturación y recuperación", () => {
  const g = game();
  g.s[0].q = Array(7).fill({ type: 1, born: 0 });
  tick(g, 10);
  expect(g.s[0].alarm).toBeCloseTo(10);
  g.stock[3] = 1;
  hub(g, g.s[0]);
  tick(g, 11);
  expect(g.s[0].alarm).toBe(0);
  g.s[0].q = Array(19).fill({ type: 1, born: 0 });
  tick(g, 46);
  expect(g.loss).toBe(0);
});
it("extremo y reto", () => {
  const g = game("Extremo");
  edit(g, 0, [0, 1]);
  expect(edit(g, 0, [])).toBeTruthy();
  retire(g, g.trains[0]);
  expect(g.trains[0].retire).toBe(false);
  edit(g, 1, [1, 2]);
  edit(g, 2, [2, 3]);
  expect(g.broken).toBe(true);
});
it("cruces y semana", () => {
  const g = game();
  tick(g, 85);
  expect(g.offer).toHaveLength(2);
  expect(g.offer).not.toContain(4);
  reward(g, g.offer[0]);
  expect(g.week).toBe(2);
  const h = start(cities[0], "Tutorial");
  expect(cost(h, [1, 2])).toBeGreaterThan(0);
  h.stock[4] = 0;
  expect(edit(h, 0, [1, 2])).toBeTruthy();
});
it("guardado y mapa versionado", async () => {
  const g = game();
  edit(g, 0, [1, 2]);
  addTrain(g, 0);
  await db.slots.put({ id: 1, date: 0, g });
  expect((await db.slots.get(1))?.g).toEqual(g);
  expect(schema.safeParse({ ...city, version: 2 }).success).toBe(false);
});
it("120 estaciones, 3000 pasajeros", () => {
  const g = game("Creativo");
  g.s = Array.from({ length: 120 }, (_, i) =>
    station({ x: 50 + (i % 12) * 77, y: 50 + Math.floor(i / 12) * 59 }, i % 10),
  );
  g.s.forEach(
    (s) =>
      (s.q = Array.from({ length: 25 }, () => ({
        type: (s.type + 3) % 10,
        born: 0,
      }))),
  );
  for (let i = 0; i < 6; i++)
    edit(
      g,
      i,
      Array.from({ length: i === 5 ? 20 : 21 }, (_, j) => i * 20 + j),
    );
  const t = performance.now();
  tick(g, 30);
  console.log("900 pasos ms", performance.now() - t);
  expect(
    g.score +
      g.s.reduce((n, s) => n + s.q.length, 0) +
      g.trains.reduce((n, t) => n + t.p.length, 0),
  ).toBe(3000);
});
it("una línea interrumpida conserva el tren y la carga", () => {
  const g = game();
  g.s[0].q.push({ born: 0, type: 2 });
  edit(g, 0, [0, 2]);
  tick(g, 1);
  expect(g.trains[0].p.length).toBe(1);
  edit(g, 0, [0, 1, 2]);
  tick(g, 5);
  expect(g.score).toBe(1);
  expect(g.trains.length).toBe(1);
  expect(g.trains[0].retire).toBe(false);
});
it("infinito ignora el reloj y premia por entregas", () => {
  const g = game("Infinito");
  g.s[0].q = Array(8).fill({ type: 1, born: 0 });
  tick(g, 110);
  expect(g.loss).toBe(-1);
  expect(g.offer).toHaveLength(0);
  g.score = 100;
  step(g);
  expect(g.offer.length).toBe(2);
});
it("un cruce visual no permite cambiar de línea", () => {
  const g = game();
  g.s[3].type = 3;
  Object.assign(g.s[0], { x: 100, y: 100 });
  Object.assign(g.s[1], { x: 300, y: 300 });
  Object.assign(g.s[2], { x: 100, y: 300 });
  Object.assign(g.s[3], { x: 300, y: 100 });
  edit(g, 0, [0, 1]);
  edit(g, 1, [2, 3]);
  expect(plan(g, 3)[0][0]).toBe(Infinity);
  g.s[0].q.push({ born: 0, type: 3 });
  tick(g, 10);
  expect(g.rides).toBe(0);
});
it("un mapa de taller conserva la línea fija y la mejora prioritaria", () => {
  const c = schema.parse(
    JSON.parse(JSON.stringify({ ...city, fixed: [[0, 1]], bonus: 3 })),
  );
  const g = start(c);
  expect(edit(g, 0, [])).toBeTruthy();
  g.next = g.spawn = Infinity;
  tick(g, 85);
  expect(g.offer).toContain(3);
});
