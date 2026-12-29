import { dist, mix, terrain, valid, type City, type Point } from "./maps";
export const modes = [
  "Normal",
  "Infinito",
  "Extremo",
  "Creativo",
  "Diario",
  "Semanal",
  "Tutorial",
];
export const rules = [
  "Usa como máximo dos líneas",
  "Sin intercambiadores",
  "Usa como máximo dos cruces",
  "Cierra un circuito antes de la primera entrega y mantenlo",
  "Usa como máximo tres trenes",
  "Usa el servicio indicado en el mapa",
];
export const shapes = [
  "Círculo",
  "Triángulo",
  "Cuadrado",
  "Estrella",
  "Rombo",
  "Pentágono",
  "Cruz",
  "Óvalo",
  "Gema",
  "Cuña",
];
export const items = [
  "Línea",
  "Locomotora",
  "Vagón",
  "Intercambiador",
  "Cruce",
];
export type Passenger = { type: number; born: number };
export type Station = Point & {
  type: number;
  q: Passenger[];
  alarm: number;
  hub: boolean;
  rate: number;
  birth: number;
};
export type Train = {
  line: number;
  a: number;
  b: number;
  d: number;
  t: number;
  v: number;
  wait: number;
  cars: number;
  p: Passenger[];
  retire: boolean;
  rejoin?: number;
  trail?: Point[];
  path: Point[];
  length: number;
  cross: number;
};
export type Game = {
  city: City;
  mode: string;
  seed: number;
  s: Station[];
  lines: number[][];
  trains: Train[];
  stock: number[];
  score: number;
  time: number;
  week: number;
  next: number;
  spawn: number;
  loss: number;
  offer: number[];
  broken: boolean;
  won: boolean;
  wait: number;
  rides: number;
  key: string;
  stage: number;
  used: number[];
};
export const creative = (g: Game) => g.mode === "Creativo";
export const extreme = (g: Game) => g.mode === "Extremo";
export const loop = (l: number[]) => l.length > 2 && l[0] === l.at(-1);
export const lengthOf = (p: Point[]) =>
  p.slice(1).reduce((s, b, i) => s + dist(p[i], b), 0);
