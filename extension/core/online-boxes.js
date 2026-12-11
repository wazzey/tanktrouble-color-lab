import { GX_ACC, GX_PAINT } from "../content/colours.js";
import { CAN_FADE, SIDE_ART, SIDE_PARTS } from "../content/custom-boxes.js";
import { BOX_ART_REV } from "../content/garage-folders.js";
import { boxOpen } from "./achievements.js";
import { TROPHIES } from "../content/laika-trophies.js";
import { isCustomKey, readPreBoxes } from "./custom-box-art.js";
import { GAME_STATE } from "./garage.js";
import { shareCall } from "./look-sharing.js";
import { SETTINGS } from "./storage.js";

// ---------- Boxes sent online ----------
// A box the owner sends from the DEV copy as finished pictures (Pre-release), for beta copies only, without an update.
// A beta copy reads the list once each time the page loads (the online check's first answer). When it's the same as
// last time nothing happens; when it changed, only the pictures it doesn't have yet are downloaded, one at a time and
// never during a round, and kept in the browser, so the box still shows offline. A copy without beta gets the same
// list only to draw testers' tanks: the box stays shut and its paints stay out of the paint lists (onlineUsable).
// The items and paints then go through the same drawing as Color Lab's own.
export const ONLINE_ITEMS = {}, // key -> { slot, name, at, info, pics }
  ONLINE_PAINTS = [], // the paints and plain colours of the Pre-release box sent online
  PRE_BOXES = {}; // the smaller boxes inside the Pre-release folder: id -> { name, paints }, from the DEV copy or sent online
const SAVED = "ttclOnlineBoxes";
const onlineOn = () => !DEV_BUILD || SETTINGS.devOff; // (the DEV copy has the boxes' source; with dev options off it acts as a public copy)
export const onlineUsable = (key) => !ONLINE_ITEMS[key] || boxOpen(ONLINE_ITEMS[key].box); // (a Pre-release paint only where its box is open: beta)

export function startOnlineBoxes(open) {
  if (!onlineOn()) {
    return;
  }
  try {
    const saved = JSON.parse(localStorage.getItem(SAVED) || "[]"),
      kept = saved.filter((box) => open.includes(String(box.box)));
    applyOnlineList(kept);
    if (kept.length !== saved.length) {
      localStorage.setItem(SAVED, JSON.stringify(kept));
      readOnlinePictures().catch(() => {});
    } // (a box this copy may no longer open: its saved list and pictures go)
  } catch {}
}
// the online check's first answer after the page loads
export function readOnlineList(list) {
  if (!onlineOn() || !Array.isArray(list)) {
    return;
  }
  const sig = JSON.stringify(list);
  let saved = null;
  try {
    saved = localStorage.getItem(SAVED);
  } catch {}
  if (sig !== saved) {
    try {
      localStorage.setItem(SAVED, sig);
    } catch {}
    applyOnlineList(list);
  }
  readOnlinePictures().catch(() => {});
}
// The Pre-release keys in a look that this copy doesn't know: its paints ("p:<key>") and items ("ttcl:<key>")
export function readLookKeys(look) {
  const keys = [];
  if (!look || typeof look !== "object") {
    return keys;
  }
  for (const value of [look.turret, look.base, look.treads, look.bullet, ...Object.values(look.acc || {})]) {
    const match = /^(?:p|ttcl):([a-z0-9-]+)/.exec(String(value));
    if (
      match &&
      !/^\d+$/.test(match[1]) &&
      !isCustomKey(match[1]) &&
      !TROPHIES.some((trophy) => trophy.key === match[1])
    ) {
      keys.push(match[1]);
    }
  }
  return keys;
}
// Pre-release items and paints seen on a tank, for drawing only (a copy without beta). The server answers only for ones
// someone wears, and they're kept in their shut box, so they never reach a garage, a paint list or search. A key the
// server didn't give is asked about again a minute later at most (an ex-tester's preset is shown once it's shared again);
// gives back the keys it found. A key already being asked about waits for that answer instead of asking again
const drawAsked = {}; // key -> { at, asking }
export async function readDrawOnly(keys) {
  if (!onlineOn()) {
    return [];
  }
  const now = Date.now(),
    waits = [],
    wanted = [];
  for (const key of new Set(keys)) {
    const asked = drawAsked[key];
    if (ONLINE_ITEMS[key]) {
      continue;
    }
    if (asked && asked.asking) {
      waits.push(asked.asking);
    } else if (!(asked && now - asked.at < 60000)) {
      wanted.push(key);
    }
  }
  if (wanted.length) {
    const asking = shareCall({ op: "oinfo", ids: wanted })
      .catch(() => null)
      .then((r) => {
        const items = (r && r.ok && r.data && Array.isArray(r.data.items) && r.data.items) || [],
          found = [];
        for (const item of items) {
          if (!item.box || !wanted.includes(item.key) || ONLINE_ITEMS[item.key]) {
            continue;
          }
          const info = item.info || {};
          ONLINE_ITEMS[item.key] = Object.assign({ drawOnly: true }, item);
          if (item.slot === "paint") {
            GX_PAINT[item.key] = { name: item.name, avg: info.avg };
            if (Array.isArray(info.can)) {
              CAN_FADE[item.key] = info.can;
            }
          } else {
            GX_ACC[item.key] = { slot: item.slot, name: item.name, box: item.box };
          }
          found.push(item.key);
        }
        for (const key of wanted) {
          drawAsked[key].asking = null;
        }
        return found;
      });
    for (const key of wanted) {
      drawAsked[key] = { at: now, asking };
    }
    waits.push(asking);
  }
  const found = (await Promise.all(waits)).flat();
  return [...new Set(found)].filter((key) => keys.includes(key));
}
function applyOnlineList(list) {
  for (const key in ONLINE_ITEMS) {
    if (ONLINE_ITEMS[key].drawOnly) {
      continue;
    } // (drawing only: kept for the tanks wearing it)
    delete GX_ACC[key];
    delete GX_PAINT[key];
    delete CAN_FADE[key];
    delete SIDE_ART[key];
    delete SIDE_PARTS[key];
    delete ONLINE_ITEMS[key];
  }
  for (const id in PRE_BOXES) {
    if (PRE_BOXES[id].online) {
      delete PRE_BOXES[id];
    }
  }
  ONLINE_PAINTS.length = 0;
  for (const box of list) {
    let sent = box.at;
    const groups = (box.info && Array.isArray(box.info.groups) && box.info.groups) || [];
    for (const group of groups) {
      PRE_BOXES[box.box + "-" + group.id] = { name: group.name, paints: [...(group.colours || [])], online: true };
    } // (copies before 1.5.4 don't read these: they get every item and colour in the one box)
    for (const item of box.items || []) {
      const info = item.info || {},
        home = PRE_BOXES[box.box + "-" + info.group] ? box.box + "-" + info.group : box.box;
      ONLINE_ITEMS[item.key] = Object.assign({ box: box.box }, item);
      sent = Math.max(sent, item.at, ...Object.values(item.pics || {}));
      if (item.slot === "paint") {
        GX_PAINT[item.key] = { name: item.name, avg: info.avg };
        if (Array.isArray(info.can)) {
          CAN_FADE[item.key] = info.can;
        }
        (home === box.box ? ONLINE_PAINTS : PRE_BOXES[home].paints).push("p:" + item.key);
      } else {
        GX_ACC[item.key] = { slot: item.slot, name: item.name, box: home };
      }
    }
    if (!groups.length) {
      ONLINE_PAINTS.push(...((box.info && box.info.colours) || []));
    }
    BOX_ART_REV[box.box] = "online-" + sent; // (the garage's saved pictures of the box are drawn again when it changes)
  }
  readPreBoxes();
}
// an item's pictures (worn and shelf), or a paint's (its picture, side view and picture for each part), as addresses
export async function readOnlineArt(key) {
  const item = ONLINE_ITEMS[key],
    pics = item.pics || {};
  if (item.slot !== "paint") {
    const [art, icon] = await Promise.all([readOnlinePic(key, "", item.at), readOnlinePic(key, "icon", item.at)]);
    return { art, icon };
  }
  const [art, side, parts] = await Promise.all([
    readOnlinePic(key, "", item.at),
    pics.side ? readOnlinePic(key, "side", pics.side) : null,
    pics.parts ? readOnlinePic(key, "parts", pics.parts) : null,
  ]);
  if (side) {
    SIDE_ART[key] = side;
  }
  if (parts) {
    SIDE_PARTS[key] = parts;
  }
  return { art };
}

