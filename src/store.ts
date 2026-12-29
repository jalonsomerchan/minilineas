import Dexie, { type Table } from "dexie";
import { create } from "zustand";
import type { City } from "./maps";
import type { Game } from "./engine";
export const db = new Dexie("minilineas") as Dexie & {
  slots: Table<{ id: number; date: number; g: Game }, number>;
  maps: Table<City, string>;
};
db.version(1).stores({ slots: "id", maps: "name" });
const defaults = {
  theme: "Día",
  sound: 35,
  alerts: false,
  auto: true,
  motion: true,
  fast: 3,
  contrast: false,
};
export const useSettings = create<typeof defaults>(() => ({
  ...defaults,
  ...JSON.parse(globalThis.localStorage?.settings || "{}"),
}));
useSettings.subscribe((v) => (localStorage.settings = JSON.stringify(v)));
let ctx: AudioContext;
export function tone(f = 460, alert = false, d = 0.14) {
  const s = useSettings.getState();
  if (!s.sound || (s.alerts && !alert) || !window.AudioContext) return;
  ctx ??= new AudioContext();
  const a = ctx.createOscillator(),
    v = ctx.createGain(),
    now = ctx.currentTime;
  a.frequency.value = f;
  a.frequency.exponentialRampToValueAtTime(f * (alert ? 0.6 : 1.04), now + d);
  v.gain.setValueAtTime(0.0001, now);
  v.gain.exponentialRampToValueAtTime(s.sound * 0.00085, now + 0.015);
  v.gain.exponentialRampToValueAtTime(0.0001, now + d);
  a.connect(v).connect(ctx.destination);
  a.start();
  a.stop(now + d);
}
export type Stats = {
  scores: Record<string, number>;
  wins: string[];
  count: number;
  total: number;
  wait: number;
  rides: number;
  lines: number;
  stations: number;
};
export const stats: Stats = JSON.parse(
  globalThis.localStorage?.stats || "null",
) || {
  scores: {},
  wins: [],
  count: 0,
  total: 0,
  wait: 0,
  rides: 0,
  lines: 0,
  stations: 0,
};
export function persist() {
  localStorage.stats = JSON.stringify(stats);
}
export function download(url: string, name: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
}
