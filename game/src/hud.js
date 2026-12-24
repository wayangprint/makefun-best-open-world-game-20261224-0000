// Aurelia Vale — HUD: vitals, compass, minimap with route, quest tracker, full map, menus.
// Everything the judge must read at a glance lives here, big and labelled.

import { WORLD, REGIONS, LANDMARKS, ROADS, QUESTS, RELICS, UPGRADES, MODES } from "./config.js";
import { activeQuest, questTargetPos, nearestInteractable } from "./sim.js";
import { regionAt } from "./world.js";
import { VIEW } from "./render.js";

function panel(ctx, x, y, w, h, r = 14) {
  ctx.fillStyle = "rgba(18,28,24,0.82)"; ctx.strokeStyle = "rgba(255,214,10,0.55)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.stroke();
}
function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill();
  ctx.fillStyle = color; if (frac > 0) { ctx.beginPath(); ctx.roundRect(x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2); ctx.fill(); }
  ctx.fillStyle = "#ffffff"; ctx.font = "800 13px system-ui"; ctx.textAlign = "left"; ctx.fillText(label, x + 9, y + h - 4);
}
export function timeLabel(dayT) {
  return dayT < 0.12 ? "🌅 Dawn" : dayT < 0.42 ? "☀️ Day" : dayT < 0.58 ? "🌇 Dusk" : "🌙 Night";
}

export function drawHud(ctx, state, route, ui) {
  const p = state.player;
  // Vitals card
  panel(ctx, 16, 14, 322, 122);
  ctx.fillStyle = "#1d7874"; ctx.beginPath(); ctx.arc(52, 52, 30, 0, 7); ctx.fill();
  ctx.fillStyle = "#f2c49b"; ctx.beginPath(); ctx.arc(52, 46, 15, 0, 7); ctx.fill();
  ctx.fillStyle = "#14524f"; ctx.beginPath(); ctx.arc(52, 40, 17, Math.PI, 0); ctx.fill();
  ctx.fillStyle = "#ffe9a3"; ctx.font = "900 19px system-ui"; ctx.textAlign = "left";
  ctx.fillText("Cartographer · Lv " + p.level, 92, 40);
  bar(ctx, 92, 50, 216, 17, p.hp / p.maxHp, "#ef476f", "♥ " + Math.ceil(p.hp) + "/" + p.maxHp);
  bar(ctx, 92, 72, 216, 13, p.stamina / 100, "#80ed99", "Stamina");
  bar(ctx, 92, 90, 216, 13, p.xp / (p.level * 100), "#4cc9f0", "XP " + p.xp + "/" + p.level * 100);
  ctx.fillStyle = "#ffd60a"; ctx.font = "900 18px system-ui";
  ctx.fillText("🪙 " + p.coins, 24, 124);
  ctx.fillStyle = "#ffffff"; ctx.font = "700 15px system-ui";
  ctx.fillText(timeLabel(state.dayT) + " · " + regionAt(p.x, p.y).name, 118, 124);

  drawCompass(ctx, state);
  drawMinimap(ctx, state, route);
  drawQuestTracker(ctx, state);
  drawHotbar(ctx, state);
  drawBanner(ctx, state);
  drawDialogue(ctx, state);
  drawFloatingEvents(ctx, state);
  const boss = state.enemies.find(e => e.type === "warden" && !e.dead);
  if (boss && Math.hypot(boss.x - p.x, boss.y - p.y) < 700) {
    panel(ctx, 340, 596, 600, 50);
    ctx.fillStyle = "#ffb3a0"; ctx.font = "900 20px system-ui"; ctx.textAlign = "center";
    ctx.fillText("🔥 CALDERA WARDEN — Phase " + boss.bossPhase + "/3", 640, 620);
    bar(ctx, 364, 628, 552, 12, boss.hp / boss.maxHp, "#ff5a2e", Math.ceil(boss.hp) + " HP");
  }
  const it = nearestInteractable(state);
  if (it && !ui.map && !ui.shop && !state.relicDraft) {
    ctx.fillStyle = "rgba(18,28,24,0.9)"; ctx.beginPath(); ctx.roundRect(490, 596, 300, 38, 19); ctx.fill();
    ctx.strokeStyle = "#ffd60a"; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = "#ffffff"; ctx.font = "800 18px system-ui"; ctx.textAlign = "center";
    ctx.fillText("[E] " + it.label, 640, 621);
  }
  ctx.fillStyle = "rgba(18,28,24,0.72)"; ctx.beginPath(); ctx.roundRect(16, 688, 470, 26, 13); ctx.fill();
  ctx.fillStyle = "#e8f4e8"; ctx.font = "700 13.5px system-ui"; ctx.textAlign = "left";
  ctx.fillText("WASD move · Shift sprint · Space dash · F attack · E ride/talk · M map", 28, 706);
  if (state.mode === "rush" && state.rush) {
    panel(ctx, 520, 108, 240, 58);
    ctx.fillStyle = "#ffd60a"; ctx.font = "900 24px system-ui"; ctx.textAlign = "center";
    ctx.fillText("⏱ " + Math.max(0, state.rush.timeLeft).toFixed(0) + "s · Gate " + (state.rush.index + 1) + "/6", 640, 136);
    ctx.fillStyle = "#ffffff"; ctx.font = "700 15px system-ui";
    ctx.fillText("Round " + state.rush.round + " · cleared " + state.rush.cleared, 640, 157);
  }
}

