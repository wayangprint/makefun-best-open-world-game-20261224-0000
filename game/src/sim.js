// Aurelia Vale — deterministic simulation: movement, vehicles, combat, quests, progression.
// step(state, input, dt) is pure of rendering/DOM so tests can drive whole quest chains.

import { WORLD, REGIONS, LANDMARKS, NPCS, QUESTS, ENEMY_TYPES, RELICS, UPGRADES, VEHICLES } from "./config.js";
import { buildWorld, collides, waterAt, regionAt, routeTo, makeRng } from "./world.js";

export function landmarkById(id) { return LANDMARKS.find(l => l.id === id); }
export function questTargetPos(quest) {
  if (!quest) return null;
  const lm = landmarkById(quest.target); if (lm) return { x: lm.x, y: lm.y, label: lm.name };
  const npc = NPCS.find(n => n.id === quest.target); if (npc) return { x: npc.x, y: npc.y, label: npc.name };
  const region = { thorn: "verdant", jackal: "amber", wisp: "frostveil", imp: "emberfall", sailcloth: "sunspill", herb: "verdant" }[quest.target];
  if (region) { const r = REGIONS.find(r => r.id === region); return { x: r.x, y: r.y, label: r.name }; }
  if (quest.target === "warden") { const g = landmarkById("embergate"); return { x: g.x, y: g.y + 55, label: "Caldera Warden" }; }
  return null;
}

export function newGame(mode = "story", seed = 7) {
  const world = buildWorld(seed);
  const rng = makeRng(seed * 31 + 5);
  const enemies = [];
  const spawn = (type, cx, cy, n, spread) => { for (let i = 0; i < n; i++) enemies.push(makeEnemy(type, cx + (rng() - 0.5) * spread, cy + (rng() - 0.5) * spread, rng)); };
  spawn("thorn", 620, 860, 7, 700); spawn("jackal", 3020, 1550, 8, 760);
  spawn("wisp", 2750, 620, 7, 760); spawn("imp", 1700, 620, 8, 820);
  enemies.push(makeEnemy("warden", 1700, 430, rng));
  return {
    mode, seed, world, time: 0, dayT: 0.32, weather: "clear",
    player: { x: 640, y: 2060, vx: 0, vy: 0, face: -Math.PI / 2, hp: 100, maxHp: 100, stamina: 100, level: 1, xp: 0, coins: 40, potions: 2, swing: 0, hurt: 0, dashCd: 0, dead: false },
    vehicle: null, vehicles: VEHICLES.map(v => ({ ...v, angle: -0.6, speed: 0 })),
    enemies, npcs: NPCS.map(n => ({ ...n })),
    questIndex: 0, sideIndex: 0, questProgress: 0, completedQuests: [], discovered: ["brambleford"],
    relics: [], relicDraft: null, upgrades: { boots: 0, blade: 0, heart: 0, sail: 0 },
    events: [], banner: null, dialogue: null, rush: null, kills: 0, distance: 0, won: false,
  };
}

function makeEnemy(type, x, y, rng) {
  const t = ENEMY_TYPES[type];
  return { type, name: t.name, x, y, homeX: x, homeY: y, hp: t.hp, maxHp: t.hp, phase: rng() * 6.28, hitCd: 0, flash: 0, dead: false, bossPhase: 1, slamT: 0, slamX: 0, slamY: 0 };
}

export function activeQuest(state) {
  if (state.mode === "roam") return QUESTS.find(q => !q.main && !state.completedQuests.includes(q.id)) || null;
  return QUESTS.filter(q => q.main)[state.questIndex] || null;
}
export function playerSpeed(state) {
  let s = 235 * (1 + state.upgrades.boots * 0.07);
  if (state.relics.includes("galeboots")) s *= 1.18;
  return s;
}
export function playerDamage(state) {
  return 16 + state.upgrades.blade * 4 + (state.player.level - 1) * 2;
}
function emit(state, kind, text, x, y) { state.events.push({ kind, text, x: x ?? state.player.x, y: y ?? state.player.y, t: state.time }); }

