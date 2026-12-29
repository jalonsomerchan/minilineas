import { useState } from "react";
import { cities, dist, schema, valid, type City, type Point } from "./maps";
import { Preview } from "./Map";
import { rules, shapes, start } from "./engine";
import { db, download } from "./store";
function validate(data: unknown) {
  const c = schema.parse(data);
  if (cities.some((v) => v.name === c.name))
    throw Error("Elige un nombre distinto de las ciudades incluidas");
  if (
    c.initial.some(
      (s, i) =>
        !valid(c, s) || c.initial.some((a, j) => j < i && dist(a, s) < 25),
    ) ||
    c.fixed.some((l) => l.some((i) => !c.initial[i]))
  )
    throw Error("Revisa las estaciones y las líneas");
  start(c);
  return c;
}
export function Editor({ play }: { play: (c: City) => void }) {
  const [c, set] = useState<City>(
      () =>
        JSON.parse(sessionStorage.draft || "null") || {
          ...cities[0],
          name: "Mi ciudad",
          water: [],
          unlock: 0,
        },
    ),
    [tool, choose] = useState("agua"),
    [width, size] = useState(55),
    [type, shape] = useState(0),
    [msg, show] = useState(""),
    [id, line] = useState(0),
    [history, push] = useState<City[]>([]);
  const patch = (p: Partial<City>) => set({ ...c, ...p });
  function draw(p: Point, move = false) {
    if (!move) push([...history.slice(-39), c]);
    if (tool === "estación") {
      if (!move) patch({ initial: [...c.initial, { ...p, type }] });
      return;
    }
    if (tool === "vía") {
      if (move) return;
      const i = c.initial.findIndex((s) => dist(s, p) < 40);
      if (i >= 0) {
        const fixed = c.fixed.map((l) => [...l]);
        while (fixed.length <= id) fixed.push([]);
        fixed[id].push(i);
        patch({ fixed });
      }
      return;
    }
    const water = [...c.water];
    if (move) {
      const w = water.at(-1);
      if (!w || dist(w.points.at(-1)!, p) < 8) return;
      water[water.length - 1] = { ...w, points: [...w.points, p] };
    } else
      water.push({
        width,
        kind: tool as City["water"][number]["kind"],
        points: [p, p],
      });
    patch({ water });
  }
  async function action(kind: string) {
    try {
      const city = validate(c);
      if (kind === "Probar") {
        sessionStorage.draft = JSON.stringify(city);
        play(city);
      }
      if (kind === "Guardar") {
        await db.maps.put(city);
        show("Guardado en Ciudades");
      }
      if (kind === "JSON")
        download(
          "data:application/json;charset=utf-8," +
            encodeURIComponent(JSON.stringify(city)),
          city.name + ".json",
        );
    } catch (e) {
      show(e instanceof Error ? e.message.slice(0, 150) : "Mapa no válido");
    }
  }
  const fields = {
    limit: "Máximo de líneas",
    capacity: "Plazas",
    speed: "Velocidad",
    demand: "Demanda",
    cross: "Cruces",
    reward: "Trenes por semana",
    target: "Meta de pasajeros",
    maxStations: "Límite de estaciones",
    ordinary: "Cola ordinaria",
    hub: "Cola mejorada",
    grace: "Margen en segundos",
    seed: "Semilla",
  };
  return (
    <>
      <div className="row wrap">
        <button
          onClick={async () => {
            const maps = await db.maps.toArray();
            if (!maps.length) return show("No hay mapas guardados");
            const next =
              maps[
                (maps.findIndex((m) => m.name === c.name) + 1) % maps.length
              ];
            set(next);
            push([]);
            show("Abierto · " + next.name);
          }}
        >
          Abrir siguiente
        </button>
        <input
          aria-label="Nombre"
          value={c.name}
          onChange={(e) => patch({ name: e.target.value })}
        />
        <select value={tool} onChange={(e) => choose(e.target.value)}>
          {["agua", "tierra", "barrera", "zona", "estación", "vía"].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        {tool === "estación" ? (
          <select onChange={(e) => shape(+e.target.value)}>
            {shapes.map((v, i) => (
              <option key={i} value={i}>
                {v}
              </option>
            ))}
          </select>
        ) : tool === "vía" ? (
          <select onChange={(e) => line(+e.target.value)}>
            {[0, 1, 2].map((i) => (
              <option key={i} value={i}>
                Línea fija {i + 1}
              </option>
            ))}
          </select>
        ) : (
          <input
            type="range"
            min="10"
            max="300"
            value={width}
            onChange={(e) => size(+e.target.value)}
          />
        )}
        <button
          disabled={!history.length}
          onClick={() => {
            set(history.at(-1)!);
            push(history.slice(0, -1));
          }}
        >
          Deshacer
        </button>
      </div>
      <div
        className="editor"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          draw(coords(e));
        }}
        onPointerMove={(e) => {
          if (e.buttons && e.currentTarget.hasPointerCapture(e.pointerId))
            draw(coords(e), true);
        }}
      >
        <Preview city={c} />
      </div>
      <small>
        Zona limita las apariciones. Para fijar vías, toca estaciones en orden.
      </small>
      <div className="settings">
        <label>
          Servicio
          <select
            value={c.vehicle}
            onChange={(e) =>
              patch({ vehicle: e.target.value as City["vehicle"] })
            }
          >
            {["Metro", "Tranvía", "Exprés"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label>
          Mejora semanal prioritaria
          <select
            value={c.bonus}
            onChange={(e) => patch({ bonus: +e.target.value as City["bonus"] })}
          >
            {["Aleatoria", "Línea", "Vagón", "Intercambiador", "Cruce"].map(
              (v, i) => (
                <option key={v} value={[-1, 0, 2, 3, 4][i]}>
                  {v}
                </option>
              ),
            )}
          </select>
        </label>
        <label>
          Puentes en lugar de túneles
          <input
            type="checkbox"
            checked={c.bridge}
            onChange={(e) => patch({ bridge: e.target.checked })}
          />
        </label>
        {c.rule === 5 && (
          <label>
            Servicio requerido
            <select
              value={c.required}
              onChange={(e) =>
                patch({ required: e.target.value as City["vehicle"] })
              }
            >
              {["Metro", "Tranvía", "Exprés"].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        )}
        <label>
          Reto
          <select
            value={c.rule}
            onChange={(e) => patch({ rule: +e.target.value })}
          >
            {rules.map((v, i) => (
              <option key={v} value={i}>
                {v}
              </option>
            ))}
          </select>
        </label>
        {Object.entries(fields).map(([k, v]) => (
          <label key={k}>
            {v}
            <input
              type="number"
              value={Number(c[k as keyof City])}
              onChange={(e) => patch({ [k]: +e.target.value })}
            />
          </label>
        ))}
      </div>
      <div className="row wrap">
        {c.palette.map((color, i) => (
          <input
            type="color"
            key={i}
            value={color}
            onChange={(e) =>
              patch({
                palette: c.palette.map((v, j) =>
                  i === j ? e.target.value : v,
                ),
              })
            }
          />
        ))}
      </div>
      <p role="status">{msg}</p>
      <div className="row wrap">
        {["Guardar", "Probar", "JSON"].map((k) => (
          <button key={k} className="primary" onClick={() => action(k)}>
            {k}
          </button>
        ))}
        <label>
          Importar JSON
          <input
            type="file"
            accept=".json"
            onChange={async (e) => {
              try {
                set(validate(JSON.parse(await e.target.files![0].text())));
                push([]);
                show("Mapa importado");
              } catch {
                show("Archivo no válido");
              }
            }}
          />
        </label>
      </div>
    </>
  );
}
function coords(e: React.PointerEvent) {
  const r = e.currentTarget.getBoundingClientRect();
  return {
    x: Math.round(((e.clientX - r.left) * 1000) / r.width),
    y: Math.round(((e.clientY - r.top) * 700) / r.height),
  };
}