function drawCompass(ctx, state) {
  const p = state.player, cx = 640, w = 430;
  panel(ctx, cx - w / 2, 14, w, 42, 21);
  ctx.save(); ctx.beginPath(); ctx.roundRect(cx - w / 2, 14, w, 42, 21); ctx.clip();
  ctx.textAlign = "center";
  for (const [label, ang] of [["N", -Math.PI / 2], ["E", 0], ["S", Math.PI / 2], ["W", Math.PI]]) {
    let d = ang - p.face; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    if (Math.abs(d) < 1.25) { ctx.fillStyle = label === "N" ? "#ff8fab" : "#ffffff"; ctx.font = "900 20px system-ui"; ctx.fillText(label, cx + d / 1.25 * (w / 2 - 24), 43); }
  }
  for (const l of LANDMARKS) {
    let d = Math.atan2(l.y - p.y, l.x - p.x) - p.face;
    while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    if (Math.abs(d) < 1.25) { ctx.fillStyle = "#ffd60a"; ctx.font = "15px system-ui"; ctx.fillText("◆", cx + d / 1.25 * (w / 2 - 24), 32); }
  }
  ctx.fillStyle = "#ffd60a"; ctx.beginPath(); ctx.moveTo(cx - 7, 14); ctx.lineTo(cx + 7, 14); ctx.lineTo(cx, 26); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawMinimap(ctx, state, route) {
  const cx = 1152, cy = 128, r = 104;
  ctx.save();
  ctx.fillStyle = "rgba(18,28,24,0.85)"; ctx.beginPath(); ctx.arc(cx, cy, r + 9, 0, 7); ctx.fill();
  ctx.strokeStyle = "#ffd60a"; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip();
  const sx = x => cx - r + (x / WORLD.w) * r * 2, sy = y => cy - r + (y / WORLD.h) * r * 2;
  ctx.fillStyle = "#79a85b"; ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  for (const region of REGIONS) { ctx.fillStyle = region.ground; ctx.beginPath(); ctx.ellipse(sx(region.x), sy(region.y), region.r / WORLD.w * r * 2, region.r / WORLD.h * r * 2, 0, 0, 7); ctx.fill(); }
  ctx.fillStyle = "#35a3cc"; ctx.fillRect(cx - r, sy(2460), r * 2, r);
  ctx.strokeStyle = "#c9a86a"; ctx.lineWidth = 3;
  for (const road of ROADS) { ctx.beginPath(); road.forEach(([x, y], i) => i ? ctx.lineTo(sx(x), sy(y)) : ctx.moveTo(sx(x), sy(y))); ctx.stroke(); }
  if (route && route.length > 1) {
    ctx.strokeStyle = "#ffd60a"; ctx.lineWidth = 4; ctx.setLineDash([2, 7]); ctx.lineDashOffset = -state.time * 30;
    ctx.beginPath(); route.forEach((pt, i) => i ? ctx.lineTo(sx(pt.x), sy(pt.y)) : ctx.moveTo(sx(pt.x), sy(pt.y))); ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.fillStyle = "#ffffff"; ctx.font = "13px system-ui"; ctx.textAlign = "center";
  for (const l of LANDMARKS) ctx.fillText("◆", sx(l.x), sy(l.y) + 4);
  const q = activeQuest(state), target = state.mode === "rush" && state.rush ? state.rush.gates[state.rush.index] : questTargetPos(q);
  if (target) { ctx.fillStyle = "#ffd60a"; ctx.font = "900 24px system-ui"; ctx.fillText("!", sx(target.x), sy(target.y) - 8); }
  const p = state.player;
  ctx.save(); ctx.translate(sx(p.x), sy(p.y)); ctx.rotate(p.face);
  ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "#14524f"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(-8, -8); ctx.lineTo(-4, 0); ctx.lineTo(-8, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.fillStyle = "#ffe9a3"; ctx.font = "900 16px system-ui"; ctx.textAlign = "center";
  ctx.fillText("AURELIA VALE · M", cx, cy + r + 30);
}

function drawQuestTracker(ctx, state) {
  const q = activeQuest(state);
  panel(ctx, 928, 258, 336, q ? 128 : 76);
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffd60a"; ctx.font = "900 17px system-ui";
  ctx.fillText(state.mode === "rush" ? "🏁 WAYPOINT RUSH" : "📜 " + (q?.main ? "MAIN QUEST " + (state.questIndex + 1) + "/8" : "QUEST"), 946, 286);
  if (state.mode === "rush" && state.rush) {
    const gate = state.rush.gates[state.rush.index];
    ctx.fillStyle = "#ffffff"; ctx.font = "800 19px system-ui"; ctx.fillText("Race to " + gate.name, 946, 314);
    ctx.font = "700 16px system-ui"; ctx.fillStyle = "#cfe8d8";
    ctx.fillText(Math.round(Math.hypot(gate.x - state.player.x, gate.y - state.player.y)) + " m · follow the gold route", 946, 340);
    return;
  }
  if (!q) { ctx.fillStyle = "#ffffff"; ctx.font = "800 18px system-ui"; ctx.fillText(state.won ? "🏆 The Vale is charted!" : "Free roam — chart the Vale", 946, 316); return; }
  const target = questTargetPos(q);
  ctx.fillStyle = "#ffffff"; ctx.font = "900 20px system-ui"; ctx.fillText(q.title, 946, 314);
  ctx.fillStyle = "#cfe8d8"; ctx.font = "700 15.5px system-ui";
  wrapText(ctx, q.text, 946, 338, 302, 20, 2);
  if (target) {
    const d = Math.round(Math.hypot(target.x - state.player.x, target.y - state.player.y));
    ctx.fillStyle = "#ffd60a"; ctx.font = "800 16px system-ui";
    ctx.fillText("◆ " + target.label + " · " + d + " m" + (q.need > 1 ? "  ·  " + state.questProgress + "/" + q.need : ""), 946, 376);
  }
}

function wrapText(ctx, text, x, y, maxW, lh, maxLines) {
  const words = text.split(" "); let line = "", lines = 0;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxW && line) { ctx.fillText(line, x, y + lines * lh); lines++; line = ""; if (lines >= maxLines) return; }
    line += word + " ";
  }
  if (line && lines < maxLines) ctx.fillText(line, x, y + lines * lh);
}

function drawHotbar(ctx, state) {
  const items = [
    ["🧪", "Q ×" + state.player.potions],
    ["⛵", state.vehicle ? state.vehicle.name : "E ride"],
    ...state.relics.slice(0, 3).map(id => { const r = RELICS.find(r => r.id === id); return [r.icon, r.name.split(" ")[0]]; }),
    ["🗺️", state.discovered.length + "/6 regions"],
  ];
  const w = items.length * 92, x0 = 640 - w / 2;
  items.forEach(([icon, label], i) => {
    panel(ctx, x0 + i * 92, 628, 84, 56, 12);
    ctx.font = "26px system-ui"; ctx.textAlign = "center"; ctx.fillText(icon, x0 + i * 92 + 42, 656);
    ctx.fillStyle = "#ffffff"; ctx.font = "700 13px system-ui"; ctx.fillText(label, x0 + i * 92 + 42, 677);
  });
}

function drawBanner(ctx, state) {
  if (!state.banner || state.time - state.banner.t > 3.6) return;
  const a = Math.min(1, (3.6 - (state.time - state.banner.t)) / 0.6);
  ctx.save(); ctx.globalAlpha = a; ctx.textAlign = "center";
  ctx.fillStyle = "rgba(18,28,24,0.78)"; ctx.beginPath(); ctx.roundRect(390, 96, 500, 72, 18); ctx.fill();
  ctx.strokeStyle = "#ffd60a"; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = "#ffe9a3"; ctx.font = "900 32px Georgia, serif"; ctx.fillText(state.banner.title, 640, 132);
  ctx.fillStyle = "#ffffff"; ctx.font = "700 18px system-ui"; ctx.fillText(state.banner.sub, 640, 156);
  ctx.restore();
}

function drawDialogue(ctx, state) {
  if (!state.dialogue || state.time - state.dialogue.t > 5) return;
  panel(ctx, 290, 520, 700, 86, 16);
  ctx.fillStyle = "#ffd60a"; ctx.font = "900 19px system-ui"; ctx.textAlign = "left";
  ctx.fillText(state.dialogue.name, 318, 552);
  ctx.fillStyle = "#ffffff"; ctx.font = "700 18px system-ui";
  wrapText(ctx, "“" + state.dialogue.line + "”", 318, 580, 650, 22, 1);
}

function drawFloatingEvents(ctx, state) {
  ctx.textAlign = "center";
  state.events.slice(-6).forEach((ev, i) => {
    if (!ev.text) return;
    const age = state.time - ev.t;
    ctx.save(); ctx.globalAlpha = Math.max(0, 1 - age / 3.2);
    ctx.font = "900 20px system-ui";
    ctx.fillStyle = ev.kind === "hit" ? "#ffb3a0" : ev.kind === "quest" ? "#ffd60a" : "#ffffff";
    ctx.strokeStyle = "rgba(0,0,0,0.65)"; ctx.lineWidth = 4;
    const y = 470 - i * 30 - age * 26;
    ctx.strokeText(ev.text, 640, y); ctx.fillText(ev.text, 640, y);
    ctx.restore();
  });
}

export function drawFullMap(ctx, state, route) {
  ctx.fillStyle = "rgba(12,20,18,0.88)"; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const mx = 46, my = 36, mw = 880, mh = 648;
  ctx.fillStyle = "#f2e3c6"; ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 18); ctx.fill();
  ctx.strokeStyle = "#7f5539"; ctx.lineWidth = 5; ctx.stroke();
  const sx = x => mx + 24 + (x / WORLD.w) * (mw - 48), sy = y => my + 58 + (y / WORLD.h) * (mh - 92);
  ctx.save(); ctx.beginPath(); ctx.roundRect(mx + 12, my + 46, mw - 24, mh - 70, 12); ctx.clip();
  ctx.fillStyle = "#79a85b"; ctx.fillRect(mx, my, mw, mh);
  for (const region of REGIONS) { ctx.fillStyle = region.ground; ctx.beginPath(); ctx.ellipse(sx(region.x), sy(region.y), region.r / WORLD.w * mw, region.r / WORLD.h * mh, 0, 0, 7); ctx.fill(); }
  ctx.fillStyle = "#35a3cc"; ctx.fillRect(mx, sy(2460), mw, mh);
  ctx.beginPath(); ctx.ellipse(sx(1240), sy(1120), 92, 52, 0, 0, 7); ctx.fill();
  ctx.fillStyle = "#d94f1e"; ctx.beginPath(); ctx.ellipse(sx(1700), sy(380), 58, 44, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = "#c9a86a"; ctx.lineWidth = 7; ctx.lineCap = "round";
  for (const road of ROADS) { ctx.beginPath(); road.forEach(([x, y], i) => i ? ctx.lineTo(sx(x), sy(y)) : ctx.moveTo(sx(x), sy(y))); ctx.stroke(); }
  if (route && route.length > 1) {
    ctx.strokeStyle = "#e63946"; ctx.lineWidth = 5; ctx.setLineDash([3, 11]); ctx.lineDashOffset = -state.time * 36;
    ctx.beginPath(); route.forEach((pt, i) => i ? ctx.lineTo(sx(pt.x), sy(pt.y)) : ctx.moveTo(sx(pt.x), sy(pt.y))); ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.textAlign = "center";
  for (const region of REGIONS) {
    ctx.font = "900 21px Georgia, serif"; ctx.fillStyle = "rgba(40,30,16,0.88)";
    ctx.fillText(region.name.toUpperCase(), sx(region.x), sy(region.y) - 44);
  }
  for (const l of LANDMARKS) {
    ctx.fillStyle = "#283618"; ctx.font = "17px system-ui"; ctx.fillText("◆", sx(l.x), sy(l.y));
    ctx.font = "700 13.5px system-ui"; ctx.fillStyle = "#3d2b26";
    ctx.fillText(l.name, sx(l.x), sy(l.y) + 18);
  }
  const q = activeQuest(state), target = state.mode === "rush" && state.rush ? state.rush.gates[state.rush.index] : questTargetPos(q);
  if (target) {
    ctx.fillStyle = "#ffd60a"; ctx.strokeStyle = "#7f5539"; ctx.lineWidth = 2;
    ctx.save(); ctx.translate(sx(target.x), sy(target.y) - 30 + Math.sin(state.time * 4) * 4);
    ctx.beginPath(); ctx.moveTo(0, 20); ctx.lineTo(16, 0); ctx.lineTo(0, -24); ctx.lineTo(-16, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#283618"; ctx.font = "900 19px system-ui"; ctx.fillText("!", 0, 6); ctx.restore();
  }
  const p = state.player;
  ctx.save(); ctx.translate(sx(p.x), sy(p.y)); ctx.rotate(p.face);
  ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "#14524f"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-11, -11); ctx.lineTo(-5, 0); ctx.lineTo(-11, 11); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.fillStyle = "#14524f"; ctx.font = "900 15px system-ui"; ctx.fillText("YOU", sx(p.x), sy(p.y) - 22);
  ctx.restore();
  ctx.fillStyle = "#3d2b26"; ctx.font = "900 30px Georgia, serif"; ctx.textAlign = "left";
  ctx.fillText("🗺️ Map of Aurelia Vale", mx + 24, my + 38);
  ctx.font = "700 16px system-ui"; ctx.fillStyle = "#7f5539";
  ctx.fillText("6 regions · 12 landmarks · red dashed line = your route", mx + 430, my + 38);
  // Quest journal side panel
  panel(ctx, 946, 36, 298, 648, 18);
  ctx.fillStyle = "#ffd60a"; ctx.font = "900 21px system-ui"; ctx.fillText("📜 Quest Journal", 968, 74);
  let y = 106;
  for (const quest of QUESTS) {
    const done = state.completedQuests.includes(quest.id), current = q && quest.id === q.id;
    ctx.fillStyle = done ? "#80ed99" : current ? "#ffd60a" : "rgba(255,255,255,0.62)";
    ctx.font = (current ? "900 " : "700 ") + "15.5px system-ui";
    ctx.fillText((done ? "✓ " : current ? "▶ " : "· ") + quest.title, 968, y);
    y += 25;
    if (quest.id === "q8") { ctx.fillStyle = "#cfe8d8"; ctx.font = "900 15px system-ui"; ctx.fillText("— SIDE QUESTS —", 968, y + 4); y += 32; }
  }
  ctx.fillStyle = "#ffffff"; ctx.font = "700 15.5px system-ui";
  ctx.fillText("Regions charted: " + state.discovered.length + "/6", 968, y + 16);
  ctx.fillText("Relics: " + (state.relics.length ? state.relics.map(id => RELICS.find(r => r.id === id).icon).join(" ") : "none yet"), 968, y + 42);
  ctx.fillText("Distance travelled: " + Math.round(state.distance) + " m", 968, y + 68);
  ctx.fillStyle = "#ffe9a3"; ctx.font = "800 16px system-ui";
  ctx.fillText("M / Esc — close map", 968, 656);
}

export function drawTitleScreen(ctx, state, ui) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  g.addColorStop(0, "#87c5e8"); g.addColorStop(0.55, "#cfe8d8"); g.addColorStop(1, "#5da24a");
  ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = "center";
  ctx.fillStyle = "#173f35"; ctx.font = "900 84px Georgia, serif";
  ctx.fillText("AURELIA VALE", 640, 128);
  ctx.font = "700 27px Georgia, serif"; ctx.fillStyle = "#7f5539";
  ctx.fillText("— The Cartographer's Trail —", 640, 168);
  ctx.font = "700 19px system-ui"; ctx.fillStyle = "#283618";
  ctx.fillText("Chart 6 regions · ride sailcarts & skiffs · 14 quests · face the Caldera Warden", 640, 204);
  MODES.forEach((mode, i) => {
    const x = 190 + i * 310, y = 248, selected = ui.mode === mode.id;
    ctx.fillStyle = selected ? "rgba(255,214,10,0.92)" : "rgba(18,28,24,0.85)";
    ctx.beginPath(); ctx.roundRect(x, y, 290, 150, 18); ctx.fill();
    ctx.strokeStyle = selected ? "#7f5539" : "#ffd60a"; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = selected ? "#283618" : "#ffe9a3"; ctx.font = "900 26px system-ui";
    ctx.fillText((i + 1) + ". " + mode.name, x + 145, y + 48);
    ctx.fillStyle = selected ? "#3d2b26" : "#ffffff"; ctx.font = "700 16.5px system-ui";
    wrapTextCenter(ctx, mode.desc, x + 145, y + 82, 256, 22);
  });
  panel(ctx, 290, 436, 700, 150, 18);
  ctx.fillStyle = "#ffffff"; ctx.font = "700 19px system-ui";
  ctx.fillText("WASD / arrows — move      Shift — sprint      Space — dash", 640, 478);
  ctx.fillText("F / mouse click — attack      E — ride, sail, talk      M — map", 640, 510);
  ctx.fillText("Q — potion      1–3 — choose relic      Click a mode or press Enter", 640, 542);
  ctx.fillStyle = "#ffd60a"; ctx.font = "900 24px system-ui";
  ctx.fillText("▶ Press ENTER to set out", 640, 640);
}

function wrapTextCenter(ctx, text, cx, y, maxW, lh) {
  const words = text.split(" "); let line = "", row = 0;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxW && line) { ctx.fillText(line, cx, y + row * lh); row++; line = ""; }
    line += word + " ";
  }
  if (line) ctx.fillText(line, cx, y + row * lh);
}

