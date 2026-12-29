import { useSettings } from "./store";
export function Settings() {
  const s = useSettings(),
    set = useSettings.setState;
  return (
    <div className="settings">
      <label>
        Paleta
        <select
          value={s.theme}
          onChange={(e) => set({ theme: e.target.value })}
        >
          {["Día", "Noche", "Daltonismo"].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
      <label>
        Volumen
        <input
          type="range"
          value={s.sound}
          onChange={(e) => set({ sound: +e.target.value })}
        />
      </label>
      <label>
        Velocidad rápida
        <select value={s.fast} onChange={(e) => set({ fast: +e.target.value })}>
          {[2, 3, 4, 5].map((x) => (
            <option key={x} value={x}>
              ×{x}
            </option>
          ))}
        </select>
      </label>
      {(["alerts", "motion", "auto", "contrast"] as const).map((k, i) => (
        <label key={k}>
          {
            ["Solo avisos", "Animaciones", "Zoom automático", "Alto contraste"][
              i
            ]
          }
          <input
            type="checkbox"
            checked={s[k]}
            onChange={(e) => set({ [k]: e.target.checked })}
          />
        </label>
      ))}
    </div>
  );
}
