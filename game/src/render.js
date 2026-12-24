// Aurelia Vale — oblique 2.5D world renderer: terrain, roads, water, landmarks, actors.
// Camera frames the distance: landmark beacons + nameplates pull the player forward.

import { WORLD, REGIONS, LANDMARKS, ROADS } from "./config.js";
import { regionAt, waterAt } from "./world.js";
import { questTargetPos, activeQuest } from "./sim.js";

export const VIEW = { w: 1280, h: 720, scale: 0.52, squash: 0.62 };
export function projector(cam) {
  return (x, y, z = 0) => [VIEW.w / 2 + (x - cam.x) * VIEW.scale, VIEW.h / 2 + (y - cam.y) * VIEW.scale * VIEW.squash - z];
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) * f), g = Math.min(255, ((n >> 8) & 255) * f), b = Math.min(255, (n & 255) * f);
  return `rgb(${r|0},${g|0},${b|0})`;
}

export function drawWorld(ctx, state, cam, route) {
  const P = projector(cam);
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  sky.addColorStop(0, "#9fd3e8"); sky.addColorStop(0.35, "#cfe8d8"); sky.addColorStop(1, "#8fbf6f");
  ctx.fillStyle = sky; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  drawDistantPeaks(ctx, cam);
  drawTerrain(ctx, state, cam, P);
  drawRoads(ctx, P);
  drawPickups(ctx, state, P);
  const actors = collectActors(state, cam);
  for (const a of actors) a.draw(ctx, P, state);
  drawRoute(ctx, state, P, route);
  drawLandmarkLabels(ctx, state, P);
  drawQuestMarker(ctx, state, P);
  drawDayNightTint(ctx, state);
}