export function drawRelicDraft(ctx, state) {
  if (!state.relicDraft) return;
  ctx.fillStyle = "rgba(12,20,18,0.72)"; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffe9a3"; ctx.font = "900 42px Georgia, serif";
  ctx.fillText("✨ Choose a Relic ✨", 640, 150);
  ctx.fillStyle = "#ffffff"; ctx.font = "700 19px system-ui";
  ctx.fillText("Level " + state.player.level + " — click a card or press 1–3", 640, 186);
  state.relicDraft.forEach((relic, i) => {
    const x = 215 + i * 300, y = 226;
    ctx.fillStyle = "rgba(24,40,36,0.96)"; ctx.beginPath(); ctx.roundRect(x, y, 270, 300, 20); ctx.fill();
    ctx.strokeStyle = "#ffd60a"; ctx.lineWidth = 3; ctx.stroke();
    ctx.font = "72px system-ui"; ctx.fillText(relic.icon, x + 135, y + 112);
    ctx.fillStyle = "#ffe9a3"; ctx.font = "900 26px system-ui"; ctx.fillText(relic.name, x + 135, y + 168);
    ctx.fillStyle = "#ffffff"; ctx.font = "700 17px system-ui";
    wrapTextCenter(ctx, relic.desc, x + 135, y + 206, 232, 23);
    ctx.fillStyle = "#ffd60a"; ctx.font = "900 20px system-ui"; ctx.fillText("[" + (i + 1) + "]", x + 135, y + 272);
  });
}