// ---- the pictures, kept in the browser (a database of their own) ----
const picStore = () =>
  new Promise((res, rej) => {
    const r = indexedDB.open("ttcl-online", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("pics");
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
const readStored = (db, name) =>
  new Promise((res) => {
    const r = db.transaction("pics").objectStore("pics").get(name);
    r.onsuccess = () => res(r.result || null);
    r.onerror = () => res(null);
  });
const picUrls = {};
async function readOnlinePic(key, part, at) {
  const name = "oitem/" + key + (part ? "." + part : "") + ".png?v=" + at;
  if (picUrls[name]) {
    return picUrls[name];
  }
  const db = await picStore();
  let blob = await readStored(db, name);
  if (!blob) {
    const r = await shareCall({ op: "opic", name });
    const url = r && r.ok && r.data && r.data.url;
    if (!url) {
      db.close();
      return null;
    }
    const bytes = atob(url.slice(url.indexOf(",") + 1));
    const data = new Uint8Array(bytes.length);
    for (let i = 0; i < bytes.length; i++) {
      data[i] = bytes.charCodeAt(i);
    }
    blob = new Blob([data], { type: "image/png" });
    db.transaction("pics", "readwrite").objectStore("pics").put(blob, name);
  }
  db.close();
  return (picUrls[name] = URL.createObjectURL(blob));
}
const readInRound = () =>
  GAME_STATE && GAME_STATE.game && GAME_STATE.game.state && GAME_STATE.game.state.current === "Game";
// every picture of the boxes sent online, downloaded in the background if it isn't kept yet (slower during a round), and the old ones dropped
async function readOnlinePictures() {
  const wanted = [];
  for (const key in ONLINE_ITEMS) {
    const item = ONLINE_ITEMS[key];
    wanted.push([key, "", item.at]);
    if (item.slot !== "paint") {
      wanted.push([key, "icon", item.at]);
    }
    for (const part in item.pics || {}) {
      wanted.push([key, part, item.pics[part]]);
    }
  }
  const names = new Set(wanted.map(([key, part, at]) => "oitem/" + key + (part ? "." + part : "") + ".png?v=" + at));
  const db = await picStore();
  const kept = await new Promise((res) => {
    const r = db.transaction("pics").objectStore("pics").getAllKeys();
    r.onsuccess = () => res(r.result || []);
    r.onerror = () => res([]);
  });
  const store = db.transaction("pics", "readwrite").objectStore("pics");
  for (const name of kept) {
    if (!names.has(name)) {
      store.delete(name);
    }
  }
  db.close();
  for (const [key, part, at] of wanted) {
    if (kept.includes("oitem/" + key + (part ? "." + part : "") + ".png?v=" + at)) {
      continue;
    }
    await readOnlinePic(key, part, at);
    await new Promise((r) => setTimeout(r, readInRound() ? 2000 : 300)); // (during a round only one small picture every 2 seconds, so the game never feels it)
  }
}