function drawDistantPeaks(ctx, cam) {
  ctx.save();
  for (let layer = 0; layer < 2; layer++) {
    ctx.fillStyle = layer ? "rgba(90,120,150,0.35)" : "rgba(120,155,185,0.28)";
    ctx.beginPath(); ctx.moveTo(0, 118 - layer * 26);
    for (let x = 0; x <= VIEW.w; x += 64) {
      const wx = cam.x * (0.12 + layer * 0.1) + x;
      const peak = 46 + Math.abs(Math.sin(wx / 230 + layer * 2)) * 74;
      ctx.lineTo(x, 118 - layer * 26 - peak); ctx.lineTo(x + 32, 118 - layer * 26 - peak * 0.35);
    }
    ctx.lineTo(VIEW.w, 130); ctx.lineTo(0, 130); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawTerrain(ctx, state, cam, P) {
  const cell = 150;
  const x0 = Math.max(0, Math.floor((cam.x - 1150) / cell) * cell), x1 = Math.min(WORLD.w, cam.x + 1150);
  const y0 = Math.max(0, Math.floor((cam.y - 980) / cell) * cell), y1 = Math.min(WORLD.h, cam.y + 980);
  for (let y = y0; y < y1; y += cell) for (let x = x0; x < x1; x += cell) {
    const cx = x + cell / 2, cy = y + cell / 2;
    const water = waterAt(cx, cy);
    const region = regionAt(cx, cy);
    const checker = ((x / cell + y / cell) % 2 + 2) % 2 === 0;
    let fill = checker ? region.ground : region.ground2;
    if (water === "sea" || water === "lake" || water === "oasis") fill = checker ? "#2e8fb8" : "#35a3cc";
    if (water === "lava") fill = checker ? "#d94f1e" : "#f06a24";
    const [sx, sy] = P(x, y);
    ctx.fillStyle = fill;
    ctx.fillRect(sx - 1, sy - 1, cell * VIEW.scale + 2, cell * VIEW.scale * VIEW.squash + 2);
    if (water && water !== "lava") {
      ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 2;
      const wave = Math.sin(state.time * 2 + cx / 90 + cy / 70) * 8;
      ctx.beginPath(); ctx.moveTo(sx + 12 + wave, sy + 22); ctx.quadraticCurveTo(sx + 42 + wave, sy + 14, sx + 72 + wave, sy + 22); ctx.stroke();
    }
    if (water === "lava") {
      ctx.fillStyle = "rgba(255,210,90,0.8)";
      ctx.beginPath(); ctx.ellipse(sx + 40 + Math.sin(state.time * 3 + cx) * 10, sy + 26, 16, 5, 0, 0, 7); ctx.fill();
    }
  }
  // World edge: a cartographer's border frame.
  const [ex0, ey0] = P(0, 0), [ex1, ey1] = P(WORLD.w, WORLD.h);
  ctx.strokeStyle = "rgba(70,45,20,0.55)"; ctx.lineWidth = 6; ctx.strokeRect(ex0, ey0, ex1 - ex0, ey1 - ey0);
}

function drawRoads(ctx, P) {
  for (const pass of [[30, "#8a6b42"], [24, "#c9a86a"], [3, "rgba(255,244,214,0.75)"]]) {
    ctx.strokeStyle = pass[1]; ctx.lineWidth = pass[0] * VIEW.scale; ctx.lineCap = "round"; ctx.lineJoin = "round";
    if (pass[0] === 3) ctx.setLineDash([16, 20]); else ctx.setLineDash([]);
    for (const road of ROADS) {
      ctx.beginPath();
      road.forEach(([x, y], i) => { const [sx, sy] = P(x, y); i ? ctx.lineTo(sx, sy) : ctx.moveTo(sx, sy); });
      ctx.stroke();
    }
  }
  ctx.setLineDash([]);
}

function drawRoute(ctx, state, P, route) {
  if (!route || route.length < 2) return;
  ctx.save();
  ctx.strokeStyle = "#ffd60a"; ctx.lineWidth = 8; ctx.setLineDash([0.1, 20]); ctx.lineCap = "round";
  ctx.lineDashOffset = -state.time * 46;
  ctx.shadowColor = "rgba(0,0,0,0.45)"; ctx.shadowBlur = 4;
  ctx.beginPath();
  route.forEach((pt, i) => { const [sx, sy] = P(pt.x, pt.y, 4); i ? ctx.lineTo(sx, sy) : ctx.moveTo(sx, sy); });
  ctx.stroke();
  ctx.restore();
}

function drawPickups(ctx, state, P) {
  for (const pk of state.world.pickups) {
    if (pk.taken) continue;
    const [sx, sy] = P(pk.x, pk.y);
    if (sx < -40 || sx > VIEW.w + 40 || sy < -40 || sy > VIEW.h + 40) continue;
    const bob = Math.sin(state.time * 3 + pk.x) * 3;
    ctx.save(); ctx.translate(sx, sy + bob);
    if (pk.kind === "coin") { ctx.fillStyle = "#ffd60a"; ctx.strokeStyle = "#b8860b"; ctx.beginPath(); ctx.ellipse(0, 0, 8, 10, 0, 0, 7); ctx.fill(); ctx.stroke(); }
    else if (pk.kind === "cache") { ctx.fillStyle = "#7f5539"; ctx.fillRect(-14, -10, 28, 20); ctx.fillStyle = "#ffd60a"; ctx.fillRect(-3, -12, 6, 24); }
    else if (pk.kind === "potion") { ctx.fillStyle = "#ef476f"; ctx.beginPath(); ctx.arc(0, 2, 9, 0, 7); ctx.fill(); ctx.fillRect(-3, -14, 6, 8); }
    else if (pk.kind === "herb") { ctx.fillStyle = "#80ed99"; for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.ellipse(i * 7, -8, 5, 13, i * 0.5, 0, 7); ctx.fill(); } }
    else { ctx.fillStyle = "#f1fa8c"; ctx.fillRect(-13, -9, 26, 18); ctx.strokeStyle = "#c9a86a"; ctx.strokeRect(-13, -9, 26, 18); }
    ctx.restore();
  }
}

function collectActors(state, cam) {
  const list = [];
  const near = (x, y, m = 1250) => Math.abs(x - cam.x) < m && Math.abs(y - cam.y) < 1050;
  for (const m of state.world.mountains) if (near(m.x, m.y)) list.push({ y: m.y, draw: (c, P) => drawMountain(c, P, m) });
  for (const b of state.world.buildings) if (near(b.x, b.y)) list.push({ y: b.y, draw: (c, P) => drawBuilding(c, P, b) });
  for (const d of state.world.decor) if (near(d.x, d.y, 1150)) list.push({ y: d.y, draw: (c, P) => drawDecor(c, P, d, state) });
  for (const l of LANDMARKS) if (near(l.x, l.y, 1500)) list.push({ y: l.y, draw: (c, P) => drawLandmark(c, P, l, state) });
  for (const v of state.vehicles) if (state.vehicle !== v) list.push({ y: v.y, draw: (c, P) => drawVehicle(c, P, v, state, false) });
  for (const n of state.npcs) list.push({ y: n.y, draw: (c, P) => drawNpc(c, P, n, state) });
  for (const e of state.enemies) if (!e.dead && near(e.x, e.y, 1400)) list.push({ y: e.y, draw: (c, P) => drawEnemy(c, P, e, state) });
  list.push({ y: state.player.y + 150, draw: (c, P) => drawPlayer(c, P, state) });
  return list.sort((a, b) => a.y - b.y);
}

function shadow(ctx, sx, sy, rx) { ctx.fillStyle = "rgba(30,40,20,0.28)"; ctx.beginPath(); ctx.ellipse(sx, sy, rx, rx * 0.34, 0, 0, 7); ctx.fill(); }

function drawMountain(ctx, P, m) {
  const [sx, sy] = P(m.x, m.y), w = 150 * m.s, h = 165 * m.s;
  ctx.fillStyle = "#7d8aa0"; ctx.beginPath(); ctx.moveTo(sx - w / 2, sy); ctx.lineTo(sx, sy - h); ctx.lineTo(sx + w / 2, sy); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#5d6b82"; ctx.beginPath(); ctx.moveTo(sx, sy - h); ctx.lineTo(sx + w / 2, sy); ctx.lineTo(sx + w * 0.08, sy); ctx.closePath(); ctx.fill();
  if (m.snow) { ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.moveTo(sx - w * 0.17, sy - h * 0.72); ctx.lineTo(sx, sy - h); ctx.lineTo(sx + w * 0.17, sy - h * 0.72); ctx.lineTo(sx + w * 0.05, sy - h * 0.62); ctx.lineTo(sx - w * 0.06, sy - h * 0.68); ctx.closePath(); ctx.fill(); }
}

function drawBuilding(ctx, P, b) {
  const [sx, sy] = P(b.x, b.y), w = b.w * VIEW.scale, d = b.d * VIEW.scale * VIEW.squash, h = b.h;
  shadow(ctx, sx + 8, sy + d / 2, w * 0.62);
  ctx.fillStyle = shade(b.wall, 0.82); ctx.fillRect(sx - w / 2, sy - h, w, h + d / 2);
  ctx.fillStyle = b.wall; ctx.fillRect(sx - w / 2, sy - h, w * 0.72, h + d / 2);
  ctx.fillStyle = b.roof;
  ctx.beginPath(); ctx.moveTo(sx - w / 2 - 8, sy - h); ctx.lineTo(sx, sy - h - d * 0.85); ctx.lineTo(sx + w / 2 + 8, sy - h); ctx.closePath(); ctx.fill();
  ctx.fillStyle = shade(b.roof, 0.78);
  ctx.beginPath(); ctx.moveTo(sx, sy - h - d * 0.85); ctx.lineTo(sx + w / 2 + 8, sy - h); ctx.lineTo(sx + w / 2 + 8, sy - h + 7); ctx.lineTo(sx, sy - h - d * 0.85 + 7); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#5b3a24"; ctx.fillRect(sx - 9, sy - 26, 18, 30);
  ctx.fillStyle = "#ffe9a3"; ctx.fillRect(sx - w / 2 + 10, sy - h + 16, 14, 16); ctx.fillRect(sx + w / 2 - 26, sy - h + 16, 14, 16);
}

function drawDecor(ctx, P, d, state) {
  const [sx, sy] = P(d.x, d.y), s = d.s;
  ctx.save(); ctx.translate(sx, sy);
  if (d.kind === "tree" || d.kind === "pine" || d.kind === "palm") {
    shadow(ctx, 4, 2, 26 * s);
    ctx.fillStyle = "#6b4a2f"; ctx.fillRect(-4 * s, -34 * s, 8 * s, 36 * s);
    if (d.kind === "pine") { ctx.fillStyle = "#2d6a4f"; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-30 * s + i * 6 * s, -26 * s - i * 26 * s); ctx.lineTo(0, -78 * s - i * 24 * s); ctx.lineTo(30 * s - i * 6 * s, -26 * s - i * 26 * s); ctx.closePath(); ctx.fill(); } }
    else if (d.kind === "palm") { ctx.strokeStyle = "#2a9d5f"; ctx.lineWidth = 6 * s; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28; ctx.beginPath(); ctx.moveTo(0, -38 * s); ctx.quadraticCurveTo(Math.cos(a) * 30 * s, -58 * s, Math.cos(a) * 46 * s, -34 * s + Math.abs(Math.sin(a)) * 14 * s); ctx.stroke(); } }
    else { const greens = ["#3e8914", "#55a630", "#2d6a4f"]; for (let i = 0; i < 3; i++) { ctx.fillStyle = greens[i]; ctx.beginPath(); ctx.arc((i - 1) * 18 * s, (-52 - (i === 1 ? 16 : 0)) * s, 27 * s, 0, 7); ctx.fill(); } ctx.fillStyle = "rgba(255,120,120,0.9)"; ctx.beginPath(); ctx.arc(-14 * s, -58 * s, 4 * s, 0, 7); ctx.arc(16 * s, -48 * s, 4 * s, 0, 7); ctx.fill(); }
  } else if (d.kind === "cactus") { shadow(ctx, 3, 2, 16 * s); ctx.fillStyle = "#2a9d5f"; ctx.beginPath(); ctx.roundRect(-8 * s, -52 * s, 16 * s, 54 * s, 8 * s); ctx.fill(); ctx.beginPath(); ctx.roundRect(-24 * s, -38 * s, 12 * s, 24 * s, 6 * s); ctx.roundRect(13 * s, -44 * s, 12 * s, 28 * s, 6 * s); ctx.fill(); }
  else if (d.kind === "crystal") { ctx.fillStyle = "#8fd8ff"; ctx.beginPath(); ctx.moveTo(-12 * s, 0); ctx.lineTo(0, -52 * s); ctx.lineTo(13 * s, 0); ctx.closePath(); ctx.fill(); ctx.fillStyle = "#d6f4ff"; ctx.beginPath(); ctx.moveTo(0, -52 * s); ctx.lineTo(13 * s, 0); ctx.lineTo(2 * s, 0); ctx.closePath(); ctx.fill(); }
  else if (d.kind === "rock" || d.kind === "basalt" || d.kind === "emberrock") { shadow(ctx, 3, 2, 20 * s); ctx.fillStyle = d.kind === "rock" ? "#8d99ae" : "#4a3a36"; ctx.beginPath(); ctx.moveTo(-22 * s, 0); ctx.lineTo(-10 * s, -30 * s); ctx.lineTo(12 * s, -38 * s); ctx.lineTo(24 * s, 0); ctx.closePath(); ctx.fill(); if (d.kind === "emberrock") { ctx.fillStyle = "#ff7b33"; ctx.beginPath(); ctx.arc(2 * s, -16 * s, 6 * s, 0, 7); ctx.fill(); } }
  else if (d.kind === "flowers") { const cols = ["#ff8fab", "#ffd60a", "#ffffff", "#c77dff"]; for (let i = 0; i < 6; i++) { ctx.fillStyle = cols[i % 4]; ctx.beginPath(); ctx.arc((Math.sin(i * 7 + d.hue * 9) * 20) * s, (Math.cos(i * 5) * 8) * s, 4.5 * s, 0, 7); ctx.fill(); } }
  else if (d.kind === "bush" || d.kind === "ashbush") { ctx.fillStyle = d.kind === "bush" ? "#40916c" : "#6c5849"; ctx.beginPath(); ctx.arc(-12 * s, -10 * s, 16 * s, 0, 7); ctx.arc(12 * s, -12 * s, 18 * s, 0, 7); ctx.arc(0, -22 * s, 17 * s, 0, 7); ctx.fill(); }
  else { ctx.strokeStyle = d.kind === "dunegrass" ? "#c98a3d" : "#5da24a"; ctx.lineWidth = 3; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 6 * s, 0); ctx.quadraticCurveTo(i * 8 * s, -16 * s, i * 11 * s, -24 * s); ctx.stroke(); } }
  ctx.restore();
}