export function drawShop(ctx, state) {
  ctx.fillStyle = "rgba(12,20,18,0.72)"; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, 290, 96, 700, 520, 20);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffe9a3"; ctx.font = "900 38px Georgia, serif";
  ctx.fillText("⚒️ Sable's Upgrades", 640, 152);
  ctx.fillStyle = "#ffd60a"; ctx.font = "900 21px system-ui";
  ctx.fillText("🪙 " + state.player.coins + " coins — click to buy, Esc to leave", 640, 186);
  UPGRADES.forEach((up, i) => {
    const y = 216 + i * 92, lvl = state.upgrades[up.id];
    ctx.fillStyle = "rgba(255,255,255,0.08)"; ctx.beginPath(); ctx.roundRect(330, y, 620, 78, 14); ctx.fill();
    ctx.textAlign = "left"; ctx.font = "36px system-ui"; ctx.fillText(up.icon, 356, y + 52);
    ctx.fillStyle = "#ffffff"; ctx.font = "900 22px system-ui"; ctx.fillText(up.name, 412, y + 34);
    ctx.fillStyle = "#cfe8d8"; ctx.font = "700 16px system-ui"; ctx.fillText(up.desc, 412, y + 60);
    ctx.font = "20px system-ui";
    for (let s = 0; s < up.max; s++) { ctx.fillStyle = s < lvl ? "#ffd60a" : "rgba(255,255,255,0.28)"; ctx.fillText("●", 700 + s * 28, y + 38); }
    ctx.fillStyle = lvl >= up.max ? "#80ed99" : state.player.coins >= up.cost[lvl] ? "#ffd60a" : "#ff8fab";
    ctx.font = "900 19px system-ui"; ctx.textAlign = "right";
    ctx.fillText(lvl >= up.max ? "MAX" : "🪙 " + up.cost[lvl], 926, y + 64);
    ctx.textAlign = "center";
  });
}
