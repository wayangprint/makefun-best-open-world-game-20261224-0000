// Aurelia Vale — deterministic world generation: terrain, water, roads, decor, solids.
// Pure functions of a seed, so tests and screenshots reproduce exactly.

import { WORLD, REGIONS, ROADS, LANDMARKS } from "./config.js";

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function regionAt(x, y) {
  let best = REGIONS[0], bd = Infinity;
  for (const r of REGIONS) { const d = (x - r.x) ** 2 + (y - r.y) ** 2; if (d < bd) { bd = d; best = r; } }
  return best;
}

// Water: southern sea, a lake by Skybridge Falls, the Mirror Oasis pool, caldera lava.
export function waterAt(x, y) {
  if (y > 2460 - Math.sin(x / 420) * 60) return "sea";
  if ((x - 1240) ** 2 / 1.6 + (y - 1120) ** 2 < 260 ** 2) return "lake";
  if ((x - 3020) ** 2 + (y - 1500) ** 2 < 150 ** 2) return "oasis";
  if ((x - 1700) ** 2 + (y - 380) ** 2 < 240 ** 2) return "lava";
  return null;
}

export function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
}

export function roadDistance(x, y) {
  let best = Infinity;
  for (const road of ROADS) for (let i = 0; i < road.length - 1; i++)
    best = Math.min(best, distToSegment(x, y, road[i][0], road[i][1], road[i + 1][0], road[i + 1][1]));
  return best;
}

// Route along the road graph (Dijkstra over road waypoints) from a point to a target.
export function routeTo(fromX, fromY, toX, toY) {
  const nodes = [];
  const key = (x, y) => x + "," + y;
  const index = new Map();
  const add = (x, y) => { const k = key(x, y); if (!index.has(k)) { index.set(k, nodes.length); nodes.push({ x, y, edges: [] }); } return index.get(k); };
  for (const road of ROADS) for (let i = 0; i < road.length; i++) {
    const a = add(road[i][0], road[i][1]);
    if (i > 0) { const b = add(road[i - 1][0], road[i - 1][1]); const w = Math.hypot(road[i][0] - road[i - 1][0], road[i][1] - road[i - 1][1]); nodes[a].edges.push([b, w]); nodes[b].edges.push([a, w]); }
  }
  const nearest = (x, y) => nodes.reduce((bi, n, i) => (Math.hypot(n.x - x, n.y - y) < Math.hypot(nodes[bi].x - x, nodes[bi].y - y) ? i : bi), 0);
  const start = nearest(fromX, fromY), goal = nearest(toX, toY);
  const dist = nodes.map(() => Infinity), prev = nodes.map(() => -1), done = nodes.map(() => false);
  dist[start] = 0;
  for (;;) {
    let u = -1, bd = Infinity;
    for (let i = 0; i < nodes.length; i++) if (!done[i] && dist[i] < bd) { bd = dist[i]; u = i; }
    if (u < 0 || u === goal) break;
    done[u] = true;
    for (const [v, w] of nodes[u].edges) if (dist[u] + w < dist[v]) { dist[v] = dist[u] + w; prev[v] = u; }
  }
  const path = [{ x: fromX, y: fromY }];
  const chain = [];
  for (let u = goal; u !== -1; u = prev[u]) chain.unshift({ x: nodes[u].x, y: nodes[u].y });
  path.push(...chain, { x: toX, y: toY });
  return path;
}