export function gainXp(state, amount) {
  const p = state.player; p.xp += amount;
  while (p.xp >= p.level * 100) {
    p.xp -= p.level * 100; p.level++; p.maxHp += 10; p.hp = Math.min(p.maxHp, p.hp + 40);
    emit(state, "levelup", "Level " + p.level + "!");
    if (!state.relicDraft) offerRelicDraft(state);
  }
}
export function offerRelicDraft(state) {
  const pool = RELICS.filter(r => !state.relics.includes(r.id));
  if (!pool.length) return;
  const rng = makeRng(state.seed + state.player.level * 97 + state.relics.length * 13);
  const picks = [];
  while (picks.length < Math.min(3, pool.length)) { const r = pool[Math.floor(rng() * pool.length)]; if (!picks.includes(r)) picks.push(r); }
  state.relicDraft = picks;
}
export function chooseRelic(state, id) {
  if (!state.relicDraft || !state.relicDraft.some(r => r.id === id)) return false;
  state.relics.push(id); state.relicDraft = null;
  if (id === "tideheart") { state.player.maxHp += 30; state.player.hp += 30; }
  emit(state, "relic", "Relic: " + RELICS.find(r => r.id === id).name);
  return true;
}
export function buyUpgrade(state, id) {
  const up = UPGRADES.find(u => u.id === id), lvl = state.upgrades[id];
  if (!up || lvl >= up.max || state.player.coins < up.cost[lvl]) return false;
  state.player.coins -= up.cost[lvl]; state.upgrades[id]++;
  if (id === "heart") { state.player.maxHp += 18; state.player.hp += 18; }
  emit(state, "upgrade", up.name + " Lv" + state.upgrades[id]);
  return true;
}

function completeQuest(state, quest) {
  state.completedQuests.push(quest.id);
  state.player.coins += quest.coins; gainXp(state, quest.xp);
  emit(state, "quest", "Quest complete: " + quest.title + "  +" + quest.coins + " coins");
  state.banner = { title: "QUEST COMPLETE", sub: quest.title + "  ·  +" + quest.xp + " XP  ·  +" + quest.coins + " coins", t: state.time };
  if (quest.main) { state.questIndex++; state.questProgress = 0; }
  if (quest.id === "q8") state.won = true;
}
function questEvent(state, kind, target) {
  const q = activeQuest(state);
  if (!q || q.kind !== kind || q.target !== target) return;
  state.questProgress++;
  if (state.questProgress >= q.need) completeQuest(state, q);
  else emit(state, "progress", q.title + " " + state.questProgress + "/" + q.need);
}

export function nearestInteractable(state) {
  const p = state.player;
  if (state.vehicle) return { kind: "dismount", label: "Dismount " + state.vehicle.name };
  for (const v of state.vehicles) if (Math.hypot(v.x - p.x, v.y - p.y) < 95) return { kind: "mount", vehicle: v, label: "Ride " + v.name + (v.kind === "skiff" ? " (sail)" : "") };
  for (const n of state.npcs) if (Math.hypot(n.x - p.x, n.y - p.y) < 85) return { kind: "talk", npc: n, label: "Talk to " + n.name };
  const shrine = landmarkById("crystalshrine");
  if (Math.hypot(shrine.x - p.x, shrine.y - p.y) < 120) return { kind: "shrine", label: "Commune with the Crystal Shrine" };
  const smith = state.npcs.find(n => n.id === "sable");
  if (Math.hypot(smith.x - p.x, smith.y - p.y) < 130) return { kind: "shop", label: "Sable's upgrades" };
  return null;
}

