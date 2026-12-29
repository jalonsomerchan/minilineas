import { Application, Graphics, Container } from "pixi.js";
import { at, route, track, type Game } from "./engine";
import { type Point, dist } from "./maps";
import { useSettings } from "./store";
export const scheme = (g: Game) =>
  useSettings.getState().theme === "Daltonismo"
    ? [
        "#0072b2",
        "#e69f00",
        "#009e73",
        "#cc79a7",
        "#56b4e9",
        "#d55e00",
        "#987601",
        "#8c8c8c",
        "#7155aa",
      ]
    : g.city.palette;
function symbol(
  h: Graphics,
  p: Point,
  k: number,
  r: number,
  fill: string,
  stroke = "",
) {
  const { x, y } = p;
  if (k === 0) h.circle(x, y, r);
  else if (k === 2) h.roundRect(x - r, y - r, r * 2, r * 2, r * 0.13);
  else if (k === 7) h.ellipse(x, y, r * 1.35, r * 0.82);
  else {
    const n = [0, 3, 0, 10, 4, 5, 0, 0, 6, 3][k];
    const points =
      k === 6
        ? [
            -1, -0.38, -0.38, -0.38, -0.38, -1, 0.38, -1, 0.38, -0.38, 1, -0.38,
            1, 0.38, 0.38, 0.38, 0.38, 1, -0.38, 1, -0.38, 0.38, -1, 0.38,
          ]
        : k === 9
          ? [-1, -1, 1, 0, -1, 1]
          : Array.from({ length: n }, (_, i) => {
              const a = (i * 2 * Math.PI) / n,
                t = k === 3 && i % 2 ? 0.6 : 1.26;
              return [Math.sin(a) * t, -Math.cos(a) * t];
            }).flat();
    h.poly(points.map((v, i) => v * r + (i % 2 ? y : x)));
  }
  h.fill(fill);
  if (stroke) h.stroke({ width: r * 0.3, color: stroke, join: "round" });
}
export function line(
  h: Graphics,
  p: Point[],
  color: string,
  width: number,
  alpha = 1,
  offset = 0,
) {
  const a = p[0],
    b = p.at(-1)!,
    d = dist(a, b) || 1,
    dx = ((a.y - b.y) * offset) / d,
    dy = ((b.x - a.x) * offset) / d;
  h.moveTo(a.x + dx, a.y + dy);
  for (const q of p.slice(1)) h.lineTo(q.x + dx, q.y + dy);
  h.stroke({ width, color, alpha, join: "round", cap: "round" });
}
export class Board {
  invalidateLand() {
    this.dirty = true;
  }
  center() {
    this.manual = false;
    this.x = 500;
    this.y = 350;
  }
  app = new Application();
  world = new Container();
  land = new Graphics();
  rails = new Graphics();
  cars = new Graphics();
  stops = new Graphics();
  passengers = new Graphics();
  x = 500;
  y = 350;
  zoom = 1;
  k = 1;
  manual = false;
  ghost?: [Point, Point];
  selected = 0;
  focus = -1;
  dirty = true;
  queueStamp = "";
  async init(el: HTMLElement) {
    await this.app.init({
      resizeTo: el,
      preference: "webgl",
      antialias: true,
      resolution: Math.min(devicePixelRatio, 2),
      autoDensity: true,
      backgroundAlpha: 1,
      preserveDrawingBuffer: true,
      autoStart: false,
    });
    el.append(this.app.canvas);
    this.app.stage.addChild(this.world);
    this.world.addChild(
      this.land,
      this.rails,
      this.cars,
      this.stops,
      this.passengers,
    );
  }
  point(x: number, y: number) {
    return {
      x: (x - this.app.screen.width / 2) / this.k + this.x,
      y: (y - this.app.screen.height / 2) / this.k + this.y,
    };
  }
  draw(g: Game, extra = 0) {
    const { width: w, height: h } = this.app.screen,
      s = useSettings.getState(),
      night = s.theme === "Noche",
      ink = night ? "#f7f8ff" : s.contrast ? "#000000" : "#192637",
      paper = night ? "#162131" : "#faf9f5",
      palette = scheme(g);
    const live = g.s.filter((a) => a.rate >= 0);
    if (s.auto && !this.manual && live.length) {
      const xs = live.map((a) => a.x),
        ys = live.map((a) => a.y),
        left = Math.min(...xs),
        top = Math.min(...ys),
        right = Math.max(...xs),
        bottom = Math.max(...ys);
      const speed = s.motion && this.k !== 1 ? 0.055 : 1;
      this.x += ((left + right) / 2 - this.x) * speed;
      this.y += ((top + bottom) / 2 - this.y) * speed;
      const target = Math.min(
        1.95,
        w / (right - left + 165),
        Math.max(100, h - 200) / (bottom - top + 120),
      );
      this.zoom += (target - this.zoom) * speed;
    } else if (!this.manual) this.zoom = Math.min(w / 1040, (h - 145) / 740);
    this.k = Math.max(0.15, this.zoom);
    this.world.scale.set(this.k);
    this.world.position.set(w / 2 - this.k * this.x, h / 2 - this.k * this.y);
    this.app.renderer.background.color = paper;
    const r = Math.max(11, 7 / this.k),
      th = Math.max(8, 4 / this.k);
    if (this.dirty) {
      this.land.clear();
      for (const a of g.city.water) {
        if (a.kind === "zona") continue;
        const color =
          a.kind === "tierra"
            ? paper
            : a.kind === "barrera"
              ? "#929ca1"
              : night
                ? "#254563"
                : s.contrast
                  ? "#75c6ed"
                  : "#bae3f3";
        if (a.width) line(this.land, a.points, color, a.width);
        else this.land.poly(a.points.flatMap((p) => [p.x, p.y])).fill(color);
      }
      this.dirty = false;
    }
    const rails = this.rails.clear(),
      cars = this.cars.clear(),
      stops = this.stops.clear(),
      pass = this.passengers;
    const stamp =
      ink +
      r.toFixed(2) +
      g.s
        .map((a) =>
          a.q.length
            ? [
                a.x,
                a.y,
                a.q
                  .slice(0, 30)
                  .map((p) => p.type)
                  .join(""),
              ].join(":")
            : "",
        )
        .join("|");
    const queuesChanged = stamp !== this.queueStamp;
    if (queuesChanged) {
      pass.clear();
      this.queueStamp = stamp;
    }
    const offsets = new Map<string, number>();
    g.lines.forEach((l, id) =>
      l.slice(1).forEach((b, j) => {
        const a = l[j],
          same = g.lines.flatMap((v, k) =>
            v.some(
              (u, i) =>
                i &&
                ((u === a && v[i - 1] === b) || (u === b && v[i - 1] === a)),
            )
              ? [k]
              : [],
          );
        const off =
          (same.indexOf(id) - (same.length - 1) / 2) *
          (th + 2) *
          (a < b ? 1 : -1);
        offsets.set([id, a, b].join(), off);
        offsets.set([id, b, a].join(), -off);
        const path = route(g, a, b);
        if (this.selected === id)
          line(rails, path, palette[id], th + 7, 0.16, off);
        line(rails, path, palette[id], th, 1, off);
      }),
    );
    if (this.ghost)
      line(rails, track(...this.ghost), palette[this.selected], th, 0.65);
    for (const t of g.trains) {
      const color = palette[t.line],
        off = offsets.get([t.line, t.a, t.b].join()) || 0;
      if (t.retire) line(rails, t.path, color, th, 0.27);
      for (let j = t.cars; j >= 0; j--) {
        const distance = Math.min(t.length, t.t + t.v * extra) - j * 29;
        const p =
          distance < 0 && t.trail
            ? at(t.trail, -distance)
            : at(t.path, distance);
        if (distance < 0 && t.trail) p.angle += Math.PI;
        const c = Math.cos(p.angle),
          d = Math.sin(p.angle);
        const pos = (u: number, v: number) => ({
          x: p.x + c * u - d * (v + off),
          y: p.y + d * u + c * (v + off),
        });
        cars
          .poly(
            [pos(-13, -7), pos(13, -7), pos(13, 7), pos(-13, 7)].flatMap(
              (q) => [q.x, q.y],
            ),
          )
          .fill(color)
          .stroke({ color: paper, width: 1.6, join: "round" });
        const n = j ? 6 : g.city.capacity;
        for (
          let i = 0;
          i < Math.min(n, t.p.length - (j ? g.city.capacity + (j - 1) * 6 : 0));
          i++
        ) {
          const q = pos(
            -9 +
              (18 * (i % Math.ceil(n / 2))) / Math.max(1, Math.ceil(n / 2) - 1),
            i < n / 2 ? -3 : 3,
          );
          cars.circle(q.x, q.y, 1.9).fill("#ffffff");
        }
      }
    }
    g.s.forEach((a, i) => {
      if (a.rate < 0) return;
      const size =
        r *
        (s.motion
          ? 0.2 + 0.8 * Math.min(1, (g.time - a.birth) * 4 + 0.001)
          : 1);
      if (this.focus === i || a.hub)
        stops
          .circle(a.x, a.y, r * 1.65)
          .fill(paper)
          .stroke({
            width: 3,
            color: this.focus === i ? palette[this.selected] : ink,
          });
      symbol(stops, a, a.type, a.birth ? size : r, paper, ink);
      if (a.alarm)
        stops
          .arc(
            a.x,
            a.y,
            r * 2,
            -Math.PI / 2,
            (Math.PI * 2 * a.alarm) / g.city.grace - Math.PI / 2,
          )
          .stroke({ color: "#ff4747", width: 5, cap: "round" });
      if (queuesChanged)
        a.q.slice(0, 30).forEach((v, j) =>
          symbol(
            pass,
            {
              x: a.x + r * (2.45 + (j % 6) * 0.94),
              y: a.y + r * (Math.floor(j / 6) - 0.6),
            },
            v.type,
            r * 0.33,
            ink,
          ),
        );
    });
    this.app.render();
  }
}