export function buildWorld(seed = 7) {
  const rng = makeRng(seed);
  const decor = [], solids = [], pickups = [];
  const clearOf = (x, y, d) => roadDistance(x, y) > d && LANDMARKS.every(l => Math.hypot(l.x - x, l.y - y) > 130) && Math.hypot(640 - x, 2060 - y) > 190 && !(x > 560 && x < 1500 && Math.abs(y - 2060) < 78);
  for (let i = 0; i < 2100; i++) {
    const x = 60 + rng() * (WORLD.w - 120), y = 60 + rng() * (WORLD.h - 120);
    if (waterAt(x, y) || !clearOf(x, y, 88)) continue;
    const region = regionAt(x, y).id, roll = rng();
    let kind = "grass";
    if (region === "verdant" || region === "brambleford") kind = roll < 0.62 ? "tree" : roll < 0.8 ? "bush" : "flowers";
    else if (region === "amber") kind = roll < 0.3 ? "cactus" : roll < 0.55 ? "rock" : "dunegrass";
    else if (region === "frostveil") kind = roll < 0.45 ? "pine" : roll < 0.7 ? "rock" : "crystal";
    else if (region === "emberfall") kind = roll < 0.4 ? "basalt" : roll < 0.65 ? "emberrock" : "ashbush";
    else if (region === "sunspill") kind = roll < 0.4 ? "palm" : roll < 0.65 ? "shell" : "grass";
    const item = { kind, x, y, s: 0.55 + rng() * 0.55, hue: rng() };
    decor.push(item);
    if (["tree", "pine", "palm", "cactus", "basalt", "rock", "crystal"].includes(kind)) solids.push({ x, y, r: 16 * item.s, kind });
  }
  // Town + harbor buildings (extruded houses with named roofs in the renderer).
  const buildings = [];
  const townSpots = [[520, 2040], [720, 1900], [850, 1940], [480, 1880], [860, 2140], [560, 2180], [760, 2200], [420, 2020]];
  const harborSpots = [[1820, 2140], [2040, 2120], [2160, 2240], [1760, 2280], [2260, 2140]];
  const oasisSpots = [[2880, 1400], [3160, 1420], [2920, 1640]];
  for (const [x, y] of [...townSpots, ...harborSpots, ...oasisSpots]) {
    const b = { x, y, w: 92 + rng() * 40, d: 74 + rng() * 30, h: 52 + rng() * 42, roof: ["#b54434", "#2a9d8f", "#e8b34b", "#7f5539", "#4361ee"][Math.floor(rng() * 5)], wall: ["#f2e3c6", "#e8d5b5", "#f7ead7"][Math.floor(rng() * 3)] };
    buildings.push(b); solids.push({ x, y, r: 44, kind: "building" });
  }
  // Mountains ring the north and east; they are scenery solids.
  const mountains = [];
  for (let i = 0; i < 46; i++) {
    const t = i / 45, x = 120 + t * (WORLD.w - 240), y = 90 + Math.sin(t * 9) * 46 + rng() * 60;
    mountains.push({ x, y, s: 1 + rng() * 1.5, snow: x > 2100 });
    solids.push({ x, y: y + 30, r: 70, kind: "mountain" });
  }
  // Quest pickups scattered along the routes they belong to.
  const scatter = (kind, cx, cy, n, spread) => { for (let i = 0; i < n; i++) pickups.push({ id: kind + i, kind, x: cx + (rng() - 0.5) * spread, y: cy + (rng() - 0.5) * spread, taken: false }); };
  scatter("sailcloth", 1500, 2280, 5, 700);
  scatter("herb", 620, 860, 7, 620);
  scatter("coin", 1800, 1400, 26, 2600);
  scatter("cache", 1700, 1300, 8, 2400);
  scatter("potion", 1200, 1600, 6, 1800);
  return { seed, decor, solids, buildings, mountains, pickups };
}

export function collides(world, x, y, r = 18, onlyBig = false) {
  if (x < 40 || y < 40 || x > WORLD.w - 40 || y > WORLD.h - 40) return true;
  for (const s of world.solids) { if (onlyBig && s.kind !== "building" && s.kind !== "mountain") continue; const rr = (s.kind === "building" || s.kind === "mountain") ? s.r : s.r * 0.55; if (Math.hypot(s.x - x, s.y - y) < rr + r * 0.4) return true; }
  return false;
}
