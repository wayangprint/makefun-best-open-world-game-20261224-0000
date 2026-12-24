// Aurelia Vale — static world data: regions, landmarks, roads, quests, relics, upgrades.
// One job: declare what the world contains. No behaviour lives here.

export const WORLD = { w: 3600, h: 2600, name: "Aurelia Vale" };

export const REGIONS = [
  { id: "brambleford", name: "Brambleford Town", x: 620, y: 1980, r: 560, ground: "#7fae56", ground2: "#6d9c4a", accent: "#e8b34b", sky: "#bfe3f2" },
  { id: "verdant", name: "Verdant Hollow", x: 560, y: 760, r: 640, ground: "#4e8f4a", ground2: "#3f7d3e", accent: "#ffd166", sky: "#a8d8ea" },
  { id: "sunspill", name: "Sunspill Coast", x: 2050, y: 2180, r: 680, ground: "#e6cf8f", ground2: "#d9bd76", accent: "#2a9d8f", sky: "#cdeffd" },
  { id: "amber", name: "Amber Dunes", x: 3050, y: 1650, r: 640, ground: "#e0a458", ground2: "#cf8f42", accent: "#9b2226", sky: "#ffe5b4" },
  { id: "frostveil", name: "Frostveil Peaks", x: 2950, y: 520, r: 660, ground: "#dfeaf2", ground2: "#c3d6e4", accent: "#4361ee", sky: "#d6e6f5" },
  { id: "emberfall", name: "Emberfall Caldera", x: 1700, y: 480, r: 620, ground: "#6b4a3f", ground2: "#593b32", accent: "#ff7b33", sky: "#f2c9a0" },
];

export const LANDMARKS = [
  { id: "clocktower", name: "Brambleford Clocktower", x: 620, y: 1900, kind: "tower", region: "brambleford" },
  { id: "windmill", name: "Old Marta's Windmill", x: 1020, y: 2240, kind: "windmill", region: "brambleford" },
  { id: "eldertree", name: "The Elder Tree", x: 520, y: 700, kind: "tree", region: "verdant" },
  { id: "skybridge", name: "Skybridge Falls", x: 1080, y: 980, kind: "falls", region: "verdant" },
  { id: "lighthouse", name: "Sunspill Lighthouse", x: 2380, y: 2320, kind: "lighthouse", region: "sunspill" },
  { id: "harbor", name: "Gullwing Harbor", x: 1900, y: 2260, kind: "harbor", region: "sunspill" },
  { id: "sunkenarch", name: "The Sunken Arch", x: 1560, y: 2420, kind: "arch", region: "sunspill" },
  { id: "oasis", name: "Mirror Oasis", x: 3020, y: 1500, kind: "oasis", region: "amber" },
  { id: "observatory", name: "Dune Observatory", x: 3300, y: 1980, kind: "dome", region: "amber" },
  { id: "frozenfalls", name: "Frozen Falls", x: 2620, y: 760, kind: "falls", region: "frostveil" },
  { id: "crystalshrine", name: "Crystal Shrine", x: 3120, y: 420, kind: "shrine", region: "frostveil" },
  { id: "embergate", name: "The Ember Gate", x: 1700, y: 560, kind: "gate", region: "emberfall" },
];

// Road network: polylines of waypoints; the quest route follows these roads.
export const ROADS = [
  [[620, 1980], [900, 1700], [1080, 1300], [1080, 980], [820, 820], [520, 700]],
  [[620, 1980], [1020, 2240], [1500, 2300], [1900, 2260], [2380, 2320]],
  [[1080, 1300], [1500, 1150], [1700, 820], [1700, 560]],
  [[1900, 2260], [2400, 2050], [2850, 1850], [3020, 1500], [3300, 1980]],
  [[3020, 1500], [2980, 1050], [2620, 760], [3120, 420]],
  [[1700, 560], [2200, 520], [2620, 760]],
  [[620, 1980], [1300, 1850], [1900, 1900], [2400, 2050]],
  [[1500, 1150], [2050, 1350], [2400, 1650], [2850, 1850]],
];

