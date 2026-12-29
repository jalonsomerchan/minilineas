export function gamepad() {
  const dot = document.createElement("div");
  dot.className = "cursor";
  document.body.append(dot);
  let x = innerWidth / 2,
    y = innerHeight / 2,
    last: boolean[] = [],
    frame = 0,
    held: Element | null = null;
  function tick() {
    frame = requestAnimationFrame(tick);
    const pad = navigator.getGamepads?.().find(Boolean);
    if (!pad) {
      dot.hidden = true;
      return;
    }
    dot.hidden = false;
    const axis = (i: number) =>
      Math.abs(pad.axes[i]) > 0.15 ? pad.axes[i] * 9 : 0;
    x = Math.max(0, Math.min(innerWidth - 1, x + axis(0)));
    y = Math.max(0, Math.min(innerHeight - 1, y + axis(1)));
    dot.style.left = x + "px";
    dot.style.top = y + "px";
    const target = document.elementFromPoint(x, y);
    const send = (type: string) =>
      (held || target)?.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          clientX: x,
          clientY: y,
          pointerId: 999,
        }),
      );
    if (held) send("pointermove");
    const key = (key: string) =>
      window.dispatchEvent(new KeyboardEvent("keydown", { key }));
    if (axis(2) || axis(3))
      window.dispatchEvent(
        new CustomEvent("pan", { detail: [axis(2), axis(3)] }),
      );
    if (axis(3)) target?.closest(".panel")?.scrollBy(0, axis(3));
    pad.buttons.forEach((v, i) => {
      if (v.pressed && !last[i]) {
        if (i === 0) {
          held = target;
          send("pointerdown");
        }
        if (i === 1) key("Escape");
        if (i === 9) key(" ");
        if (i === 4 || i === 5) key(i === 4 ? "-" : "+");
        if (i === 2) key("Delete");
        if (
          (i === 14 || i === 15) &&
          target instanceof HTMLInputElement &&
          ["number", "range"].includes(target.type)
        ) {
          if (i === 14) target.stepDown();
          else target.stepUp();
          target.dispatchEvent(new Event("input", { bubbles: true }));
        }
      }
      if (!v.pressed && last[i] && i === 0) {
        send("pointerup");
        if (held === target) {
          const btn = target?.closest("button");
          if (btn && !btn.dataset.tool) btn.click();
          if (target instanceof HTMLSelectElement) {
            target.selectedIndex = (target.selectedIndex + 1) % target.length;
            if (target.selectedOptions[0]?.disabled) target.selectedIndex = 1;
            target.dispatchEvent(new Event("change", { bubbles: true }));
          }
          if (target instanceof HTMLInputElement) {
            if (target.type === "checkbox") target.click();
            else target.focus();
          }
        }
        held = null;
      }
      last[i] = v.pressed;
    });
  }
  tick();
  return () => {
    cancelAnimationFrame(frame);
    dot.remove();
  };
}
