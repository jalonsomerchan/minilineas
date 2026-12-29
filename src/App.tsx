import { lazy, Suspense, useEffect, useState } from "react";
import { motion } from "motion/react";
import {
  Play,
  Settings2,
  Volume2,
  VolumeX,
  Trophy,
  Map,
  PenTool,
  GraduationCap,
  X,
  Lock,
  FolderOpen,
  ArrowLeft,
  Gamepad2,
} from "lucide-react";
import { cities, type City } from "./maps";
import { modes, rules, start, type Game } from "./engine";
import { db, stats, persist, tone, useSettings } from "./store";
import { Cover, Preview } from "./Map";
const PlayGame = lazy(() =>
  import("./Play").then((m) => ({ default: m.PlayGame })),
);
import { Editor } from "./Editor";
import { Settings } from "./Settings";
import { gamepad } from "./gamepad";
const info = [
  "Transporta pasajeros y evita la saturación.",
  "Sin derrota. Consigue mejoras cada 100 pasajeros.",
  "Las vías y el material asignado son permanentes.",
  "Recursos ilimitados. Crea y mueve estaciones.",
  "Una ciudad cada día. Solo puntúa el primer intento.",
  "Dos cruces iniciales y un 20 % más de demanda.",
];
function App() {
  const [page, go] = useState(""),
    [city, pick] = useState(cities[0]),
    [custom, maps] = useState<City[]>([]),
    [g, set] = useState<Game>(),
    [mode, choose] = useState(0),
    [slot, select] = useState(1),
    [saved, slots] = useState<{ id: number; date: number; g: Game }[]>([]),
    [pad, controller] = useState(false);
  const s = useSettings();
  useEffect(() => {
    void db.slots.toArray().then(slots);
    void db.maps.toArray().then(maps);
  }, [page, g]);
  useEffect(gamepad, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!g && e.key === "Escape")
        go((m) => (m === "Modo de juego" ? "Ciudades" : ""));
    };
    const on = () => controller(true),
      off = () => controller(false);
    window.addEventListener("keydown", key);
    window.addEventListener("gamepadconnected", on);
    window.addEventListener("gamepaddisconnected", off);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("gamepadconnected", on);
      window.removeEventListener("gamepaddisconnected", off);
    };
  }, [g]);
  const [day, setDay] = useState(() => Math.floor(Date.now() / 86400000));
  useEffect(() => {
    const timer = setInterval(
      () => setDay(Math.floor(Date.now() / 86400000)),
      15000,
    );
    return () => clearInterval(timer);
  }, []);
  const seed = mode === 4 ? day : Math.floor((day + 3) / 7),
    shared = mode === 4 || mode === 5;
  const current = shared ? cities[seed % cities.length] : city;
  function begin(c: City, m: string, test = false) {
    tone();
    const daily = m === "Diario",
      weekly = m === "Semanal",
      id = daily ? day : Math.floor((day + 3) / 7);
    const key = c.name + " · " + m + (daily || weekly ? " " + id : "");
    const practice = daily && localStorage.getItem(key);
    const game = start(
      weekly ? { ...c, demand: c.demand * 1.2 } : c,
      m,
      daily || weekly ? id : c.seed,
      key + (practice ? " · Práctica" : ""),
    );
    if (test) game.key += " · Taller";
    if (daily) localStorage.setItem(key, "1");
    if (m !== "Tutorial") {
      stats.count++;
      persist();
    }
    set(game);
    go("");
  }
  const resume = (v: (typeof saved)[number]) => {
    const game = v.g;
    if (
      game.mode === "Diario" &&
      !game.key.endsWith("Práctica") &&
      Number(localStorage.getItem("last " + game.key)) > game.time
    )
      game.key += " · Práctica";
    select(v.id);
    set(game);
    go("");
  };
  const best = (c: City) => stats.scores[c.name + " · Normal"] || 0;
  const recent = saved
    .filter((v) => v.g.loss < 0)
    .sort((a, b) => b.date - a.date)[0];
  return (
    <main
      className={
        (s.theme === "Noche" ? "night " : "") + (s.contrast ? "contrast" : "")
      }
    >
      {g ? (
        <Suspense fallback={<div className="hero">Preparando la red…</div>}>
          <PlayGame
            key={stats.count}
            g={g}
            slot={slot}
            exit={() => {
              if (g.key.endsWith(" · Taller")) go("Taller");
              set(undefined);
            }}
            retry={() =>
              begin(
                g.mode === "Semanal"
                  ? cities.find((c) => c.name === g.city.name) || g.city
                  : g.city,
                g.mode,
                g.key.endsWith(" · Taller"),
              )
            }
          />
        </Suspense>
      ) : (
        <>
          <Cover animate={s.motion} />
          <div className="utilities">
            <button
              aria-label="Sonido"
              onClick={() => {
                useSettings.setState({ sound: s.sound ? 0 : 35 });
                tone();
              }}
            >
              {s.sound ? <Volume2 /> : <VolumeX />}
            </button>
            <button aria-label="Ajustes" onClick={() => go("Ajustes")}>
              <Settings2 />
            </button>
          </div>
          <motion.div
            className="hero"
            initial={s.motion ? { opacity: 0, y: 8 } : false}
            animate={{ opacity: 1, y: 0 }}
          >
            <img src="/mark.svg" alt="" />
            <h1>MINILÍNEAS</h1>
            <button
              className="primary big"
              onClick={() => {
                tone();
                if (recent) resume(recent);
                else go("Ciudades");
              }}
            >
              <Play fill="currentColor" size={21} />
              {recent ? "Continuar" : "Jugar"}
            </button>
            <button
              className="learn"
              onClick={() =>
                recent ? go("Ciudades") : begin(cities[0], "Tutorial")
              }
            >
              {recent ? <Map size={19} /> : <GraduationCap size={21} />}
              {recent ? "Nueva partida" : "Cómo jugar"}
            </button>
          </motion.div>
          <nav>
            {[Map, FolderOpen, PenTool, Trophy].map((Icon, i) => {
              const label = ["Ciudades", "Partidas", "Taller", "Récords"][i];
              return (
                <button key={i} onClick={() => go(label)}>
                  <Icon />
                  {label}
                </button>
              );
            })}
          </nav>
          {page && (
            <div
              className="shade"
              onClick={(e) => {
                if (e.target === e.currentTarget) go("");
              }}
            >
              <motion.section
                initial={s.motion ? { scale: 0.98 } : false}
                animate={{ scale: 1 }}
                className={
                  "panel " +
                  (["Ciudades", "Taller"].includes(page) ? "" : "compact")
                }
              >
                <header>
                  {page === "Modo de juego" && (
                    <button aria-label="Atrás" onClick={() => go("Ciudades")}>
                      <ArrowLeft />
                    </button>
                  )}
                  <h2>{page}</h2>
                  <button aria-label="Cerrar" onClick={() => go("")}>
                    <X />
                  </button>
                </header>
                {page === "Ciudades" && (
                  <>
                    <button
                      className="learn"
                      onClick={() => begin(cities[0], "Tutorial")}
                    >
                      <GraduationCap />
                      Tutorial
                    </button>
                    <div className="grid">
                      {[...custom, ...cities].map((c, i) => {
                        const j = cities.indexOf(c),
                          prev = cities[j - 1],
                          locked =
                            c.unlock > 0 && !!prev && best(prev) < c.unlock;
                        return (
                          <button
                            key={i}
                            disabled={!!locked}
                            onClick={() => {
                              pick(c);
                              choose(0);
                              go("Modo de juego");
                            }}
                          >
                            <Preview city={c} />
                            <b>
                              {locked && <Lock size={14} />} {c.name}
                            </b>
                            <small>
                              {locked
                                ? c.unlock + " en " + prev.name
                                : c.vehicle + " · " + c.limit + " líneas"}
                            </small>
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
                {page === "Modo de juego" && (
                  <>
                    <h2>{current.name}</h2>
                    {!shared && (
                      <div className="row wrap">
                        {(["Metro", "Tranvía", "Exprés"] as const).map(
                          (vehicle, i) => (
                            <button
                              key={vehicle}
                              className={
                                city.vehicle === vehicle ? "active" : ""
                              }
                              onClick={() => {
                                const base = [...custom, ...cities].find(
                                  (c) => c.name === city.name,
                                )!;
                                pick(
                                  base.vehicle === vehicle
                                    ? base
                                    : {
                                        ...base,
                                        vehicle,
                                        capacity: [6, 4, 8][i],
                                        speed: [96, 70, 136][i],
                                      },
                                );
                              }}
                            >
                              {vehicle}
                            </button>
                          ),
                        )}
                      </div>
                    )}
                    <div className="modes">
                      {modes.slice(0, 6).map((m, i) => (
                        <button
                          key={m}
                          className={mode === i ? "active" : ""}
                          onClick={() => choose(i)}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                    <p>{info[mode]}</p>
                    {mode === 4 &&
                      localStorage.getItem(
                        current.name + " · Diario " + day,
                      ) && <b>Práctica sin puntuación</b>}
                    {(mode === 0 || mode === 2) && (
                      <p>
                        Reto · {city.target} pasajeros
                        <br />
                        {rules[city.rule]} {city.rule === 5 && city.required}
                        <br />
                        <small>
                          {stats.wins.includes(city.name)
                            ? "Superado"
                            : "Desbloquea Extremo"}
                        </small>
                      </p>
                    )}
                    <label>
                      Ranura automática{" "}
                      <select
                        value={slot}
                        onChange={(e) => select(+e.target.value)}
                      >
                        {[1, 2, 3].map((i) => (
                          <option key={i} value={i}>
                            {i} ·{" "}
                            {saved.find((v) => v.id === i)?.g.city.name ||
                              "Libre"}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      className="primary"
                      disabled={mode === 2 && !stats.wins.includes(city.name)}
                      onClick={() => begin(current, modes[mode])}
                    >
                      <Play />
                      Empezar
                    </button>
                  </>
                )}
                {page === "Partidas" &&
                  (saved.length ? (
                    saved.map((v) => (
                      <button
                        className="save"
                        key={v.id}
                        onClick={() => resume(v)}
                      >
                        {v.id} · {v.g.city.name} · {v.g.mode} · {v.g.score}
                        <small>{new Date(v.date).toLocaleString()}</small>
                      </button>
                    ))
                  ) : (
                    <p>Tus partidas se guardarán aquí automáticamente.</p>
                  ))}
                {page === "Ajustes" && (
                  <>
                    <Settings />
                    <p>
                      Espacio · pausa / velocidad normal
                      <br />F · rápido · 1–9 · líneas
                      <br />
                      Supr · retirar · Esc · menú
                    </p>
                    <p>
                      Mando · A para arrastrar, B para volver, LB/RB para zoom y
                      X para retirar.
                    </p>
                  </>
                )}
                {page === "Taller" && (
                  <Editor play={(c) => begin(c, "Normal", true)} />
                )}
                {page === "Récords" && (
                  <>
                    <h3>Estadísticas locales</h3>
                    <p>
                      {stats.total} pasajeros · {stats.count} partidas
                      <br />
                      {stats.rides} viajes ·{" "}
                      {(stats.wait / (stats.rides || 1)).toFixed(1)} s de espera
                      media
                      <br />
                      Máximos de {stats.stations} estaciones y {stats.lines}{" "}
                      líneas
                    </p>
                    <b>Retos superados · {stats.wins.length}</b>
                    {stats.wins.join(", ")}
                    <h3>Logros</h3>
                    {[
                      [1, "Primer viaje"],
                      [1000, "Mil pasajeros"],
                      [10000, "Ciudad en marcha"],
                    ].map(([n, name]) => (
                      <div key={n}>
                        {stats.total >= Number(n) ? "✓" : "○"} {name}
                      </div>
                    ))}
                    <h3>Récords locales</h3>
                    {Object.entries(stats.scores)
                      .sort((a, b) => b[1] - a[1])
                      .map(([k, v]) => (
                        <div key={k}>
                          {k} · {v}
                        </div>
                      ))}
                  </>
                )}
              </motion.section>
            </div>
          )}
        </>
      )}
      {pad && (
        <small className="pad">
          <Gamepad2 /> A · seleccionar / arrastrar　B · volver　X · retirar
        </small>
      )}
    </main>
  );
}
export default App;
