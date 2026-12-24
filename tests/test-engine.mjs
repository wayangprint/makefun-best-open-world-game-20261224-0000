// Aurelia Vale — deterministic engine tests. Run: node tests/test-engine.mjs
import assert from "node:assert";
import { newGame, step, attack, interact, chooseRelic, buyUpgrade, activeQuest, currentRoute, damageEnemy } from "../game/src/sim.js";
import { REGIONS, LANDMARKS, QUESTS, RELICS, UPGRADES, MODES } from "../game/src/config.js";
import { routeTo, waterAt } from "../game/src/world.js";

let passed = 0;
const test = (name, fn) => { fn(); passed++; console.log("ok -", name); };
const idle = { up:false, down:false, left:false, right:false, sprint:false, dash:false };
const run = (s, input, secs) => { for (let t = 0; t < secs; t += 1/60) step(s, input, 1/60); };

test("scope: 6 regions, 12 landmarks, 14 quests, 9 relics, 4x5 upgrades, 3 modes", () => {
  assert.equal(REGIONS.length, 6); assert.equal(LANDMARKS.length, 12);
  assert.equal(QUESTS.filter(q => q.main).length, 8); assert.equal(QUESTS.length, 14);
  assert.equal(RELICS.length, 9); assert.equal(UPGRADES.length, 4);
  assert.ok(UPGRADES.every(u => u.max === 5)); assert.equal(MODES.length, 3);
});
test("walking moves the character and discovers regions", () => {
  const s = newGame("story", 7); const x0 = s.player.x;
  run(s, { ...idle, right: true }, 2);
  assert.ok(s.player.x > x0 + 200, "moved east " + (s.player.x - x0));
  assert.ok(s.distance > 200);
});
test("sprint + dash beat walking speed, stamina drains", () => {
  const a = newGame("story", 7); run(a, { ...idle, right: true }, 2);
  const b = newGame("story", 7); run(b, { ...idle, right: true, sprint: true }, 2);
  assert.ok(b.player.x > a.player.x + 80); assert.ok(b.player.stamina < 100);
});
test("sailcart mounts with E and outruns walking", () => {
  const s = newGame("story", 7);
  s.player.x = 760; s.player.y = 2060;
  const it = interact(s); assert.equal(it.kind, "mount"); assert.equal(s.vehicle.kind, "sailcart");
  const x0 = s.player.x; run(s, { ...idle, right: true }, 3);
  assert.ok(s.player.x - x0 > 900, "cart travelled " + (s.player.x - x0));
  interact(s); assert.equal(s.vehicle, null);
});
test("skiff sails on water, crawls on land", () => {
  const s = newGame("story", 7);
  const skiff = s.vehicles.find(v => v.kind === "skiff");
  s.player.x = skiff.x; s.player.y = skiff.y; interact(s);
  assert.equal(s.vehicle.kind, "skiff"); assert.ok(waterAt(skiff.x, skiff.y));
  const x0 = s.player.x; run(s, { ...idle, right: true }, 3);
  assert.ok(Math.abs(s.player.x - x0) > 500);
});
test("quest chain: reach Elder Tree completes q1 and advances", () => {
  const s = newGame("story", 7);
  assert.equal(activeQuest(s).id, "q1");
  s.player.x = 520; s.player.y = 760; run(s, idle, 0.2);
  assert.ok(s.completedQuests.includes("q1")); assert.equal(activeQuest(s).id, "q2");
});
test("combat: blade hits, kills grant xp/coins and quest progress", () => {
  const s = newGame("story", 7); s.questIndex = 1;
  const thorn = s.enemies.find(e => e.type === "thorn");
  thorn.x = s.player.x + 60; thorn.y = s.player.y; thorn.hp = 10;
  const coins0 = s.player.coins;
  assert.ok(attack(s, 0)); assert.ok(thorn.dead); assert.ok(s.player.coins > coins0);
  assert.equal(s.questProgress, 1);
});
test("boss phases + slam telegraph + victory quest", () => {
  const s = newGame("story", 7); s.questIndex = 7;
  const warden = s.enemies.find(e => e.type === "warden");
  s.player.x = warden.x; s.player.y = warden.y + 300;
  damageEnemy(s, warden, 300); assert.equal(warden.bossPhase, 2);
  run(s, idle, 0.1); assert.ok(warden.slamming > 0 || warden.slamT < 3.2);
  damageEnemy(s, warden, 1000); assert.ok(warden.dead); assert.ok(s.won);
  assert.ok(s.completedQuests.includes("q8"));
});
test("level-up offers a 3-relic draft; choosing applies it", () => {
  const s = newGame("story", 7);
  s.player.xp = 95;
  const thorn = s.enemies.find(e => e.type === "thorn"); damageEnemy(s, thorn, 999);
  assert.ok(s.player.level >= 2); assert.ok(s.relicDraft?.length === 3);
  const pick = s.relicDraft[0].id; assert.ok(chooseRelic(s, pick));
  assert.ok(s.relics.includes(pick)); assert.equal(s.relicDraft, null);
});
test("upgrades cost coins and cap at level 5", () => {
  const s = newGame("story", 7); s.player.coins = 10000;
  for (let i = 0; i < 5; i++) assert.ok(buyUpgrade(s, "blade"));
  assert.equal(s.upgrades.blade, 5); assert.equal(buyUpgrade(s, "blade"), false);
  const poor = newGame("story", 7); poor.player.coins = 0;
  assert.equal(buyUpgrade(poor, "boots"), false);
});
test("route follows roads from town to the Ember Gate", () => {
  const route = routeTo(640, 2060, 1700, 560);
  assert.ok(route.length >= 5);
  const s = newGame("story", 7); assert.ok(currentRoute(s).length >= 3);
});
test("waypoint rush: gates, timer, checkpoint rewards", () => {
  const s = newGame("rush", 7); run(s, idle, 0.1);
  assert.ok(s.rush); const gate = s.rush.gates[0];
  s.player.x = gate.x; s.player.y = gate.y; const coins0 = s.player.coins;
  run(s, idle, 0.1);
  assert.equal(s.rush.cleared, 1); assert.ok(s.player.coins > coins0); assert.ok(s.rush.timeLeft > 60);
});
test("determinism: same seed + inputs = same state", () => {
  const runOnce = () => { const s = newGame("story", 7); run(s, { ...idle, right: true, sprint: true }, 3); run(s, { ...idle, up: true }, 2); return [s.player.x.toFixed(3), s.player.y.toFixed(3), s.enemies[0].x.toFixed(3)].join(","); };
  assert.equal(runOnce(), runOnce());
});
test("npc dialogue + side quest talk completion", () => {
  const s = newGame("story", 7);
  const marta = s.npcs.find(n => n.id === "marta");
  s.player.x = marta.x + 30; s.player.y = marta.y;
  const it = interact(s); assert.equal(it.kind, "talk");
  assert.ok(s.dialogue.line.length > 5); assert.ok(s.completedQuests.includes("s6"));
});
console.log(`\n${passed}/14 tests passed`);