function drawLandmark(ctx, P, l, state) {
  const [sx, sy] = P(l.x, l.y);
  ctx.save(); ctx.translate(sx, sy);
  // Beacon pillar so landmarks pull the eye from across the map.
  const beam = ctx.createLinearGradient(0, -260, 0, 0);
  beam.addColorStop(0, "rgba(255,214,10,0)"); beam.addColorStop(1, "rgba(255,214,10,0.30)");
  ctx.fillStyle = beam; ctx.fillRect(-7, -260, 14, 260);
  shadow(ctx, 8, 4, 54);
  if (l.kind === "tower" || l.kind === "lighthouse") {
    const h = l.kind === "tower" ? 210 : 190;
    for (let i = 0; i < 5; i++) { ctx.fillStyle = i % 2 ? "#f4f1de" : (l.kind === "tower" ? "#bc6c25" : "#e63946"); ctx.fillRect(-26 + i * 2, -h + i * (h / 5), 52 - i * 4, h / 5); }
    ctx.fillStyle = "#283618"; ctx.beginPath(); ctx.moveTo(-34, -h); ctx.lineTo(0, -h - 52); ctx.lineTo(34, -h); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffe9a3"; ctx.beginPath(); ctx.arc(0, -h + 26, 15, 0, 7); ctx.fill();
    ctx.strokeStyle = "#283618"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -h + 26); ctx.lineTo(9, -h + 18); ctx.moveTo(0, -h + 26); ctx.lineTo(-4, -h + 36); ctx.stroke();
    if (l.kind === "lighthouse") { ctx.fillStyle = "rgba(255,240,170,0.35)"; ctx.beginPath(); const a = state.time * 0.7; ctx.moveTo(0, -h + 26); ctx.lineTo(Math.cos(a) * 240, -h + 26 + Math.sin(a) * 60 - 26); ctx.lineTo(Math.cos(a) * 240, -h + 26 + Math.sin(a) * 60 + 26); ctx.closePath(); ctx.fill(); }
  } else if (l.kind === "windmill") {
    ctx.fillStyle = "#e8d5b5"; ctx.beginPath(); ctx.moveTo(-30, 0); ctx.lineTo(-16, -130); ctx.lineTo(16, -130); ctx.lineTo(30, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#b54434"; ctx.beginPath(); ctx.moveTo(-24, -130); ctx.lineTo(0, -168); ctx.lineTo(24, -130); ctx.closePath(); ctx.fill();
    ctx.save(); ctx.translate(0, -118); ctx.rotate(state.time * 0.9);
    ctx.fillStyle = "#f7ead7"; for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(12, -78); ctx.lineTo(30, -78); ctx.lineTo(8, 0); ctx.closePath(); ctx.fill(); }
    ctx.restore();
  } else if (l.kind === "tree") {
    ctx.fillStyle = "#5b3a24"; ctx.fillRect(-16, -110, 32, 112);
    for (const [ox, oy, r, c] of [[-62, -140, 58, "#2d6a4f"], [62, -140, 58, "#40916c"], [0, -196, 72, "#55a630"], [-34, -104, 44, "#74c69d"], [38, -104, 44, "#95d5b2"]]) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(ox, oy, r, 0, 7); ctx.fill(); }
    ctx.fillStyle = "#ffd60a"; for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(Math.sin(i * 4.1) * 76, -150 + Math.cos(i * 3.3) * 48, 5, 0, 7); ctx.fill(); }
  } else if (l.kind === "falls") {
    ctx.fillStyle = "#7d8aa0"; ctx.beginPath(); ctx.moveTo(-90, 0); ctx.lineTo(-46, -150); ctx.lineTo(52, -150); ctx.lineTo(92, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = l.id === "frozenfalls" ? "#caf0f8" : "#48cae4"; ctx.fillRect(-20, -150, 40, 150);
    ctx.strokeStyle = "rgba(255,255,255,0.8)"; ctx.lineWidth = 4;
    for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * 13, -148); ctx.lineTo(i * 13 + Math.sin(state.time * 4 + i) * 4, -6); ctx.stroke(); }
    ctx.fillStyle = "rgba(255,255,255,0.75)"; ctx.beginPath(); ctx.ellipse(0, 2, 58, 13, 0, 0, 7); ctx.fill();
  } else if (l.kind === "gate") {
    ctx.fillStyle = "#3d2b26"; ctx.fillRect(-86, -190, 36, 192); ctx.fillRect(50, -190, 36, 192); ctx.fillRect(-96, -224, 192, 42);
    ctx.fillStyle = "#ff7b33"; ctx.beginPath(); ctx.arc(0, -203, 17 + Math.sin(state.time * 4) * 3, 0, 7); ctx.fill();
    ctx.fillStyle = "rgba(255,123,51,0.5)"; ctx.fillRect(-50, -182, 100, 182);
    ctx.strokeStyle = "#ffd60a"; ctx.lineWidth = 4; ctx.strokeRect(-50, -182, 100, 182);
  } else if (l.kind === "shrine" || l.kind === "dome" || l.kind === "arch" || l.kind === "oasis" || l.kind === "harbor") {
    if (l.kind === "shrine") { for (const [ox, h] of [[-46, 92], [0, 150], [46, 92]]) { ctx.fillStyle = "#8fd8ff"; ctx.beginPath(); ctx.moveTo(ox - 22, 0); ctx.lineTo(ox, -h); ctx.lineTo(ox + 22, 0); ctx.closePath(); ctx.fill(); } ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(0, -64, 13 + Math.sin(state.time * 3) * 3, 0, 7); ctx.fill(); }
    if (l.kind === "dome") { ctx.fillStyle = "#e8d5b5"; ctx.fillRect(-58, -70, 116, 72); ctx.fillStyle = "#7209b7"; ctx.beginPath(); ctx.arc(0, -70, 58, Math.PI, 0); ctx.fill(); ctx.strokeStyle = "#ffd60a"; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(18, -112); ctx.lineTo(76, -162); ctx.stroke(); }
    if (l.kind === "arch") { ctx.strokeStyle = "#8d99ae"; ctx.lineWidth = 30; ctx.beginPath(); ctx.arc(0, 6, 82, Math.PI, 0); ctx.stroke(); ctx.strokeStyle = "#caf0f8"; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 6, 98, Math.PI, 0); ctx.stroke(); }
    if (l.kind === "oasis") { ctx.fillStyle = "#35a3cc"; ctx.beginPath(); ctx.ellipse(0, 0, 104, 40, 0, 0, 7); ctx.fill(); ctx.fillStyle = "#2a9d5f"; for (const ox of [-92, 92, -58, 62]) { ctx.fillRect(ox - 4, -74, 8, 76); ctx.beginPath(); ctx.ellipse(ox, -82, 34, 13, 0.4, 0, 7); ctx.fill(); } }
    if (l.kind === "harbor") { ctx.fillStyle = "#7f5539"; ctx.fillRect(-110, -8, 220, 20); for (let i = -4; i <= 4; i++) ctx.fillRect(i * 26 - 4, 8, 8, 30); ctx.strokeStyle = "#5b3a24"; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(56, -8); ctx.lineTo(56, -132); ctx.lineTo(128, -104); ctx.stroke(); ctx.fillStyle = "#e63946"; ctx.fillRect(112, -104, 34, 26); }
  }
  ctx.restore();
}

