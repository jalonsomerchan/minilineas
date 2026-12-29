import { useCallback, useEffect, useRef, useState } from "react";
import {
  Pause,
  Play,
  FastForward,
  Menu,
  Camera,
  Plus,
  Minus,
  TrainFront,
  TramFront,
  Waypoints,
  Bridge,
  Mountain,
  Trash2,
  Focus,
  Users,
  Download,
  Film,
  Undo2,
  CirclePlus,
  ChevronsUp,
  X,
} from "lucide-react";
import { GIFEncoder, quantize, applyPalette } from "gifenc";
import {
  reshape,
  retire,
  car,
  creative,
  dt,
  extreme,
  rules,
  items,
  reward,
  shapes,
  step,
  type Game,
} from "./engine";
import { Input } from "./control";
import { scheme } from "./render";
import { db, download, persist, stats, tone, useSettings } from "./store";
import { Settings } from "./Settings";
const tips = [
  "Arrastra del círculo superior al triángulo.",
  "Extiende desde el triángulo hasta el cuadrado cruzando el río.",
  "Cada figura busca una estación de su forma. Espera la primera entrega.",
  "Selecciona el segundo color y une el círculo inferior al triángulo para crear un transbordo.",
  "Arrastra una locomotora a una vía.",
  "Arrastra un vagón sobre un tren.",
  "El anillo rojo indica saturación. Arrastra el intercambiador a la estación saturada.",
  "¡Red en marcha! Ya puedes jugar en Normal.",
];
function teach(g: Game) {
  const l = g.lines[0];
  if (
    [
      l.includes(0) && l.includes(1),
      l.includes(2),
      g.score > 0,
      g.lines[1].includes(3) && g.lines[1].includes(1),
      g.trains.length >= 3,
      g.trains.some((t) => t.cars),
      g.s[3].hub,
    ][g.stage]
  ) {
    g.stage++;
    tone(840);
    if (g.stage === 6) {
      g.stock[3]++;
      g.s[3].alarm = 20;
      for (let i = 0; i < 10; i++) g.s[3].q.push({ born: g.time, type: 2 });
    }
  }
}
export function PlayGame({
  g,
  exit,
  retry,
  slot,
}: {
  g: Game;
  exit: () => void;
  retry: () => void;
  slot: number;
}) {
  const ref = useRef<HTMLDivElement>(null),
    [, render] = useState(0),
    [msg, set] = useState("");
  const refresh = useCallback((m?: string) => {
    render((n) => n + 1);
    if (m) set(m);
  }, []);
  useEffect(() => {
    if (!msg) return;
    const timer = window.setTimeout(() => set(""), 2700);
    return () => clearTimeout(timer);
  }, [msg]);
  const [input] = useState(() => new Input(g, refresh)),
    b = input.board,
    settings = useSettings();
  const [menu, open] = useState(""),
    [speed, change] = useState(1),
    [busy, record] = useState(false);
  const run = useRef({ menu, speed, slot });
  useEffect(() => {
    run.current = { menu, speed, slot };
  }, [menu, speed, slot]);
  const save = useCallback(
    (id = run.current.slot) => {
      if (g.mode === "Diario" && !g.key.endsWith("Práctica"))
        localStorage.setItem("last " + g.key, String(g.time));
      return db.slots.put({ id, g: structuredClone(g), date: Date.now() });
    },
    [g],
  );
  const test = g.key.endsWith(" · Taller"),
    tut = g.mode === "Tutorial",
    sandbox = creative(g),
    hard = extreme(g);
  useEffect(
    () => mount(ref.current!, input, run, open, change, save),
    [input, save],
  );

  useEffect(() => {
    b.invalidateLand();
  }, [settings, b]);
  async function gif() {
    record(true);
    const canvas = document.createElement("canvas"),
      source = b.app.canvas;
    canvas.width = 560;
    canvas.height = Math.round((560 * source.height) / source.width);
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!,
      enc = GIFEncoder();
    for (let i = 0; i < 30; i++) {
      ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data,
        palette = quantize(pixels, 128);
      enc.writeFrame(
        applyPalette(pixels, palette),
        canvas.width,
        canvas.height,
        { palette, delay: 100 },
      );
      await new Promise((r) => setTimeout(r, 100));
    }
    enc.finish();
    download(
      URL.createObjectURL(new Blob([enc.bytes()], { type: "image/gif" })),
      "red.gif",
    );
    record(false);
  }
  const t = g.trains[input.train],
    a = g.s[b.focus],
    id = b.selected,
    l = g.lines[id],
    palette = scheme(g),
    label = g.city.bridge ? "Puente" : "Túnel";
  const leave = () => {
    if (!tut && !test) void save();
    exit();
  };
  const resource = [
    Waypoints,
    TrainFront,
    TramFront,
    ChevronsUp,
    g.city.bridge ? Bridge : Mountain,
  ];
  return (
    <>
      <div className="board" ref={ref} />
      {!menu && g.loss < 0 && !g.offer.length && (
        <>
          <div className="hud top">
            <button aria-label="Menú" onClick={() => open("Pausa")}>
              <Menu />
            </button>
            <strong>{g.city.name}</strong>
            <span className="spacer" />
            <Users size={18} />
            <b>{g.score}</b>
            <small>
              {
                ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"][
                  Math.floor(g.time / 12) % 7
                ]
              }{" "}
              · S{g.week}
            </small>
            {[Pause, Play, FastForward].map((Icon, i) => (
              <button
                key={i}
                aria-label={["Pausa", "Normal", "Rápido"][i]}
                className={speed === [0, 1, settings.fast][i] ? "active" : ""}
                onClick={() => change([0, 1, settings.fast][i])}
              >
                <Icon size={18} />
              </button>
            ))}
          </div>
          {tut && (
            <button
              className="hint"
              onClick={() => {
                if (g.stage === 7) exit();
              }}
            >
              {tips[g.stage]}
            </button>
          )}
          <div className="side">
            <button
              aria-label="Acercar"
              onClick={() =>
                input.zoom(1.25, { x: innerWidth / 2, y: innerHeight / 2 })
              }
            >
              <Plus />
            </button>
            <button
              aria-label="Centrar"
              onClick={() => {
                b.center();
              }}
            >
              <Focus />
            </button>
            <button
              aria-label="Alejar"
              onClick={() =>
                input.zoom(0.8, { x: innerWidth / 2, y: innerHeight / 2 })
              }
            >
              <Minus />
            </button>
          </div>
          <div className="dock">
            {(t || a || sandbox) && (
              <div className="row tools">
                {t && (
                  <>
                    <span>
                      {t.p.length}/{g.city.capacity + t.cars * 6}
                    </span>
                    {!hard &&
                      g.lines.some((v, i) => v.length && i !== t.line) && (
                        <select
                          aria-label="Reasignar tren"
                          value=""
                          onChange={(e) => {
                            retire(g, t, +e.target.value);
                            input.select(+e.target.value);
                            refresh("Cambio en la próxima estación");
                          }}
                        >
                          <option value="" disabled>
                            Trasladar
                          </option>
                          {g.lines.map((l, i) =>
                            l.length && i !== t.line ? (
                              <option key={i} value={i}>
                                Línea {i + 1}
                              </option>
                            ) : null,
                          )}
                        </select>
                      )}
                    {!hard && t.cars > 0 && (
                      <button
                        onClick={() => {
                          if (!car(g, t, -1)) refresh("Vagón ocupado");
                        }}
                      >
                        − Vagón
                      </button>
                    )}
                  </>
                )}
                {a && (
                  <small>
                    {shapes[a.type]} · {a.q.length}/
                    {a.hub ? g.city.hub : g.city.ordinary}
                  </small>
                )}
                {sandbox && (
                  <>
                    <button
                      className={input.tool === 4 ? "active" : ""}
                      onClick={() => {
                        input.chooseTool(input.tool === 4 ? 0 : 4);
                        refresh("Toca para crear o arrastra para mover");
                      }}
                    >
                      <CirclePlus />
                    </button>
                    <select
                      value={a ? a.type : input.type}
                      onChange={(e) => {
                        const type = +e.target.value;
                        if (a) {
                          reshape(g, a, type);
                        }
                        input.chooseShape(type);
                        refresh();
                      }}
                    >
                      {shapes.map((v, i) => (
                        <option key={v} value={i}>
                          {v}
                        </option>
                      ))}
                    </select>
                    {a && (
                      <>
                        <select
                          value={a.rate}
                          onChange={(e) => {
                            input.demand(+e.target.value);
                            refresh();
                          }}
                        >
                          {[0, 0.5, 1, 2, 4].map((v) => (
                            <option key={v} value={v}>
                              ×{v}
                            </option>
                          ))}
                        </select>
                        <button
                          onClick={() => {
                            if (
                              g.lines.some((v) => v.includes(b.focus)) ||
                              g.trains.some((v) => v.b === b.focus) ||
                              g.s.filter((s) => s.rate >= 0).length < 2
                            )
                              return refresh("Desconecta primero la estación");
                            reshape(g, a, -1);
                            input.select(id);
                          }}
                        >
                          Borrar
                        </button>
                      </>
                    )}
                  </>
                )}
                <button
                  aria-label="Cerrar selección"
                  onClick={() => input.select(id)}
                >
                  <X />
                </button>
              </div>
            )}
            <div className="row">
              {palette.slice(0, g.stock[0]).map((v, i) => (
                <button
                  className={"swatch " + (id === i ? "chosen" : "")}
                  key={i}
                  onClick={() => input.select(i)}
                  aria-label={"Línea " + (i + 1)}
                >
                  <b style={{ background: v }}>
                    {g.lines[i].length ? i + 1 : "+"}
                  </b>
                </button>
              ))}
              {!hard && (
                <button
                  aria-label="Retirar"
                  disabled={!l.length && !t}
                  onClick={() => input.remove()}
                >
                  <Trash2 size={19} />
                </button>
              )}
            </div>
            <div className="row">
              {resource.slice(1).map((Icon, j) => (
                <button
                  data-tool={j < 3 ? j + 1 : undefined}
                  key={j}
                  className={input.tool === j + 1 ? "active" : ""}
                  aria-label={j === 3 ? label : items[j + 1]}
                  onClick={(e) => {
                    if (!e.detail && j < 3) input.chooseTool(j + 1);
                    refresh(
                      j === 3
                        ? label + " · automático al cruzar agua"
                        : items[j + 1] + " · arrastra o toca el destino",
                    );
                  }}
                >
                  <Icon size={21} />
                  {sandbox ? "∞" : g.stock[j + 1]}
                </button>
              ))}
              <small>
                {g.trains.filter((v) => v.line === id && !v.retire).length}/
                {sandbox ? "∞" : 4} trenes
              </small>
            </div>
          </div>
        </>
      )}
      {menu === "Foto" && (
        <div className="hud top">
          <button aria-label="Volver" onClick={() => open("")}>
            <Undo2 />
          </button>
          <button onClick={() => download(b.app.canvas.toDataURL(), "red.png")}>
            <Download />
            PNG
          </button>
          <button disabled={busy} onClick={gif}>
            <Film />
            {busy ? "Grabando…" : "GIF"}
          </button>
        </div>
      )}
      {menu && menu !== "Foto" && (
        <div className="shade">
          <div className="panel compact">
            <h2>{menu === "Victoria" ? "Objetivo cumplido" : g.city.name}</h2>
            <p>
              {g.mode} · {g.score} pasajeros
            </p>
            {!sandbox && !tut && (
              <small>
                {g.city.vehicle} · {g.city.capacity} plazas · {label}
                <br />
                Reto de {g.city.target} ·{" "}
                {g.won
                  ? "Superado"
                  : g.broken
                    ? "Incumplido"
                    : rules[g.city.rule]}{" "}
                {g.city.rule === 5 && g.city.required}
              </small>
            )}
            <details>
              <summary>Controles de la red</summary>
              <p>
                Elige un color y arrastra entre estaciones. Arrastra una vía
                para insertar una parada. Une los extremos para cerrar un
                circuito.
              </p>
              <p>
                Selecciona una parada o un tren y pulsa la papelera para
                retirarlo. Sin selección, retiras la línea. Los recursos vuelven
                al acabar el tramo.
              </p>
            </details>
            <button
              className="primary"
              onClick={() => {
                if (menu === "Victoria") input.acknowledge();
                open("");
              }}
            >
              Reanudar
            </button>
            <button onClick={() => open("Foto")}>
              <Camera />
              Fotografía
            </button>
            {!tut && (
              <div className="row">
                Guardar en{" "}
                {[1, 2, 3].map((i) => (
                  <button
                    key={i}
                    onClick={() =>
                      save(i).then(() => refresh("Guardado en " + i))
                    }
                  >
                    {i}
                  </button>
                ))}
              </div>
            )}
            <Settings />
            <button onClick={leave}>Volver al inicio</button>
          </div>
        </div>
      )}
      {!!g.offer.length && (
        <div className="shade">
          <div className="panel compact">
            <h2>Semana {g.week + 1}</h2>
            <p>
              +{g.city.reward} · {g.city.vehicle}
            </p>
            Elige una mejora
            {g.offer.map((i) => (
              <button
                className="primary"
                key={i}
                onClick={() => {
                  reward(g, i);
                  refresh();
                }}
              >
                {i === 4 ? label + " ×2" : items[i]}
              </button>
            ))}
          </div>
        </div>
      )}
      {g.loss >= 0 && !menu && (
        <div className="panel compact loss">
          <h2>{g.score} pasajeros</h2>
          <p>
            {g.city.name} · Semana {g.week}
            <br />
            {shapes[g.s[g.loss].type]} #{g.loss + 1} se ha saturado
          </p>
          <button className="primary" onClick={retry}>
            Reintentar
          </button>
          {g.mode === "Normal" && (
            <button
              onClick={() => {
                input.continueEndless();
                refresh();
              }}
            >
              Continuar en Infinito
            </button>
          )}
          <button onClick={() => open("Foto")}>Ver mapa</button>
          <button onClick={leave}>Inicio</button>
        </div>
      )}
      {msg && <div className="toast">{msg}</div>}
    </>
  );
}

