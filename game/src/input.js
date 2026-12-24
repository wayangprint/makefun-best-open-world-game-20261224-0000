// Aurelia Vale — keyboard + mouse input state (desktop Chrome, no network).
export function makeInput(canvas, handlers) {
  const input = { up:false, down:false, left:false, right:false, sprint:false, dash:false, mouseX:640, mouseY:360 };
  const keys = { KeyW:"up", ArrowUp:"up", KeyS:"down", ArrowDown:"down", KeyA:"left", ArrowLeft:"left", KeyD:"right", ArrowRight:"right", ShiftLeft:"sprint", ShiftRight:"sprint" };
  addEventListener("keydown", e => {
    if (keys[e.code]) input[keys[e.code]] = true;
    if (e.code === "Space") { input.dash = true; e.preventDefault(); }
    handlers.key(e.code);
  });
  addEventListener("keyup", e => { if (keys[e.code]) input[keys[e.code]] = false; if (e.code === "Space") input.dash = false; });
  canvas.addEventListener("mousemove", e => { const r = canvas.getBoundingClientRect(); input.mouseX = (e.clientX - r.left) / r.width * 1280; input.mouseY = (e.clientY - r.top) / r.height * 720; });
  canvas.addEventListener("mousedown", e => { const r = canvas.getBoundingClientRect(); handlers.click((e.clientX - r.left) / r.width * 1280, (e.clientY - r.top) / r.height * 720); });
  return input;
}