function drawLandmarkLabels(ctx, state, P) {
  ctx.save(); ctx.textAlign = "center";
  for (const l of LANDMARKS) {
    const [sx, sy] = P(l.x, l.y);
    if (sx < -80 || sx > VIEW.w + 80 || sy < 40 || sy > VIEW.h + 40) continue;
    const d = Math.hypot(l.x - state.player.x, l.y - state.player.y);
    if (d > 1050) continue;
    ctx.font = "700 17px system-ui, sans-serif";
    const w = ctx.measureText(l.name).width + 20;
    ctx.fillStyle = "rgba(24,32,24,0.72)"; ctx.beginPath(); ctx.roundRect(sx - w / 2, sy - 248, w, 26, 13); ctx.fill();
    ctx.fillStyle = "#ffe9a3"; ctx.fillText("◆ " + l.name, sx, sy - 230);
  }
  ctx.restore();
}

function drawQuestMarker(ctx, state, P) {
  const q = activeQuest(state), target = state.mode === "rush" && state.rush ? state.rush.gates[state.rush.index] : questTargetPos(q);
  if (!target) return;
  const [sx, sy] = P(target.x, target.y);
  const bob = Math.sin(state.time * 4) * 7;
  ctx.save();
  if (sx > 50 && sx < VIEW.w - 50 && sy > 90 && sy < VIEW.h - 40) {
    ctx.translate(sx, sy - 120 + bob);
    ctx.fillStyle = "#ffd60a"; ctx.strokeStyle = "#7f5539"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 26); ctx.lineTo(20, 0); ctx.lineTo(0, -30); ctx.lineTo(-20, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#283618"; ctx.font = "900 24px system-ui"; ctx.textAlign = "center"; ctx.fillText("!", 0, 8);
  }
  ctx.restore();
}