export const NPCS = [
  { id: "marta", name: "Marta the Miller", x: 980, y: 2200, color: "#e76f51", line: "My windmill sails again thanks to you, cartographer!" },
  { id: "bram", name: "Mayor Bram", x: 700, y: 2020, color: "#4361ee", line: "The Vale's roads are yours to chart. Start with the Elder Tree." },
  { id: "wren", name: "Wren the Herbalist", x: 600, y: 820, color: "#2a9d8f", line: "Thorn sprites nest where the Hollow glows greenest." },
  { id: "captain", name: "Captain Sola", x: 1960, y: 2200, color: "#f4a261", line: "Take my skiff. The Sunken Arch hides a cartographer's cache." },
  { id: "zayd", name: "Zayd of the Dunes", x: 3060, y: 1560, color: "#9b2226", line: "Jackals circle the oasis at dusk. Keep your blade bright." },
  { id: "astrid", name: "Astrid Stargazer", x: 3260, y: 1920, color: "#7209b7", line: "From my dome I saw ember-light wake in the caldera." },
  { id: "fenn", name: "Fenn the Frostwarden", x: 3060, y: 520, color: "#4cc9f0", line: "The Crystal Shrine grants relics to those who climb." },
  { id: "pip", name: "Pip the Courier", x: 1320, y: 1860, color: "#ffd166", line: "Waypoint Rush! Beat my checkpoint times if you dare." },
  { id: "oldjo", name: "Old Jo", x: 1560, y: 1180, color: "#8d6e63", line: "I charted these roads before the Ember Gate sealed shut." },
  { id: "sable", name: "Sable the Smith", x: 540, y: 2100, color: "#606c38", line: "Coins for upgrades, friend. Boots, blade, heart, sail." },
];

// Main quest chain (8) then side quests (6). kind: talk|reach|collect|defeat|ride|sail|boss
export const QUESTS = [
  { id: "q1", main: true, title: "Chart the Elder Tree", kind: "reach", target: "eldertree", need: 1, xp: 40, coins: 20, text: "Follow the north road from Brambleford to the Elder Tree." },
  { id: "q2", main: true, title: "Thorns in the Hollow", kind: "defeat", target: "thorn", need: 3, xp: 60, coins: 30, text: "Drive 3 thorn sprites from Verdant Hollow." },
  { id: "q3", main: true, title: "Sails for Marta", kind: "collect", target: "sailcloth", need: 3, xp: 60, coins: 45, text: "Gather 3 sailcloth bundles along the coast road." },
  { id: "q4", main: true, title: "Ride the Coast Road", kind: "ride", target: "lighthouse", need: 1, xp: 80, coins: 50, text: "Take a sailcart and ride to Sunspill Lighthouse." },
  { id: "q5", main: true, title: "The Sunken Cache", kind: "sail", target: "sunkenarch", need: 1, xp: 90, coins: 70, text: "Sail Captain Sola's skiff to the Sunken Arch." },
  { id: "q6", main: true, title: "Jackals of the Oasis", kind: "defeat", target: "jackal", need: 4, xp: 110, coins: 80, text: "Defeat 4 dune jackals around Mirror Oasis." },
  { id: "q7", main: true, title: "Crystal of Frostveil", kind: "reach", target: "crystalshrine", need: 1, xp: 130, coins: 90, text: "Climb to the Crystal Shrine and claim its relic." },
  { id: "q8", main: true, title: "The Caldera Warden", kind: "boss", target: "warden", need: 1, xp: 300, coins: 250, text: "Open the Ember Gate and defeat the Caldera Warden." },
  { id: "s1", main: false, title: "Herbs for Wren", kind: "collect", target: "herb", need: 4, xp: 35, coins: 25, text: "Pick 4 glowherbs in Verdant Hollow." },
  { id: "s2", main: false, title: "Stars over the Dunes", kind: "reach", target: "observatory", need: 1, xp: 50, coins: 40, text: "Visit Astrid at the Dune Observatory." },
  { id: "s3", main: false, title: "Frost Wisp Hunt", kind: "defeat", target: "wisp", need: 3, xp: 70, coins: 55, text: "Scatter 3 frost wisps near Frozen Falls." },
  { id: "s4", main: false, title: "Harbor Delivery", kind: "talk", target: "captain", need: 1, xp: 30, coins: 35, text: "Deliver Pip's parcel to Captain Sola." },
  { id: "s5", main: false, title: "Ember Imps", kind: "defeat", target: "imp", need: 4, xp: 90, coins: 70, text: "Banish 4 ember imps from the caldera rim." },
  { id: "s6", main: false, title: "Windmill Post", kind: "talk", target: "marta", need: 1, xp: 25, coins: 20, text: "Bring Mayor Bram's letter to Marta." },
];

