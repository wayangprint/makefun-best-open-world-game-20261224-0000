// Aurelia Vale — deterministic screenshot setups (?shot=cover|map|boss|shrine&seed=7).
// Each preset puts the real game into a rich, honest state: no compositing, no fakes.
import { newGame, gainXp, chooseRelic, offerRelicDraft, damageEnemy } from "./sim.js";

export function shotState(name, seed = 7) {
  const state = newGame("story", seed);
  const p = state.player;
  if (name === "cover") {
    // Riding the coast road toward the lighthouse: town, windmill, harbor, quest route.
    state.questIndex = 3; state.questProgress = 0;
    p.x = 1740; p.y = 2292; p.level = 4; p.xp = 180; p.coins = 186; p.hp = 118; p.maxHp = 130;
    const cart = state.vehicles[0]; cart.x = p.x; cart.y = p.y; cart.angle = 0.08; cart.speed = 420;
    state.vehicle = cart; p.face = 0.08;
    state.relics = ["galeboots", "sailwind"]; state.upgrades = { boots: 2, blade: 2, heart: 1, sail: 2 };
    state.discovered = ["brambleford", "verdant", "sunspill"];
    state.banner = null;
    state.time = 1.2; state.dayT = 0.3;
  } else if (name === "map") {
    state.questIndex = 5; p.x = 2400; p.y = 2050; p.level = 6; p.coins = 240;
    state.completedQuests = ["q1", "q2", "q3", "q4", "q5", "s4", "s6"];
    state.discovered = ["brambleford", "verdant", "sunspill", "amber"];
    state.relics = ["galeboots", "emberbrand", "starcompass"];
    state.distance = 8420; state.time = 2.0; state.dayT = 0.34;
  } else if (name === "boss") {
    state.questIndex = 7; p.x = 1700; p.y = 850; p.level = 9; p.xp = 420; p.hp = 142; p.maxHp = 180; p.coins = 412; p.potions = 3;
    p.face = -Math.PI / 2; p.swing = 0.2;
    state.relics = ["emberbrand", "tideheart", "phoenixfeather"];
    state.upgrades = { boots: 3, blade: 4, heart: 3, sail: 2 };
    state.discovered = ["brambleford", "verdant", "sunspill", "amber", "frostveil", "emberfall"];
    const warden = state.enemies.find(e => e.type === "warden");
    warden.x = 1700; warden.y = 615; warden.hp = 372; warden.bossPhase = 2; warden.slamming = 0.6; warden.slamX = 1700; warden.slamY = 850;
    state.enemies.filter(e => e.type === "imp").forEach((e, i) => { e.x = i < 2 ? 1500 + i * 400 : 900 + i * 260; e.y = i < 2 ? 700 : 420; });
    state.banner = null;
    state.time = 1.4; state.dayT = 0.52;
  } else if (name === "shrine") {
    state.questIndex = 6; p.x = 3120; p.y = 560; p.level = 7; p.xp = 260; p.coins = 318; p.hp = 126; p.maxHp = 150;
    p.face = -Math.PI / 2;
    state.relics = ["frostward", "coinmagnet"];
    state.upgrades = { boots: 3, blade: 3, heart: 2, sail: 2 };
    state.discovered = ["brambleford", "verdant", "sunspill", "amber", "frostveil"];
    offerRelicDraft(state);
    state.banner = null;
    state.time = 1.1; state.dayT = 0.55;
  }
  return state;
}
export { gainXp, chooseRelic, damageEnemy };