export function drawVehicle(ctx, P, v, state, ridden) {
  const [sx, sy] = P(v.x, v.y);
  ctx.save(); ctx.translate(sx, sy);
  shadow(ctx, 4, 8, 46);
  const flip = Math.cos(v.angle) < 0 ? -1 : 1;
  ctx.scale(flip, 1);
  if (v.kind === "sailcart") {
    ctx.fillStyle = "#7f5539"; ctx.beginPath(); ctx.roundRect(-42, -20, 84, 26, 9); ctx.fill();
    ctx.fillStyle = "#b54434"; ctx.fillRect(-42, -28, 84, 12);
    for (const ox of [-28, 28]) { ctx.fillStyle = "#283618"; ctx.beginPath(); ctx.arc(ox, 10, 15, 0, 7); ctx.fill(); ctx.fillStyle = "#e8d5b5"; ctx.beginPath(); ctx.arc(ox, 10, 6, 0, 7); ctx.fill(); }
    ctx.strokeStyle = "#5b3a24"; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-2, -24); ctx.lineTo(-2, -108); ctx.stroke();
    const billow = 16 + Math.sin(state.time * 3 + v.x) * 5 + Math.abs(v.speed || 0) / 28;
    ctx.fillStyle = "#fff3d6"; ctx.strokeStyle = "#b54434"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(2, -112); ctx.quadraticCurveTo(2 + billow + 40, -72, 2, -30); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = "#1d7874"; ctx.beginPath(); ctx.moveTo(4, -84); ctx.quadraticCurveTo(30, -70, 4, -52); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#e63946"; ctx.beginPath(); ctx.moveTo(-2, -108); ctx.lineTo(30, -98); ctx.lineTo(-2, -88); ctx.closePath(); ctx.fill();
  } else {
    ctx.fillStyle = "#7f5539"; ctx.beginPath(); ctx.moveTo(-52, -6); ctx.lineTo(52, -6); ctx.lineTo(34, 20); ctx.lineTo(-34, 20); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#2a9d8f"; ctx.fillRect(-52, -14, 104, 10);
    ctx.strokeStyle = "#5b3a24"; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(0, -104); ctx.stroke();
    ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.moveTo(3, -102); ctx.quadraticCurveTo(48, -66, 3, -24); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#4361ee"; ctx.beginPath(); ctx.moveTo(-3, -96); ctx.quadraticCurveTo(-38, -64, -3, -28); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.65)"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, 24, 58 + Math.sin(state.time * 4) * 7, 10, 0, 0, 7); ctx.stroke();
  }
  if (!ridden) {
    ctx.fillStyle = "rgba(24,32,24,0.75)"; ctx.beginPath(); ctx.roundRect(-52, -142, 104, 24, 12); ctx.fill();
    ctx.fillStyle = "#ffffff"; ctx.font = "700 15px system-ui"; ctx.textAlign = "center"; ctx.fillText(v.name + " · E", 0, -125);
  }
  ctx.restore();
}

