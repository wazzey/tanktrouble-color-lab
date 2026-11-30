import { TTOC_THEMES } from "./box-ttoc.js";

// ---------- hidden Laika trophies ----------
// Boxes everyone gets (the DEV build's preview mode opens every box). Galaxy and Arsenal also appear once a reward is earned.
export const PUBLIC_BOXES = new Set([
  "spectral",
  "galaxy",
  "elements",
  "materials",
  "glass",
  "backer",
  "glassfx", // (Glass and Transparent versions of items: no box of their own, made with the item effect switch)
  "backerfx", // (players' own two-tone Backer Treads: the same)
  "gamepaint", // (Backer Treads in TankTrouble's pattern paints: shown in the game's own boxes)
  "holo",
  "heaven",
  "shadow",
  "hacker",
  "eyewear",
  "sakura",
  "racing",
  "graffiti",
  "deepsea",
  "sweets",
  "arcade",
  "safari",
  "steampunk",
  "kingdom",
  "wildwest",
  "tropical",
  "mech",
  "casino",
  "ninja",
  "agent",
  "cursed",
  "streetwear",
  "betabw",
  "betash",
  "betagx",
  "betahv",
  "betahk",
  "betaho",
  "betaop",
  "betacu",
]);
for (const t of TTOC_THEMES) {
  PUBLIC_BOXES.add(t.id);
}
// kind: what counts. 'laika'/'dimitri' = kills of that AI in a row without being destroyed; 'weapon' = kills with
// those weapon types (the game's numbers: 0 laser, 1 double barrel, 2 shotgun, 3 homing missile, 4 mine, 5 gatling).
// box: which Color Lab box the reward lives in; slot: where the reward is worn.
export const TROPHIES = [
  {
    key: "dimitrium",
    id: "9050",
    kind: "laika",
    need: 50,
    box: "galaxy",
    slot: "front",
    item: "Gunmetal Bone",
    name: "Heel, Laika!",
    text: "Destroyed Laika 50 times in a row without being destroyed. Reward: the Gunmetal Bone",
  },
  {
    key: "galaxy",
    id: "9100",
    kind: "laika",
    need: 100,
    box: "galaxy",
    slot: "front",
    item: "Galaxy Bone",
    name: "Lost in Space",
    text: "Destroyed Laika 100 times in a row without being destroyed. Reward: the Galaxy Bone",
  },
  {
    key: "supernova",
    id: "9200",
    kind: "laika",
    need: 200,
    box: "galaxy",
    slot: "front",
    item: "Supernova Bone",
    name: "Supernova",
    text: "Destroyed Laika 200 times in a row without being destroyed. Reward: the Supernova Bone",
  },
  {
    key: "dimitri-bone",
    id: "9350",
    kind: "dimitrium",
    need: 3,
    box: "arsenal",
    slot: "front",
    item: "Dimitrium Bone",
    name: "Comrade Crusher",
    text: "Grabbed 3 Dimitriums in a row, one a round, without anyone else getting one in between. Reward: the Dimitrium Bone",
  },
  {
    key: "laser-emitter",
    id: "9400",
    kind: "weapon",
    weapons: [0],
    need: 100,
    box: "arsenal",
    slot: "barrel",
    item: "Laser Emitter",
    name: "Laser Show",
    text: "Destroyed 100 tanks with the laser. Reward: the Laser Emitter",
    alt: "laser-halo",
    altSlot: "turret",
    altItem: "Laser Halo",
  },
  {
    key: "gold-launcher",
    id: "9401",
    kind: "weapon",
    weapons: [3],
    need: 100,
    box: "arsenal",
    slot: "back",
    item: "Golden Launcher",
    name: "Fire and Forget",
    text: "Destroyed 100 tanks with homing missiles. Reward: the Golden Launcher",
    alt: "gold-rocket",
    altSlot: "back",
    altItem: "Golden Booster",
  },
  {
    key: "mine-ball",
    id: "9402",
    kind: "weapon",
    weapons: [4],
    need: 100,
    box: "arsenal",
    slot: "back",
    item: "Spiked Mine",
    name: "Minefield",
    text: "Destroyed 100 tanks with mines. Reward: the Spiked Mine",
    alt: "spike-mine",
    altSlot: "back",
    altItem: "Spiked Mine (classic)",
  },
  {
    key: "gatling-gold",
    id: "9403",
    kind: "weapon",
    weapons: [5],
    need: 100,
    box: "arsenal",
    slot: "barrel",
    item: "Golden Gatling",
    name: "Spin to Win",
    text: "Destroyed 100 tanks with the gatling gun. Reward: the Golden Gatling",
    alt: "gold-gatling",
    altSlot: "barrel",
    altItem: "Golden Gatling (classic)",
  },
  {
    key: "ammo-belt",
    id: "9404",
    kind: "weapon",
    weapons: [1, 2],
    need: 100,
    box: "arsenal",
    slot: "front",
    item: "Ammo Belt",
    name: "Buckshot",
    text: "Destroyed 100 tanks with the shotgun or double barrel. Reward: the Ammo Belt",
    alt: "shell-belt",
    altSlot: "front",
    altItem: "Shell Belt",
  },
];
// every wearable reward of a trophy: its item, plus the earlier drawn ("classic") version where there is one
export const rewardsOf = (t) =>
  (t.noItem ? [] : [[t.key, t.slot, t.item]])
    .concat(t.alt ? [[t.alt, t.altSlot, t.altItem]] : [])
    .concat(t.extra || []);
export const BONE_KEYS = new Set(["dimitrium", "galaxy", "supernova", "dimitri-bone"]); // made from the gold bone
export const trophyById = (id) => TROPHIES.find((t) => t.id === String(id));
export const trophyByKey = (k) =>
  TROPHIES.find((t) => t.key === k || t.alt === k || (t.extra || []).some((r) => r[0] === k));
export const isTrophyVal = (v) => typeof v === "string" && v.startsWith("ttcl:");