export function interact(state) {
  const it = nearestInteractable(state);
  if (!it) return null;
  const p = state.player;
  if (it.kind === "mount") { state.vehicle = it.vehicle; emit(state, "mount", "Riding " + it.vehicle.name); }
  else if (it.kind === "dismount") { p.x = state.vehicle.x + 40; p.y = state.vehicle.y + 30; state.vehicle = null; }
  else if (it.kind === "talk") {
    state.dialogue = { name: it.npc.name, line: it.npc.line, t: state.time };
    questEvent(state, "talk", it.npc.id);
    for (const q of QUESTS) if (!q.main && q.kind === "talk" && q.target === it.npc.id && !state.completedQuests.includes(q.id)) completeQuest(state, q);
  } else if (it.kind === "shrine") {
    if (!state.relicDraft) offerRelicDraft(state);
    questEvent(state, "reach", "crystalshrine");
  }
  return it;
}

export function attack(state, aimAngle) {
  const p = state.player;
  if (p.swing > 0 || state.vehicle) return false;
  p.swing = 0.32; p.face = aimAngle ?? p.face;
  let hit = false;
  for (const e of state.enemies) {
    if (e.dead) continue;
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    const reach = e.type === "warden" ? 150 : 105;
    if (d < reach && Math.abs(angleDiff(Math.atan2(e.y - p.y, e.x - p.x), p.face)) < 1.15) {
      let dmg = playerDamage(state) + (state.relics.includes("emberbrand") ? 6 : 0);
      if (state.relics.includes("frostward") && regionAt(p.x, p.y).id === "frostveil") dmg = Math.round(dmg * 1.1);
      damageEnemy(state, e, dmg); hit = true;
    }
  }
  return hit;
}
export function angleDiff(a, b) { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; }

export function damageEnemy(state, e, dmg) {
  if (e.dead) return;
  e.hp -= dmg; e.flash = 0.15;
  emit(state, "hit", "-" + dmg, e.x, e.y - 40);
  if (e.type === "warden") {
    const frac = e.hp / e.maxHp;
    const phase = frac > 0.66 ? 1 : frac > 0.33 ? 2 : 3;
    if (phase !== e.bossPhase) { e.bossPhase = phase; emit(state, "boss", "The Warden cracks open — phase " + phase + "!", e.x, e.y); state.banner = { title: "CALDERA WARDEN", sub: "Phase " + phase + " — watch the slam rings", t: state.time }; }
  }
  if (e.hp <= 0) {
    e.dead = true; state.kills++;
    const t = ENEMY_TYPES[e.type];
    state.player.coins += t.coins; gainXp(state, t.xp);
    emit(state, "kill", e.name + " defeated  +" + t.coins + " coins", e.x, e.y);
    questEvent(state, "defeat", e.type);
    if (e.type === "warden") questEvent(state, "boss", "warden");
  }
}

export function startRush(state) {
  const gates = LANDMARKS.filter(l => l.id !== "embergate");
  const rng = makeRng(state.seed + Math.floor(state.time) + 11);
  const order = [...gates].sort(() => rng() - 0.5).slice(0, 6);
  state.rush = { gates: order, index: 0, timeLeft: 75, round: 1, best: state.rush?.best ?? 0, cleared: 0 };
  emit(state, "rush", "Waypoint Rush: reach " + order[0].name);
}