function drawCharacter(ctx, x, y, opts) {
  const { cloak, hood, skin, face = 0, walk = 0, scale = 1, swing = 0 } = opts;
  ctx.save(); ctx.translate(x, y); ctx.scale(scale * (Math.cos(face) < -0.2 ? -1 : 1), scale);
  shadow(ctx, 3, 3, 22);
  const bob = Math.abs(Math.sin(walk)) * 4, leg = Math.sin(walk) * 11;
  ctx.strokeStyle = "#3d2b26"; ctx.lineWidth = 8; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-5, -24 - bob); ctx.lineTo(-5 + leg, -2); ctx.moveTo(7, -24 - bob); ctx.lineTo(7 - leg, -2); ctx.stroke();
  ctx.fillStyle = cloak;
  ctx.beginPath(); ctx.moveTo(-17, -58 - bob); ctx.quadraticCurveTo(0, -70 - bob, 18, -58 - bob); ctx.lineTo(22, -18 - bob); ctx.quadraticCurveTo(0, -8 - bob, -20, -18 - bob); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#ffd60a"; ctx.fillRect(-15, -36 - bob, 31, 7);
  ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(2, -72 - bob, 14, 0, 7); ctx.fill();
  ctx.fillStyle = hood; ctx.beginPath(); ctx.arc(0, -76 - bob, 17, Math.PI * 0.95, Math.PI * 2.05); ctx.lineTo(16, -62 - bob); ctx.quadraticCurveTo(0, -70 - bob, -16, -62 - bob); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#283618"; ctx.beginPath(); ctx.arc(8, -72 - bob, 2.6, 0, 7); ctx.fill();
  ctx.strokeStyle = "#e63946"; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(-8, -60 - bob); ctx.quadraticCurveTo(-30, -52 - bob + Math.sin(walk * 1.4) * 5, -38, -36 - bob); ctx.stroke();
  if (swing > 0) {
    const a = -1.7 + (0.32 - swing) / 0.32 * 2.5;
    ctx.save(); ctx.translate(14, -48 - bob); ctx.rotate(a);
    ctx.strokeStyle = "rgba(255,240,180,0.85)"; ctx.lineWidth = 15; ctx.beginPath(); ctx.arc(0, 0, 52, -0.5, 0.55); ctx.stroke();
    ctx.strokeStyle = "#dfe7ef"; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(58, 0); ctx.stroke();
    ctx.strokeStyle = "#7f5539"; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(10, 0); ctx.stroke();
    ctx.restore();
  } else {
    ctx.strokeStyle = "#dfe7ef"; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(17, -42 - bob); ctx.lineTo(38, -18 - bob); ctx.stroke();
  }
  ctx.restore();
}