export function at(p: Point[], x: number) {
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1],
      b = p[i],
      n = dist(a, b);
    if (x <= n || i === p.length - 1)
      return {
        ...mix(a, b, x / (n || 1)),
        angle: Math.atan2(b.y - a.y, b.x - a.x),
      };
    x -= n;
  }
  return { ...p[0], angle: 0 };
}
export function track(a: Point, b: Point) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    h = Math.min(Math.abs(dx), Math.abs(dy));
  const c = { x: a.x + Math.sign(dx) * h, y: a.y + Math.sign(dy) * h };
  const r = Math.min(19, h * 0.65, dist(c, b) * 0.45);
  const copy = ({ x, y }: Point) => ({ x, y });
  if (r < 0.01) return [copy(a), copy(b)];
  const u = mix(c, a, r / dist(c, a)),
    v = mix(c, b, r / dist(c, b));
  return [
    copy(a),
    ...Array.from({ length: 7 }, (_, i) =>
      mix(mix(u, c, i / 6), mix(c, v, i / 6), i / 6),
    ),
    copy(b),
  ];
}
export function route(g: Game, a: number, b: number): Point[] {
  return a < b ? track(g.s[a], g.s[b]) : track(g.s[b], g.s[a]).reverse();
}
function crossings(g: Game, p: Point[]) {
  let last = false,
    count = 0;
  for (let x = 0; x < lengthOf(p); x += 4) {
    const k = terrain(g.city, at(p, x)),
      hit = k === "agua" || k === "barrera";
    if (hit && !last) count++;
    last = hit;
  }
  return count;
}
export function cost(g: Game, l: number[]) {
  return l.slice(1).reduce((v, b, i) => v + crossings(g, route(g, l[i], b)), 0);
}
function random(g: Game) {
  g.seed = (Math.imul(g.seed, 1664525) + 1013904223) >>> 0;
  return g.seed / 4294967296;
}
export function station(p: Point, type: number, birth = 0): Station {
  return { x: p.x, y: p.y, type, birth, q: [], hub: false, rate: 1, alarm: 0 };
}
export function grow(g: Game) {
  const n = g.s.length;
  if (n >= g.city.maxStations) return false;
  for (let i = 0; i < 2000; i++) {
    const f = Math.min(1, 0.36 + n * 0.036 + i * 0.002),
      p = {
        x: 500 + (random(g) - 0.5) * 940 * f,
        y: 350 + (random(g) - 0.5) * 625 * f,
      };
    if (
      !valid(g.city, p) ||
      g.s.some(
        (s) =>
          dist(s, p) <
          Math.max(n < 4 ? 138 : 85, Math.min(120, 130 - n)) -
            Math.min(55, i * 0.08),
      )
    )
      continue;
    if (
      n < 3 &&
      n &&
      cost(
        { ...g, s: [...g.s, station(p, n)] },
        Array.from({ length: n + 1 }, (_, j) => j),
      ) > g.stock[4]
    )
      continue;
    if (
      n >= 3 &&
      !g.s.some(
        (s, j) =>
          dist(s, p) < 300 &&
          cost({ ...g, s: [...g.s, station(p, n)] }, [j, n]) === 0,
      ) &&
      g.city.cross === 0
    )
      continue;
    g.s.push(
      station(
        p,
        n < 3
          ? n
          : n % 5 === 0
            ? 3 + ((n / 5 - 1) % 7)
            : Math.floor(random(g) * 3),
        g.time,
      ),
    );
    invalidate(g);
    return true;
  }
  return false;
}
export function start(
  city: City,
  mode = "Normal",
  seed = city.seed,
  key = city.name + " · " + mode,
) {
  const g: Game = {
    city,
    mode,
    seed,
    key,
    s: city.initial.map((s) => station(s, s.type)),
    lines: Array.from({ length: city.limit }, () => []),
    trains: [],
    stock: [
      mode === "Creativo" ? city.limit : 3,
      3,
      mode === "Tutorial" ? 1 : 0,
      0,
      mode === "Semanal" ? 2 : city.cross,
    ],
    score: 0,
    time: 0,
    week: 1,
    next: 2,
    spawn: 21,
    loss: -1,
    offer: [],
    broken: false,
    won: false,
    wait: 0,
    rides: 0,
    stage: 0,
    used: [],
  };
  while (g.s.length < 3)
    if (!grow(g)) throw Error("Amplía la zona de aparición");
  if (mode === "Tutorial") {
    g.s = [
      [280, 310],
      [480, 185],
      [650, 450],
      [330, 570],
    ].map(([x, y], i) => station({ x, y }, i % 3));
    g.stock[4] = 8;
  }
  city.fixed.forEach((l, i) => {
    if (edit(g, i, l, true))
      throw Error("Línea permanente inválida o sin cruces");
  });
  return g;
}
export function check(g: Game) {
  const n = g.lines.filter((l) => l.length).length;
  if (
    [
      n > 2,
      g.s.some((s) => s.hub),
      g.used.reduce((a, b) => a + b, 0) > 2,
      g.score > 0 && !g.lines.some(loop),
      g.trains.length > 3,
      g.city.vehicle !== g.city.required,
    ][g.city.rule]
  )
    g.broken = true;
  if (!g.broken && g.score >= g.city.target) g.won = true;
}
function take(g: Game, i: number, n = 1) {
  if (!creative(g)) g.stock[i] -= n;
}
export function retire(g: Game, t: Train, target?: number) {
  if (extreme(g) || t.retire) return;
  t.retire = true;
  t.rejoin = target;
  invalidate(g);
}
export function edit(g: Game, id: number, l: number[], init = false) {
  const old = g.lines[id];
  if (!old || id >= g.stock[0] || (!init && id < g.city.fixed.length))
    return "Línea bloqueada";
  if (
    extreme(g) &&
    old.length &&
    !init &&
    !l.some((_, i) => old.every((x, j) => l[i + j] === x))
  )
    return "Construcción permanente";
  const ids = loop(l) ? l.slice(1) : l;
  if (
    l.length === 1 ||
    new Set(ids).size !== ids.length ||
    ids.some((i) => !g.s[i] || g.s[i].rate < 0) ||
    (loop(l) && l.length < 4)
  )
    return "Recorrido no válido";
  const trains = g.trains.filter((t) => t.line === id && !t.retire);
  const removed = g.trains
    .filter(
      (t) =>
        t.line === id &&
        !t.cross &&
        old.some(
          (v, i) =>
            i &&
            ((v === t.a && old[i - 1] === t.b) ||
              (v === t.b && old[i - 1] === t.a)),
        ),
    )
    .filter(
      (t) =>
        !l.some(
          (b, i) =>
            i &&
            ((b === t.b && l[i - 1] === t.a) ||
              (b === t.a && l[i - 1] === t.b)),
        ),
    );
  const pending = new Set<string>();
  const delta = cost(g, l) - (g.used[id] || 0);
  let hold = 0;
  for (const t of removed) {
    const k = [t.a, t.b].sort().join();
    if (!pending.has(k)) {
      pending.add(k);
      hold += crossings(g, t.path);
    }
  }
  if (delta + hold > g.stock[4] && !creative(g)) return "Faltan cruces";
  take(g, 4, delta + hold);
  pending.clear();
  for (const t of removed) {
    const k = [t.a, t.b].sort().join();
    t.cross = pending.has(k) ? 0 : crossings(g, t.path);
    pending.add(k);
    if (!t.retire && l.length) t.rejoin = id;
    t.retire = true;
  }
  g.used[id] = cost(g, l);
  g.lines[id] = l;
  invalidate(g);
  if (!old.length && l.length && !trains.length) addTrain(g, id);
  check(g);
  return "";
}
export function addTrain(g: Game, id: number) {
  const l = g.lines[id],
    n = g.trains.filter((t) => t.line === id && !t.retire).length;
  if (!l?.length || (!creative(g) && (g.stock[1] < 1 || n >= 4)))
    return "Sin espacio o locomotoras";
  const i = n % (l.length - 1),
    a = l[i],
    b = l[i + 1],
    path = route(g, a, b);
  g.trains.push({
    line: id,
    a,
    b,
    d: 1,
    t: 0,
    v: 0,
    wait: 0.35,
    cars: 0,
    p: [],
    retire: false,
    path,
    length: lengthOf(path),
    cross: 0,
  });
  take(g, 1);
  invalidate(g);
  check(g);
  return "";
}
export function car(g: Game, t: Train, d = 1) {
  if (
    !t ||
    t.retire ||
    (d < 0 &&
      (extreme(g) ||
        !t.cars ||
        t.p.length > g.city.capacity + (t.cars - 1) * 6)) ||
    (d > 0 && !creative(g) && !g.stock[2])
  )
    return false;
  t.cars += d;
  take(g, 2, d);
  return true;
}
export function hub(g: Game, s: Station) {
  if (!s || s.hub || (!creative(g) && !g.stock[3])) return false;
  s.hub = true;
  take(g, 3);
  check(g);
  return true;
}
const cache = new WeakMap<Game, Map<number, number[][]>>();
export function invalidate(g: Game) {
  cache.delete(g);
}
// Reverse shortest paths on (station, incoming line) with a waiting penalty for transfers.
export function plan(g: Game, type: number) {
  if (!cache.has(g)) cache.set(g, new Map());
  const memo = cache.get(g)!;
  if (memo.has(type)) return memo.get(type)!;
  const m = g.lines.length,
    ds = g.s.map(() => Array(m + 1).fill(Infinity) as number[]),
    queue: number[][] = [];
  const edges = g.s.map(() => [] as number[][]);
  g.lines.forEach((l, j) => {
    const n = g.trains.filter((t) => !t.retire && t.line === j).length;
    if (!n) return;
    const times = l
      .slice(1)
      .map((b, i) => lengthOf(route(g, l[i], b)) / g.city.speed + 1.15);
    const wait = (times.reduce((a, b) => a + b, 0) * (loop(l) ? 0.5 : 1)) / n;
    times.forEach((v, i) => {
      const a = l[i],
        b = l[i + 1];
      edges[b].push([a, j, v, wait]);
      if (!loop(l)) edges[a].push([b, j, v, wait]);
    });
  });
  g.s.forEach((s, i) => {
    if (s.type === type && s.rate >= 0)
      for (let j = 0; j <= m; j++) {
        ds[i][j] = 0;
        queue.push([0, i, j]);
      }
  });
  while (queue.length) {
    queue.sort((a, b) => b[0] - a[0]);
    const [d, b, k] = queue.pop()!;
    if (d !== ds[b][k]) continue;
    for (const [a, j, time, wait] of edges[b])
      if (j === k)
        for (let h = 0; h <= m; h++) {
          const v = d + time + (h === j ? 0 : wait + 1);
          if (v < ds[a][h]) {
            ds[a][h] = v;
            queue.push([v, a, h]);
          }
        }
  }
  memo.set(type, ds);
  return ds;
}
function stop(g: Game, t: Train, initial = false) {
  const i = initial ? t.a : t.b,
    s = g.s[i],
    l = g.lines[t.line];
  const j = l.indexOf(i);
  if (!t.retire && !initial) {
    if (loop(l)) t.d = 1;
    else if (j === 0 || j === l.length - 1) t.d = j === 0 ? 1 : -1;
    else t.d = l[j - 1] === t.a ? 1 : -1;
    t.trail =
      t.b === l[j + t.d] || t.a === l[j + t.d]
        ? undefined
        : t.path.slice().reverse();
    t.a = i;
    t.b = l[j + t.d];
    t.path = route(g, i, t.b);
    t.length = lengthOf(t.path);
    t.t = t.v = 0;
  }
  const forward = (p: Passenger) => {
    if (t.retire) return false;
    const ds = plan(g, p.type);
    return (
      ds[t.b][t.line] + t.length / g.city.speed + 1.15 <=
        ds[i][t.line] + 0.001 && Number.isFinite(ds[t.b][t.line])
    );
  };
  let moved = 0;
  t.p = t.p.filter((p) => {
    if (p.type === s.type) {
      g.score++;
      moved++;
      return false;
    }
    if (forward(p)) return true;
    s.q.push(p);
    p.born = g.time;
    moved++;
    return false;
  });
  if (t.retire) {
    const other = g.trains.find(
      (u) =>
        u !== t &&
        u.retire &&
        u.line === t.line &&
        ((u.a === t.a && u.b === t.b) || (u.b === t.a && u.a === t.b)),
    );
    if (other) other.cross += t.cross;
    else take(g, 4, -t.cross);
    take(g, 1, -1);
    if (
      t.rejoin !== undefined &&
      g.lines[t.rejoin]?.length &&
      !addTrain(g, t.rejoin)
    ) {
      g.trains.at(-1)!.cars = t.cars;
    } else take(g, 2, -t.cars);
    return;
  }
  s.q = s.q.filter((p) => {
    if (t.p.length >= g.city.capacity + t.cars * 6 || !forward(p)) return true;
    t.p.push(p);
    moved++;
    g.rides++;
    g.wait += g.time - p.born;
    return false;
  });
  t.wait = ((initial ? 0 : 0.38) + moved * 0.105) * (s.hub ? 0.45 : 1);
}
export function reward(g: Game, id: number) {
  if (!g.offer.includes(id)) return;
  g.stock[id] += id === 4 ? 2 : 1;
  g.offer = [];
  g.week++;
}
export const dt = 1 / 30;
export function reshape(g: Game, s: Station, type: number) {
  const old = s.type;
  s.type = type;
  if (type === -1) {
    s.rate = -1;
    s.alarm = 0;
    const next = g.s.find((v) => v.rate >= 0)!;
    next.q.push(...s.q);
    s.q = [];
  }
  const live = g.s.filter((v) => v.rate >= 0);
  if (!live.some((v) => v.type === old)) {
    for (const v of live)
      for (const p of v.q)
        if (p.type === old)
          p.type = (live.find((u) => u.type !== v.type) || v).type;
    for (const t of g.trains)
      for (const p of t.p) if (p.type === old) p.type = live[0].type;
  }
  invalidate(g);
}
export function step(g: Game) {
  if (g.loss >= 0 || g.offer.length) return;
  g.time += dt;
  const inf = g.mode === "Infinito",
    tutorial = g.mode === "Tutorial";
  if (!creative(g) && !tutorial) {
    if (inf ? g.score >= g.week * 100 : g.time >= g.week * 84) {
      g.stock[1] += g.city.reward;
      const opts = [2, 3];
      if (g.stock[0] < g.lines.length) opts.push(0);
      if (g.city.water.some((w) => ["agua", "barrera"].includes(w.kind)))
        opts.push(4);
      const preferred = opts.indexOf(g.city.bonus);
      if (preferred >= 0) {
        g.offer = [
          opts.splice(preferred, 1)[0],
          opts[Math.floor(random(g) * opts.length)],
        ];
        return;
      }
      g.offer = [
        opts.splice(Math.floor(random(g) * opts.length), 1)[0],
        opts[Math.floor(random(g) * opts.length)],
      ];
      return;
    }
    if ((inf ? g.score : g.time) >= g.spawn) {
      grow(g);
      g.spawn += inf ? 30 : Math.max(10, 22 - g.week);
      if (g.s.length % 12 === 0) {
        const s = g.s.find(
          (s, i) =>
            i > 2 &&
            s.type < 3 &&
            g.s.filter((a) => a.type === s.type).length > 1,
        );
        if (s) {
          s.type = 3 + Math.floor(random(g) * 7);
          invalidate(g);
        }
      }
    }
  }
  if (g.time >= g.next) {
    const live = g.s.filter((s) => s.rate >= 0),
      sum = live.reduce((v, s) => v + s.rate, 0);
    let x = random(g) * sum;
    const s = live.find((s) => (x -= s.rate) < 0);
    if (s) {
      const dest = live.filter((a) => a.type !== s.type);
      if (dest.length)
        s.q.push({
          type: dest[Math.floor(random(g) * dest.length)].type,
          born: g.time,
        });
    }
    g.next += Math.max(
      0.06,
      ((1.6 + random(g) * 1.5) * 3) /
        Math.max(1, sum) ** 0.88 /
        g.city.demand /
        (1 + 0.08 * (g.week - 1)),
    );
  }
  for (let k = 0; k < g.trains.length; k++) {
    const t = g.trains[k];
    if (t.wait > 0) {
      t.wait -= dt;
      if (t.wait <= 0 && !t.retire && !t.t && g.s[t.a].q.length && t.v === 0) {
        stop(g, t, true);
        t.v = 0.01;
      }
      continue;
    }
    if (
      !t.retire &&
      g.trains.some(
        (u, j) =>
          u !== t &&
          u.line === t.line &&
          u.a === t.a &&
          u.b === t.b &&
          (u.t > t.t || (u.t === t.t && j < k)) &&
          u.t - t.t < 35 + u.cars * 26,
      )
    )
      continue;
    const a = g.city.speed * 2;
    t.v = Math.min(
      g.city.speed,
      t.v + a * dt,
      Math.sqrt(Math.max(0, 2 * a * (t.length - t.t))),
    );
    t.t += t.v * dt;
    if (t.t >= t.length - 0.001) {
      stop(g, t);
      if (t.retire) g.trains.splice(k--, 1);
    }
  }
  g.s.forEach((s, i) => {
    s.alarm = Math.max(
      0,
      Math.min(
        g.city.grace,
        s.alarm +
          (s.q.length > (s.hub ? g.city.hub : g.city.ordinary) ? dt : -dt),
      ),
    );
    if (s.alarm >= g.city.grace && !inf && !creative(g) && !tutorial)
      g.loss = i;
  });
  check(g);
}
