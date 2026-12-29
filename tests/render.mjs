import { chromium } from "@playwright/test";
const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await p.goto(process.env.URL || "http://localhost:5175");
  console.log(
    await p.evaluate(async () => {
      const { Board } = await import("/src/render.ts");
      const { start, station, edit, step } = await import("/src/engine.ts");
      const { cities } = await import("/src/maps.ts");
      const g = start({ ...cities[0], water: [] }, "Creativo");
      g.next = Infinity;
      g.s = Array.from({ length: 120 }, (_, i) =>
        station(
          { x: 50 + (i % 12) * 77, y: 50 + Math.floor(i / 12) * 59 },
          i % 10,
        ),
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
      const b = new Board();
      await b.init(document.body);
      const now = performance.now();
      for (let i = 0; i < 90; i++) {
        await new Promise(requestAnimationFrame);
        step(g);
        b.draw(g);
      }
      return 90000 / (performance.now() - now) + " FPS en Chromium headless";
    }),
  );
} finally {
  await browser.close();
}