function drawPlayer(ctx, P, state) {
  const p = state.player;
  if (state.vehicle) {
    drawVehicle(ctx, P, state.vehicle, state, true);
    const [sx, sy] = P(p.x, p.y);
    drawCharacter(ctx, sx - 6, sy - 18, { cloak: "#1d7874", hood: "#14524f", skin: "#f2c49b", face: p.face, walk: state.time * 2, scale: 0.92 });
    return;
  }
  const [sx, sy] = P(p.x, p.y);
  const moving = Math.abs(Math.sin(state.time * 9)) > 0.1;
  drawCharacter(ctx, sx, sy, { cloak: p.hurt > 0 ? "#e63946" : "#1d7874", hood: "#14524f", skin: "#f2c49b", face: p.face, walk: state.time * 10, swing: p.swing });
  ctx.fillStyle = "rgba(24,32,24,0.78)"; ctx.beginPath(); ctx.roundRect(sx - 62, sy - 128, 124, 25, 12); ctx.fill();
  ctx.fillStyle = "#ffe9a3"; ctx.font = "800 16px system-ui"; ctx.textAlign = "center";
  ctx.fillText("You · Lv " + p.level + " Cartographer", sx, sy - 111);
}

function drawNpc(ctx, P, n, state) {
  const [sx, sy] = P(n.x, n.y);
  if (sx < -60 || sx > VIEW.w + 60 || sy < -60 || sy > VIEW.h + 60) return;
  drawCharacter(ctx, sx, sy, { cloak: n.color, hood: shade(n.color.startsWith("#") ? n.color : "#888888", 0.75), skin: "#e8b58c", face: Math.sin(state.time + n.x) * 0.6, walk: state.time * 2 + n.x, scale: 0.94 });
  if (Math.hypot(n.x - state.player.x, n.y - state.player.y) > 680) return;
  ctx.fillStyle = "rgba(24,32,24,0.78)"; ctx.font = "700 15px system-ui"; ctx.textAlign = "center";
  const w = ctx.measureText(n.name).width + 18;
  ctx.beginPath(); ctx.roundRect(sx - w / 2, sy - 122, w, 24, 12); ctx.fill();
  ctx.fillStyle = "#ffffff"; ctx.fillText(n.name, sx, sy - 105);
  ctx.fillStyle = "#ffd60a"; ctx.beginPath(); ctx.arc(sx + w / 2 - 4, sy - 122, 10, 0, 7); ctx.fill();
  ctx.fillStyle = "#283618"; ctx.font = "900 14px system-ui"; ctx.fillText("?", sx + w / 2 - 4, sy - 117);
}