export function step(state, input, dt) {
  const p = state.player;
  state.time += dt; state.dayT = (state.dayT + dt / 240) % 1;
  p.swing = Math.max(0, p.swing - dt); p.hurt = Math.max(0, p.hurt - dt); p.dashCd = Math.max(0, p.dashCd - dt);
  const region = regionAt(p.x, p.y);
  if (!state.discovered.includes(region.id)) { state.discovered.push(region.id); state.banner = { title: region.name.toUpperCase(), sub: "New region charted  ·  " + state.discovered.length + "/6 regions", t: state.time }; gainXp(state, 15); }

  const mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const mag = Math.hypot(mx, my) || 1;
  if (state.vehicle) {
    const v = state.vehicle;
    const inWater = !!waterAt(v.x, v.y);
    let top = (v.kind === "skiff" ? 430 : 520) * (1 + state.upgrades.sail * 0.09) * (state.relics.includes("sailwind") ? 1.3 : 1);
    if (v.kind === "skiff" && !inWater) top = 90;
    if (v.kind === "sailcart" && inWater) top = 110;
    const want = (mx || my) ? top : 0;
    v.speed += Math.sign(want - v.speed) * Math.min(Math.abs(want - v.speed), 620 * dt);
    if (mx || my) v.angle = Math.atan2(my, mx);
    const nx = v.x + Math.cos(v.angle) * v.speed * dt, ny = v.y + Math.sin(v.angle) * v.speed * dt;
    if (!collides(state.world, nx, ny, 26, true) || v.kind === "skiff") { state.distance += Math.hypot(nx - v.x, ny - v.y); v.x = nx; v.y = ny; }
    else v.speed *= 0.4;
    p.x = v.x; p.y = v.y; p.face = v.angle;
  } else if (!p.dead) {
    let speed = playerSpeed(state);
    const swimming = !!waterAt(p.x, p.y);
    if (swimming) speed *= waterAt(p.x, p.y) === "lava" ? 0.45 : 0.55;
    if (input.sprint && p.stamina > 1 && (mx || my)) { speed *= 1.55; p.stamina = Math.max(0, p.stamina - 26 * dt); }
    else p.stamina = Math.min(100, p.stamina + 20 * dt);
    if (input.dash && p.dashCd <= 0 && (mx || my)) { speed *= 3.1; p.dashCd = state.relics.includes("galeboots") ? 0.9 : 1.4; emit(state, "dash", "", p.x, p.y); }
    const nx = p.x + (mx / mag) * speed * dt, ny = p.y + (my / mag) * speed * dt;
    if (mx || my) {
      p.face = Math.atan2(my, mx);
      if (!collides(state.world, nx, p.y)) { state.distance += Math.abs(nx - p.x); p.x = nx; }
      if (!collides(state.world, p.x, ny)) { state.distance += Math.abs(ny - p.y); p.y = ny; }
    }
    if (waterAt(p.x, p.y) === "lava") hurtPlayer(state, 9 * dt, true);
    if (state.relics.includes("tideheart") && swimming) p.hp = Math.min(p.maxHp, p.hp + 4 * dt);
  }

  // Pickups
  for (const pk of state.world.pickups) {
    if (pk.taken) continue;
    const magnet = state.relics.includes("coinmagnet") ? 150 : 62;
    if (Math.hypot(pk.x - p.x, pk.y - p.y) < magnet) {
      pk.taken = true;
      if (pk.kind === "coin") { p.coins += 8; emit(state, "coin", "+8 coins", pk.x, pk.y); }
      else if (pk.kind === "cache") { p.coins += 45; gainXp(state, 20); emit(state, "cache", "Cartographer's cache +45 coins", pk.x, pk.y); }
      else if (pk.kind === "potion") { p.potions++; emit(state, "potion", "+1 potion (Q)", pk.x, pk.y); }
      else { emit(state, "collect", pk.kind + " gathered", pk.x, pk.y); questEvent(state, "collect", pk.kind); }
    }
  }

  // Quest reach / ride / sail checks
  const q = activeQuest(state), target = questTargetPos(q);
  if (q && target && Math.hypot(target.x - p.x, target.y - p.y) < 130) {
    if (q.kind === "reach") questEvent(state, "reach", q.target);
    else if (q.kind === "ride" && state.vehicle?.kind === "sailcart") questEvent(state, "ride", q.target);
    else if (q.kind === "sail" && state.vehicle?.kind === "skiff") questEvent(state, "sail", q.target);
  }

  // Enemies: wander, chase, strike; boss slams with telegraph rings.
  for (const e of state.enemies) {
    if (e.dead) continue;
    e.flash = Math.max(0, e.flash - dt); e.hitCd = Math.max(0, e.hitCd - dt);
    const d = Math.hypot(p.x - e.x, p.y - e.y);
    const t = ENEMY_TYPES[e.type];
    const aggro = e.type === "warden" ? 620 : 330;
    if (e.type === "warden" && d < aggro) {
      e.slamT -= dt;
      if (e.slamT <= 0) { e.slamT = e.bossPhase === 3 ? 2.2 : 3.2; e.slamX = p.x; e.slamY = p.y; e.slamming = 0.85; }
      if (e.slamming > 0) { e.slamming -= dt; if (e.slamming <= 0 && Math.hypot(p.x - e.slamX, p.y - e.slamY) < 150) hurtPlayer(state, 26); }
    }
    if (d < aggro && d > (e.type === "warden" ? 95 : 52)) {
      const sp = t.speed * (e.type === "warden" ? 0.8 + e.bossPhase * 0.25 : 1);
      e.x += ((p.x - e.x) / d) * sp * dt; e.y += ((p.y - e.y) / d) * sp * dt;
    } else if (d >= aggro) {
      e.phase += dt * 0.7;
      e.x += Math.cos(e.phase) * 22 * dt; e.y += Math.sin(e.phase * 1.3) * 22 * dt;
    } else if (e.hitCd <= 0 && !p.dead) {
      e.hitCd = 1.05; hurtPlayer(state, t.dmg);
      if (state.relics.includes("thornmail")) damageEnemy(state, e, 8);
    }
  }

  // Waypoint Rush
  if (state.mode === "rush") {
    if (!state.rush) startRush(state);
    const r = state.rush;
    r.timeLeft -= dt;
    const gate = r.gates[r.index];
    if (gate && Math.hypot(gate.x - p.x, gate.y - p.y) < 130) {
      r.cleared++; r.index++; r.timeLeft += 38; p.coins += 25; gainXp(state, 18);
      emit(state, "gate", "Checkpoint! +38s  ·  " + gate.name);
      if (r.index >= r.gates.length) { r.round++; const next = [...LANDMARKS].filter(l => l.id !== "embergate").sort(() => Math.sin(state.time + r.round) - 0.5).slice(0, 6); r.gates = next; r.index = 0; state.banner = { title: "RUSH ROUND " + r.round, sub: "New branching route charted", t: state.time }; }
    }
    if (r.timeLeft <= 0) { r.best = Math.max(r.best, r.cleared); state.banner = { title: "RUSH OVER", sub: r.cleared + " checkpoints cleared", t: state.time }; state.rush = null; startRush(state); }
  }
  state.events = state.events.filter(ev => state.time - ev.t < 3.2);
  return state;
}