function mount(
  el: HTMLElement,
  input: Input,
  run: React.RefObject<{ menu: string; speed: number; slot: number }>,
  open: React.Dispatch<React.SetStateAction<string>>,
  change: React.Dispatch<React.SetStateAction<number>>,
  save: () => unknown,
) {
  const { g, board: b, refresh } = input;
  const test = g.key.endsWith(" · Taller"),
    tut = g.mode === "Tutorial",
    sandbox = creative(g);

  let disposed = false,
    frame = 0,
    last = 0,
    acc = 0,
    ui = 0,
    auto = 0;

  const down = (e: PointerEvent) => {
    if (run.current.menu === "Foto") {
      input.tool = 0;
      input.down(e);
      if (input.start)
        input.start = { station: -1, train: -1, id: -1, index: -1 };
    } else if (!run.current.menu && !g.offer.length && g.loss < 0)
      input.down(e);
  };
  const move = (e: PointerEvent) => input.move(e),
    up = (e: PointerEvent) => input.up(e);
  const key = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      if (g.offer.length || (g.loss >= 0 && !run.current.menu)) return;
      open((m) => (m ? "" : "Pausa"));
      return;
    }
    if (run.current.menu || g.offer.length || g.loss >= 0) return;
    if (e.key === " ") {
      e.preventDefault();
      change((v) => (v ? 0 : 1));
    }
    if (e.key === "f") change(useSettings.getState().fast);
    if (e.key === "Delete" || e.key === "Backspace") input.remove();
    if (+e.key > 0 && +e.key <= g.stock[0]) input.select(+e.key - 1);
    if (["+", "-"].includes(e.key))
      input.zoom(e.key === "+" ? 1.18 : 0.85, {
        x: innerWidth / 2,
        y: innerHeight / 2,
      });
  };
  const pan = (e: Event) => {
    if (!run.current.menu) {
      const [x, y] = (e as CustomEvent).detail;
      b.manual = true;
      b.x += x / b.k;
      b.y += y / b.k;
    }
  };
  const hide = () => {
    last = 0;
    if (document.hidden && !tut && !test) void save();
  };
  const wheel = (e: WheelEvent) =>
    input.zoom(Math.exp(-e.deltaY * 0.001), { x: e.clientX, y: e.clientY });
  function tick(now: number) {
    if (disposed) return;
    frame = requestAnimationFrame(tick);
    const state = run.current;
    if (document.hidden) {
      last = 0;
      return;
    }
    const before = g.score,
      stations = g.s.length,
      warning = g.s.some((a) => a.alarm > 0),
      week = g.offer.length,
      loss = g.loss,
      sec = Math.floor(g.time / 5);
    if (last && (!state.menu || state.menu === "Foto"))
      acc += Math.min(0.15, (now - last) / 1000) * state.speed;
    last = now;
    const rides = g.rides,
      wait = g.wait;
    while (acc >= dt) {
      step(g);
      acc -= dt;
      if (tut) teach(g);
    }
    if (!sandbox && !tut && !test) {
      stats.total += g.score - before;
      stats.rides += g.rides - rides;
      stats.wait += g.wait - wait;
      stats.lines = Math.max(
        stats.lines,
        g.lines.filter((l) => l.length).length,
      );
      stats.stations = Math.max(stats.stations, g.s.length);
      if (!g.key.endsWith("Práctica"))
        stats.scores[g.key] = Math.max(stats.scores[g.key] || 0, g.score);
      if (g.won && g.mode === "Normal" && !stats.wins.includes(g.city.name)) {
        stats.wins.push(g.city.name);
        refresh("Reto superado · Extremo desbloqueado");
      }
    }
    if (g.loss !== loss && g.loss >= 0) {
      if (state.menu === "Foto") open("");
      b.focus = g.loss;
      b.manual = true;
      b.x = g.s[g.loss].x;
      b.y = g.s[g.loss].y;
    }
    if (test && g.won && !g.stage && !run.current.menu) open("Victoria");
    if (
      (!warning || sec !== Math.floor(g.time / 5)) &&
      g.s.some((a) => a.alarm > 0)
    )
      tone(220, true, 0.7);
    else if (g.offer.length && !week) tone(990, false, 0.55);
    else if (stations !== g.s.length) tone(540, false, 0.45);
    else if (before !== g.score) tone(730);
    else if (g.rides > rides) tone(310, false, 0.09);
    else if (sec !== Math.floor(g.time / 5) && g.trains.length)
      tone(92 + g.trains.length * 12, false, 1.8);
    b.draw(g, acc);
    if (now - ui > 170 || loss !== g.loss || week !== g.offer.length) {
      refresh();
      ui = now;
    }
    if (now - auto > 10000 || g.loss !== loss) {
      persist();
      if (!tut && !test) void save();
      auto = now;
    }
  }
  b.init(el)
    .then(() => {
      if (disposed) b.app.destroy(true, { children: true });
      else frame = requestAnimationFrame(tick);
    })
    .catch(() => refresh("No se pudo iniciar WebGL"));
  window.addEventListener("pointerdown", down);
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
  window.addEventListener("keydown", key);
  window.addEventListener("pan", pan);
  document.addEventListener("visibilitychange", hide);
  el.addEventListener("wheel", wheel);
  return () => {
    disposed = true;
    cancelAnimationFrame(frame);
    if (frame) b.app.destroy(true, { children: true });
    window.removeEventListener("pointerdown", down);
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", up);
    window.removeEventListener("keydown", key);
    window.removeEventListener("pan", pan);
    document.removeEventListener("visibilitychange", hide);
    el.removeEventListener("wheel", wheel);
    persist();
  };
}