function drawEnemy(ctx, P, e, state) {
  const [sx, sy] = P(e.x, e.y);
  const boss = e.type === "warden";
  if (boss && e.slamming > 0) {
    ctx.strokeStyle = "rgba(255,60,40,0.9)"; ctx.lineWidth = 5; ctx.setLineDash([12, 9]);
    const [tx, ty] = P(e.slamX, e.slamY);
    ctx.beginPath(); ctx.ellipse(tx, ty, 150 * VIEW.scale, 150 * VIEW.scale * VIEW.squash, 0, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = "rgba(255,60,40,0.16)"; ctx.beginPath(); ctx.ellipse(tx, ty, 150 * VIEW.scale, 150 * VIEW.scale * VIEW.squash, 0, 0, 7); ctx.fill();
  }
  ctx.save(); ctx.translate(sx, sy);
  const s = boss ? 1.9 : 0.78;
  shadow(ctx, 4, 4, 30 * s);
  const bob = Math.sin(state.time * 6 + e.phase) * 4;
  ctx.translate(0, bob);
  const body = e.flash > 0 ? "#ffffff" : { thorn: "#57cc5e", jackal: "#c98a3d", wisp: "#8fd8ff", imp: "#ff7b33", warden: "#8c2f26" }[e.type];
  if (e.type === "jackal") {
    ctx.fillStyle = body; ctx.beginPath(); ctx.ellipse(0, -26, 36, 20, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(36, -42, 17, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(26, -56); ctx.lineTo(32, -76); ctx.lineTo(40, -56); ctx.moveTo(42, -56); ctx.lineTo(50, -74); ctx.lineTo(54, -52); ctx.fill();
    ctx.strokeStyle = body; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(-34, -30); ctx.quadraticCurveTo(-58, -46, -52, -18); ctx.stroke();
    ctx.lineWidth = 7; for (const ox of [-22, 20]) { ctx.beginPath(); ctx.moveTo(ox, -14); ctx.lineTo(ox + Math.sin(state.time * 10 + ox) * 8, 2); ctx.stroke(); }
  } else if (e.type === "wisp") {
    ctx.fillStyle = "rgba(143,216,255,0.85)"; ctx.beginPath(); ctx.arc(0, -44, 27, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-24, -30); ctx.quadraticCurveTo(-12, -4, 0, -24); ctx.quadraticCurveTo(12, -2, 24, -30); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(-8, -50, 5, 0, 7); ctx.arc(10, -50, 5, 0, 7); ctx.fill();
  } else {
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.ellipse(0, -42 * s, 30 * s, 40 * s, 0, 0, 7); ctx.fill();
    if (e.type === "thorn") { ctx.fillStyle = "#2d6a4f"; for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 24, -44 + Math.sin(a) * 34); ctx.lineTo(Math.cos(a) * 46, -44 + Math.sin(a) * 56); ctx.lineTo(Math.cos(a + 0.4) * 24, -44 + Math.sin(a + 0.4) * 34); ctx.closePath(); ctx.fill(); } }
    if (e.type === "imp" || boss) {
      ctx.fillStyle = "#ffd60a";
      ctx.beginPath(); ctx.moveTo(-24 * s, -76 * s); ctx.quadraticCurveTo(-44 * s, -104 * s, -18 * s, -92 * s); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(24 * s, -76 * s); ctx.quadraticCurveTo(44 * s, -104 * s, 18 * s, -92 * s); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(60,30,26,0.9)";
      ctx.beginPath(); ctx.ellipse(-38 * s, -46 * s, 22 * s, 11 * s, -0.6, 0, 7); ctx.ellipse(38 * s, -46 * s, 22 * s, 11 * s, 0.6, 0, 7); ctx.fill();
    }
    if (boss) { ctx.fillStyle = "#ff7b33"; ctx.beginPath(); ctx.arc(0, -44 * s, 17 * s, 0, 7); ctx.fill(); ctx.strokeStyle = "#ffd60a"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-24 * s, -70 * s); ctx.lineTo(0, -30 * s); ctx.lineTo(22 * s, -66 * s); ctx.stroke(); }
  }
  ctx.fillStyle = "#1b1b1b"; ctx.beginPath(); ctx.arc(-9 * s, -52 * s, 4 * s, 0, 7); ctx.arc(10 * s, -52 * s, 4 * s, 0, 7); ctx.fill();
  ctx.fillStyle = "#ffffff"; for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(i * 11 * s - 4 * s, -36 * s); ctx.lineTo(i * 11 * s, -26 * s); ctx.lineTo(i * 11 * s + 4 * s, -36 * s); ctx.closePath(); ctx.fill(); }
  ctx.restore();
  // Name + health bar (nearby enemies only, to keep the frame readable)
  if (!boss && Math.hypot(e.x - state.player.x, e.y - state.player.y) > 620) return;
  const w = boss ? 190 : 104, top = sy - (boss ? 238 : 108);
  ctx.fillStyle = "rgba(24,32,24,0.78)"; ctx.beginPath(); ctx.roundRect(sx - w / 2, top, w, 34, 9); ctx.fill();
  ctx.fillStyle = "#ffffff"; ctx.font = `800 ${boss ? 17 : 14}px system-ui`; ctx.textAlign = "center";
  ctx.fillText(e.name + (boss ? " · Phase " + e.bossPhase : ""), sx, top + 16);
  ctx.fillStyle = "#3a3a3a"; ctx.fillRect(sx - w / 2 + 8, top + 22, w - 16, 7);
  ctx.fillStyle = "#ef476f"; ctx.fillRect(sx - w / 2 + 8, top + 22, (w - 16) * Math.max(0, e.hp / e.maxHp), 7);
}

function drawDayNightTint(ctx, state) {
  const t = state.dayT; // 0 dawn, .25 noon, .5 dusk, .75 midnight
  let alpha = 0, color = "20,30,80";
  if (t > 0.42 && t < 0.62) { alpha = (t - 0.42) / 0.2 * 0.34; color = "90,40,90"; }
  else if (t >= 0.62 && t < 0.9) alpha = 0.34;
  else if (t >= 0.9) alpha = 0.34 * (1 - (t - 0.9) / 0.1);
  if (alpha > 0.01) { ctx.fillStyle = `rgba(${color},${alpha})`; ctx.fillRect(0, 0, VIEW.w, VIEW.h); }
  const vig = ctx.createRadialGradient(VIEW.w / 2, VIEW.h / 2, 380, VIEW.w / 2, VIEW.h / 2, 820);
  vig.addColorStop(0, "rgba(0,0,0,0)"); vig.addColorStop(1, "rgba(10,20,16,0.30)");
  ctx.fillStyle = vig; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
}
export { REGIONS };
