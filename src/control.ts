import { Board } from "./render";
import {
  addTrain,
  at,
  car,
  creative,
  edit,
  hub,
  invalidate,
  lengthOf,
  loop,
  retire,
  route,
  station,
  type Game,
} from "./engine";
import { dist, mix, valid, type Point } from "./maps";
import { tone } from "./store";
export function hit(g: Game, b: Board, p: Point) {
  const r = Math.max(18, 23 / b.k);
  let station = -1,
    train = -1,
    id = -1,
    index = -1,
    min = r;
  g.s.forEach((s, i) => {
    if (s.rate >= 0 && dist(s, p) < min) {
      station = i;
      min = dist(s, p);
    }
  });
  min = r;
  g.trains.forEach((t, i) => {
    const d = dist(at(t.path, t.t), p);
    if (d < min && !t.retire) {
      min = d;
      train = i;
    }
  });
  min = r;
  g.lines.forEach((l, k) =>
    l.slice(1).forEach((a, i) => {
      const path = route(g, l[i], a);
      path.slice(1).forEach((q, j) => {
        const o = path[j],
          u =
            ((p.x - o.x) * (q.x - o.x) + (p.y - o.y) * (q.y - o.y)) /
            (dist(o, q) ** 2 || 1),
          d = dist(mix(o, q, Math.min(1, Math.max(0, u))), p);
        if (d < min) {
          min = d;
          index = i + 1;
          id = k;
        }
      });
    }),
  );
  return { station, train, id, index };
}
export class Input {
  chooseTool(tool: number) {
    this.tool = tool;
  }
  chooseShape(type: number) {
    this.type = type;
  }
  demand(rate: number) {
    this.g.s[this.board.focus].rate = rate;
  }
  acknowledge() {
    this.g.stage = 1;
  }
  continueEndless() {
    const g = this.g;
    this.board.center();
    this.board.focus = -1;
    g.mode = "Infinito";
    g.key = g.city.name + " · Infinito";
    g.loss = -1;
    g.spawn = g.score + 30;
    g.week = 1 + Math.floor(g.score / 100);
  }
  board = new Board();
  tool = 0;
  train = -1;
  type = 0;
  touches = new Map<number, Point>();
  origin?: Point;
  start?: ReturnType<typeof hit>;
  drag = false;
  pinch = false;
  slot = -1;
  g: Game;
  refresh: (msg?: string) => void;
  constructor(g: Game, refresh: (msg?: string) => void) {
    this.g = g;
    this.refresh = refresh;
  }
  select(i: number) {
    this.board.selected = i;
    this.board.focus = this.train = -1;
    this.tool = 0;
    this.refresh();
  }
  zoom(f: number, p: Point) {
    const b = this.board,
      a = b.point(p.x, p.y);
    b.manual = true;
    b.zoom = Math.min(5, Math.max(0.24, b.zoom * f));
    b.x = a.x + ((b.x - a.x) * b.k) / b.zoom;
    b.y = a.y + ((b.y - a.y) * b.k) / b.zoom;
  }
  down(e: PointerEvent) {
    const b = this.board,
      p = { x: e.clientX, y: e.clientY },
      el = e.target as Element;
    const tool = el.closest("[data-tool]")?.getAttribute("data-tool");
    if (el.tagName !== "CANVAS" && !tool) return;
    if (tool && this.tool === Number(tool)) {
      this.tool = 0;
      this.refresh();
      return;
    }
    if (tool) this.tool = Number(tool);
    this.touches.set(e.pointerId, p);
    if (this.touches.size > 1) {
      this.pinch = true;
      b.ghost = undefined;
      return;
    }
    this.origin = b.point(p.x, p.y);
    this.start = hit(this.g, b, this.origin);
    this.drag = false;
    this.slot = tool ? this.tool : -1;
  }
  move(e: PointerEvent) {
    const b = this.board,
      prev = this.touches.get(e.pointerId),
      p = { x: e.clientX, y: e.clientY };
    if (!prev) return;
    this.touches.set(e.pointerId, p);
    if (this.pinch) {
      const q = [...this.touches.values()].find((v) => v !== p);
      if (q) {
        this.zoom(dist(p, q) / Math.max(1, dist(prev, q)), q);
        b.x -= (p.x - prev.x) / b.k / 2;
        b.y -= (p.y - prev.y) / b.k / 2;
      }
      return;
    }
    const a = this.start!,
      to = b.point(p.x, p.y);
    if (dist(to, this.origin!) * b.k > 5) this.drag = true;
    if (!this.drag) return;
    if (this.tool) {
      b.focus = hit(this.g, b, to).station;
      return;
    }
    if (a.station >= 0 || a.id >= 0) {
      const snap = hit(this.g, b, to).station;
      b.ghost = [this.g.s[a.station] || this.origin!, this.g.s[snap] || to];
    } else {
      b.manual = true;
      b.x -= (p.x - prev.x) / b.k;
      b.y -= (p.y - prev.y) / b.k;
    }
  }
  up(e: PointerEvent) {
    if (!this.touches.delete(e.pointerId)) return;
    const b = this.board,
      g = this.g,
      a = this.start!;
    b.ghost = undefined;
    if (this.pinch || e.type === "pointercancel") {
      if (!this.touches.size) this.pinch = false;
      return;
    }
    const p = b.point(e.clientX, e.clientY),
      end = hit(g, b, p),
      i = end.station,
      id = b.selected,
      l = g.lines[id];
    let msg = "";
    if (this.slot > 0 && !this.drag) {
      this.refresh();
      return;
    }
    if (this.tool) {
      if (this.tool === 1)
        msg =
          end.id >= 0
            ? addTrain(g, end.id)
            : "Suelta la locomotora sobre una vía";
      if (this.tool === 2 && !car(g, g.trains[end.train]))
        msg = "Elige un tren con plazas para vagones";
      if (this.tool === 3 && !hub(g, g.s[i]))
        msg = "Elige una estación sin mejorar";
      if (this.tool === 4 && creative(g)) {
        if (
          !valid(g.city, p) ||
          g.s.some((s, j) => s.rate >= 0 && j !== a.station && dist(s, p) < 28)
        )
          msg = "Posición no válida";
        else if (a.station >= 0 && this.drag) {
          Object.assign(g.s[a.station], p);
          for (const t of g.trains) {
            const f = t.t / t.length;
            t.path = route(g, t.a, t.b);
            t.length = lengthOf(t.path);
            t.t = t.length * f;
          }
        } else if (i < 0) g.s.push(station(p, this.type, g.time));
        invalidate(g);
      }
      this.tool = 0;
      b.focus = -1;
    } else if (!this.drag) {
      b.focus = i;
      this.train = i < 0 ? end.train : -1;
      if (i < 0 && end.id >= 0) b.selected = end.id;
    } else if (i >= 0) {
      if (a.station >= 0 && i !== a.station) {
        if (!l.length) msg = edit(g, id, [a.station, i]);
        else if (!loop(l) && l.at(-1) === a.station)
          msg = edit(g, id, [...l, i]);
        else if (!loop(l) && l[0] === a.station) msg = edit(g, id, [i, ...l]);
        else msg = "Selecciona otra línea o arrastra desde un extremo";
      } else if (a.station < 0 && a.id >= 0) {
        b.selected = a.id;
        const next = [...g.lines[a.id]];
        next.splice(a.index, 0, i);
        msg = edit(g, a.id, next);
      }
      b.focus = this.train = -1;
    }
    if (!msg) tone(385);
    this.refresh(msg);
  }
  remove() {
    const b = this.board,
      g = this.g,
      l = g.lines[b.selected];
    if (this.train >= 0 && g.trains[this.train])
      retire(g, g.trains[this.train]);
    else {
      let next = l.filter((i) => i !== b.focus);
      if (loop(l) && b.focus === l[0] && next.length >= 3) next.push(next[0]);
      if (loop(next) && next.length === 3) next.pop();
      const msg = edit(
        g,
        b.selected,
        b.focus < 0 || next.length < 2 ? [] : next,
      );
      if (msg) {
        this.refresh(msg);
        return;
      }
    }
    this.select(b.selected);
  }
}