export const ENEMY_TYPES = {
  thorn: { name: "Thorn Sprite", hp: 30, speed: 95, dmg: 6, xp: 14, coins: 6, color: "#57cc5e", region: "verdant" },
  jackal: { name: "Dune Jackal", hp: 46, speed: 150, dmg: 9, xp: 20, coins: 10, color: "#c98a3d", region: "amber" },
  wisp: { name: "Frost Wisp", hp: 40, speed: 115, dmg: 11, xp: 24, coins: 12, color: "#8fd8ff", region: "frostveil" },
  imp: { name: "Ember Imp", hp: 55, speed: 130, dmg: 13, xp: 30, coins: 16, color: "#ff7b33", region: "emberfall" },
  warden: { name: "Caldera Warden", hp: 650, speed: 78, dmg: 22, xp: 300, coins: 250, color: "#b23a2e", region: "emberfall" },
};

export const RELICS = [
  { id: "galeboots", name: "Gale Boots", icon: "👢", desc: "+18% move speed, dash recharges faster" },
  { id: "emberbrand", name: "Emberbrand", icon: "🔥", desc: "Blade strikes ignite: +6 burn damage" },
  { id: "tideheart", name: "Tideheart", icon: "💙", desc: "+30 max health, heal in water" },
  { id: "starcompass", name: "Star Compass", icon: "🧭", desc: "Quest route also reveals nearby caches" },
  { id: "thornmail", name: "Thornmail", icon: "🌵", desc: "Attackers take 8 thorn damage" },
  { id: "sailwind", name: "Sailwind Charm", icon: "⛵", desc: "+30% sailcart and skiff speed" },
  { id: "frostward", name: "Frostward", icon: "❄️", desc: "Slow effects halved, +10% damage in snow" },
  { id: "coinmagnet", name: "Coin Magnet", icon: "🧲", desc: "Coins fly to you from farther away" },
  { id: "phoenixfeather", name: "Phoenix Feather", icon: "🪶", desc: "Revive once at half health" },
];

export const UPGRADES = [
  { id: "boots", name: "Trail Boots", icon: "🥾", desc: "+7% speed per level", max: 5, cost: [30, 55, 90, 140, 210] },
  { id: "blade", name: "Cartographer's Blade", icon: "🗡️", desc: "+4 damage per level", max: 5, cost: [35, 60, 100, 155, 230] },
  { id: "heart", name: "Wayfarer Heart", icon: "❤️", desc: "+18 max health per level", max: 5, cost: [30, 55, 90, 140, 210] },
  { id: "sail", name: "Sail Rigging", icon: "⛵", desc: "+9% vehicle speed per level", max: 5, cost: [25, 45, 75, 120, 180] },
];

export const MODES = [
  { id: "story", name: "Story Trail", desc: "Follow the 8-chapter quest chain to the Caldera Warden." },
  { id: "roam", name: "Free Roam", desc: "Every region open. Chart landmarks, hunt relics, no timer." },
  { id: "rush", name: "Waypoint Rush", desc: "Race checkpoint to checkpoint. Each gate adds time; rounds branch." },
];

export const VEHICLES = [
  { id: "cart1", kind: "sailcart", name: "Sailcart", x: 760, y: 2060 },
  { id: "cart2", kind: "sailcart", name: "Sailcart", x: 1980, y: 2180 },
  { id: "cart3", kind: "sailcart", name: "Sailcart", x: 2980, y: 1620 },
  { id: "skiff1", kind: "skiff", name: "Skiff", x: 1860, y: 2530 },
  { id: "skiff2", kind: "skiff", name: "Skiff", x: 2480, y: 2520 },
];
