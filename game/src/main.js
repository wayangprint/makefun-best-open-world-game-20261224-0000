// Aurelia Vale — boot, game loop, camera, mode/shop/map flow, save to localStorage.
import { newGame, step, attack, interact, usePotion, respawn, chooseRelic, buyUpgrade, currentRoute, nearestInteractable } from "./sim.js";
import { drawWorld, VIEW } from "./render.js";
import { drawHud, drawFullMap, drawTitleScreen, drawRelicDraft, drawShop } from "./hud.js";
import { makeInput } from "./input.js";
import { unlockAudio, sfx, tickMusic } from "./audio.js";
import { shotState } from "./shots.js";
import { regionAt } from "./world.js";
import { MODES, UPGRADES } from "./config.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(location.search);
const shot = params.get("shot");
const seed = Number(params.get("seed") || 7);

let state = shot ? shotState(shot, seed) : newGame("story", seed);
let ui = { screen: shot ? "play" : "title", mode: "story", map: shot === "map", shop: false };
if (shot === "shrine") { /* relic draft already offered by the preset */ }
const cam = { x: state.player.x, y: state.player.y - 60 };
let lastEvents = 0;

function saveProgress() {
  if (shot) return;
  try { localStorage.setItem("aurelia-vale-save", JSON.stringify({ level: state.player.level, coins: state.player.coins, relics: state.relics, upgrades: state.upgrades, completed: state.completedQuests })); } catch {}
}
function startGame(mode) {
  state = newGame(mode, seed);
  ui.screen = "play"; ui.map = false; ui.shop = false;
  cam.x = state.player.x; cam.y = state.player.y - 60;
  state.banner = { title: "AURELIA VALE", sub: mode === "rush" ? "Waypoint Rush — follow the gold route!" : "Follow the gold route. Press M for the map.", t: 0 };
}

const input = makeInput(canvas, {
  key(code) {
    unlockAudio();
    if (ui.screen === "title") {
      if (code === "Digit1") ui.mode = "story";
      if (code === "Digit2") ui.mode = "roam";
      if (code === "Digit3") ui.mode = "rush";
      if (code === "Enter" || code === "Space") startGame(ui.mode);
      return;
    }
    if (state.relicDraft && ["Digit1", "Digit2", "Digit3"].includes(code)) {
      const pick = state.relicDraft[Number(code.slice(-1)) - 1];
      if (pick && chooseRelic(state, pick.id)) { sfx.levelup(); saveProgress(); }
      return;
    }
    if (code === "KeyM" || (code === "Escape" && ui.map)) ui.map = !ui.map;
    else if (code === "Escape") ui.shop = false;
    else if (code === "KeyE") { const it = interact(state); if (it?.kind === "shop") ui.shop = true; if (it?.kind === "mount" || it?.kind === "dismount") sfx.mount(); }
    else if (code === "KeyF") { if (attack(state)) sfx.swing(); }
    else if (code === "KeyQ") { if (usePotion(state)) sfx.coin(); }
    else if (code === "KeyR" && state.player.dead) respawn(state);
  },
  click(x, y) {
    unlockAudio();
    if (ui.screen === "title") {
      MODES.forEach((mode, i) => { if (x > 190 + i * 310 && x < 480 + i * 310 && y > 248 && y < 398) { ui.mode = mode.id; startGame(mode.id); } });
      return;
    }
    if (state.relicDraft) {
      state.relicDraft.forEach((relic, i) => { if (x > 215 + i * 300 && x < 485 + i * 300 && y > 226 && y < 526) { chooseRelic(state, relic.id); sfx.levelup(); saveProgress(); } });
      return;
    }
    if (ui.shop) {
      UPGRADES.forEach((up, i) => { const uy = 216 + i * 92; if (x > 330 && x < 950 && y > uy && y < uy + 78) { if (buyUpgrade(state, up.id)) { sfx.coin(); saveProgress(); } } });
      return;
    }
    if (ui.map) { ui.map = false; return; }
    const aim = Math.atan2((y - VIEW.h / 2) / 0.62, x - VIEW.w / 2);
    if (attack(state, aim)) sfx.swing();
  },
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (ui.screen === "play" && !ui.map && !ui.shop && !state.relicDraft && !shot) {
    step(state, input, dt);
    tickMusic(dt, regionAt(state.player.x, state.player.y).id);
    for (const ev of state.events.slice(lastEvents)) {
      if (ev.kind === "coin" || ev.kind === "cache") sfx.coin();
      if (ev.kind === "quest" || ev.kind === "gate") sfx.quest();
      if (ev.kind === "levelup" || ev.kind === "relic") sfx.levelup();
      if (ev.kind === "hit") sfx.hit();
    }
    lastEvents = state.events.length;
  } else if (shot) {
    state.time += dt * 0.25; // gentle idle animation for screenshots
  }
  const p = state.player;
  cam.x += (p.x - cam.x) * Math.min(1, dt * 5);
  cam.y += (p.y - 70 - cam.y) * Math.min(1, dt * 5);
  const route = currentRoute(state);
  if (ui.screen === "title") drawTitleScreen(ctx, state, ui);
  else {
    drawWorld(ctx, state, cam, route);
    drawHud(ctx, state, route, ui);
    if (ui.map) drawFullMap(ctx, state, route);
    if (state.relicDraft) drawRelicDraft(ctx, state);
    if (ui.shop) drawShop(ctx, state);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
