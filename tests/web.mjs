import { chromium } from "@playwright/test";
import { writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    hasTouch: true,
  });
  const errors = [];
  p.on("pageerror", (err) => errors.push(err.message));
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text());
  });
  p.setDefaultTimeout(8000);
  await p.goto(process.env.URL || "http://localhost:5175");
  await p.waitForSelector("h1");
  if (process.env.ICONS)
    for (const size of [192, 512]) {
      const png = await p.evaluate(async (n) => {
        const a = new Image();
        a.src = "/mark.svg";
        await a.decode();
        const c = document.createElement("canvas");
        c.width = c.height = n;
        const ctx = c.getContext("2d");
        ctx.fillStyle = "#faf9f5";
        ctx.fillRect(0, 0, n, n);
        ctx.drawImage(a, n * 0.1, n * 0.21, n * 0.8, n * 0.57);
        return c.toDataURL();
      }, size);
      await writeFile(
        "public/icon-" + size + ".png",
        Buffer.from(png.split(",")[1], "base64"),
      );
    }
  if (process.env.OFFLINE) {
    await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await p.context().setOffline(true);
    await p.reload();
    await p.waitForSelector("h1");
  }
  await p.waitForTimeout(500);
  await p.screenshot({ path: "/tmp/main.png" });
  await p.setViewportSize({ width: 390, height: 844 });
  await p.screenshot({ path: "/tmp/mobile.png" });
  await p.getByText("Cómo jugar").tap();
  await p.waitForSelector("canvas");
  await p.waitForTimeout(1100);
  const client = await p.context().newCDPSession(p);
  const touch = async (type, points) =>
    client.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: points.map(([x, y], id) => ({ x, y, id })),
    });
  async function drag(a, b) {
    await touch("touchStart", [a]);
    await touch("touchMove", [b]);
    await touch("touchEnd", []);
  }
  await drag([60, 373], [206, 281]);
  await p.getByText(/Extiende/).waitFor();
  await drag([206, 281], [330, 475]);
  await p.getByText(/Cada figura/).waitFor();
  await touch("touchStart", [
    [50, 370],
    [206, 281],
  ]);
  await touch("touchMove", [
    [30, 370],
    [235, 281],
  ]);
  await touch("touchEnd", []);
  await p.screenshot({ path: "/tmp/game.png" });
  await p.keyboard.press("Escape");
  await p.getByText("Volver al inicio").click();
  await p.getByText("Jugar", { exact: true }).click();
  await p.getByText("Londres", { exact: true }).click();
  await p.getByText("Empezar").click();
  await p.waitForSelector("canvas");
  await p.setViewportSize({ width: 1280, height: 800 });
  await p.waitForTimeout(700);
  await p.screenshot({ path: "/tmp/london.png" });
  await p.evaluate(() => {
    window.pad = {
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 16 }, () => ({ pressed: false })),
    };
    navigator.getGamepads = () => [window.pad];
    window.pad.buttons[9].pressed = true;
  });
  await p.locator('button.active[aria-label="Pausa"]').waitFor();
  await p.keyboard.press("Escape");
  await p.getByText("Volver al inicio").click();
  await p.getByText("Continuar", { exact: true }).click();
  await p.waitForSelector("canvas");
  await p.keyboard.press("Escape");
  await p.getByText("Fotografía").click();
  for (const label of ["PNG", "GIF"]) {
    const download = p.waitForEvent("download", { timeout: 15000 });
    await p.getByText(label, { exact: true }).click();
    assert.equal(
      (await download).suggestedFilename(),
      "red." + label.toLowerCase(),
    );
  }
  await p.keyboard.press("Escape");
  await p.keyboard.press("Escape");
  await p.getByText("Volver al inicio").click();
  await p.getByText("Taller", { exact: true }).click();
  await p.locator(".editor").click();
  await p.getByText("Guardar", { exact: true }).click();
  await p.getByText("Guardado en Ciudades").waitFor();
  const exported = p.waitForEvent("download");
  await p.getByText("JSON", { exact: true }).click();
  const file = await exported;
  await p.locator("input[type=file]").setInputFiles(await file.path());
  await p.getByText("Mapa importado").waitFor();
  await p.getByText("Probar", { exact: true }).click();
  await p.waitForSelector("canvas");
  assert.deepEqual(errors, []);
  console.log("OK móvil, tutorial, zoom, mando simulado y guardado");
} finally {
  await browser.close();
}