export function hurtPlayer(state, dmg, silent = false) {
  const p = state.player;
  if (p.dead) return;
  p.hp -= dmg; if (!silent) p.hurt = 0.35;
  if (p.hp <= 0) {
    if (state.relics.includes("phoenixfeather") && !state.phoenixUsed) { state.phoenixUsed = true; p.hp = p.maxHp / 2; emit(state, "revive", "Phoenix Feather revives you!"); return; }
    p.hp = 0; p.dead = true; state.banner = { title: "THE TRAIL ENDS…", sub: "Press R to return to Brambleford", t: state.time };
  }
}
export function respawn(state) {
  const p = state.player;
  p.x = 640; p.y = 2060; p.hp = p.maxHp; p.dead = false; state.vehicle = null;
}
export function usePotion(state) {
  const p = state.player;
  if (p.potions <= 0 || p.hp >= p.maxHp) return false;
  p.potions--; p.hp = Math.min(p.maxHp, p.hp + 55); emit(state, "heal", "+55 health"); return true;
}
export function currentRoute(state) {
  const q = activeQuest(state);
  const target = state.mode === "rush" && state.rush ? state.rush.gates[state.rush.index] : questTargetPos(q);
  if (!target) return [];
  return routeTo(state.player.x, state.player.y, target.x, target.y);
}
export { WORLD, REGIONS, LANDMARKS, QUESTS, RELICS, UPGRADES };
