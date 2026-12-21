import { ACC_SLOTS, PAINT_FX } from "../content/colours.js";
import {
  GARAGE_PICS,
  bgPending,
  fixGarageArrows,
  garageContent,
  garageFake,
  garageReal,
  garageWheel,
  isFolderBox,
  standInPic,
} from "../content/garage-folders.js";
import { PAGE_GAMES } from "../content/page-themes.js";
import { normVal } from "../content/registries.js";
import { ASSET_MAP } from "./assets.js";
import { isCustomKey } from "./custom-box-art.js";
import { loggedInIds, lookupById, refreshTanks, removedIds } from "./game-socket.js";
import {
  BOX15_IMG,
  bgAdd,
  bgBox,
  folderTarget,
  garageAllOn,
  garageFrameFor,
  garageMode,
  garagePicFor,
  openBoxFolder,
  ownedRaw,
} from "./garage-boxes.js";
import {
  addGarageButton,
  buildGarageIndex,
  garageIndexFor,
  renderGarageMaze,
  renderGarageSearch,
  syncGarageButton,
} from "./garage-search.js";
import { hookMapGroups, mapPickNext, watchPickups } from "./map-themes.js";
import { startMazePatterns } from "./maze.js";
import { pageBurst, pageTick } from "./page.js";
import { toast } from "./panel.js";
import { renderList } from "./saved-looks.js";
import { PLAYER_COLOR_MAP, normEntry, saveToStorage, syncActive } from "./storage.js";

export function garageWrite(body) {
  let id = null;
  try {
    id = String((JSON.parse(body).params || [])[0]);
  } catch {}
  const entry = id && PLAYER_COLOR_MAP[id],
    before = entry ? { preset: entry.presets[entry.active], look: structuredClone(entry.presets[entry.active]) } : null;
  const r = garageWriteInner(body);
  if (id) {
    (r ? garageFake : garageReal).add(id);
    garagePid = id;
  }
  if (r && id) {
    const made = PLAYER_COLOR_MAP[id];
    noteGarageUndo(id, true, before || { preset: made.presets[made.active], look: {} });
  } // (a garage change kept in the Color Lab view: which saved look it was on and how it was, for ↶ Undo)
  setTimeout(renderGarageMaze, 0);
  return r;
}
function garageWriteInner(body) {
  let j;
  try {
    j = JSON.parse(body);
  } catch {
    return null;
  }
  const [pidRaw, part, val] = j.params || [];
  const id = String(pidRaw);
  if (!ownedRaw[id]) {
    return null;
  } // haven't seen this tank's real garage: don't guess
  if (j.method === "tanktrouble.garage.setColour") {
    const key = part === "tread" ? "treads" : part;
    if (!["turret", "base", "treads"].includes(key)) {
      return null;
    }
    const v = normVal(val);
    if (!v) {
      return null;
    }
    garageLocal(
      id,
      (p) => {
        p[key] = v;
      },
      true,
    );
  } else {
    if (!ACC_SLOTS.some(([s]) => s === part)) {
      return null;
    }
    // In All everything stays local, even things you own (Real is for changing your real tank)
    if (String(val) === "0") {
      // taking an accessory off
      garageLocal(
        id,
        (p) => {
          p.acc = Object.assign({}, p.acc, { [part]: "0" });
        },
        true,
      );
    } else {
      const mk = /[?&]ttcl=([\w-]+)/.exec(String(val)); // one of Color Lab's own items
      const store = mk ? "ttcl:" + mk[1] : String(val);
      garageLocal(
        id,
        (p) => {
          p.acc = Object.assign({}, p.acc, { [part]: store });
        },
        true,
      );
    }
  }
  return new Response(
    JSON.stringify({ jsonrpc: "2.0", result: { result: true, message: "OK" }, id: j.id != null ? j.id : 1 }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
}
// the garage's tank pictures (the one being dressed and the ones along the bottom)
// the garage's spray cans in a see-through paint: no solid can body behind, and their shading as faint as the can
// (the paint on the can is drawn faint by draw-swap)
export function applySprayCanFx() {
  const gm = garageGame && garageGame.deref(),
    cans = [];
  const walk = (node, depth) => {
    if (!node || depth > 6) {
      return;
    }
    if (node.maskedColour && node.shade) {
      cans.push(node);
    }
    for (const child of node.children || []) {
      walk(child, depth + 1);
    }
  };
  walk(gm && gm.world, 0);
  for (const can of cans) {
    const v = can.colour ? normVal(can.colour.rawValue) : "",
      fx = typeof v === "string" && v.startsWith("p:") ? PAINT_FX[v.slice(2)] : null,
      alpha = fx ? fx.shade : 1;
    if (can.shade.alpha !== alpha) {
      can.shade.alpha = alpha;
    }
    if (fx && !can.__ttclBody) {
      gm.__ttclBlankCan = gm.__ttclBlankCan || gm.make.bitmapData(can.texture.width, can.texture.height);
      can.__ttclBody = can.key;
      can.loadTexture(gm.__ttclBlankCan);
    } else if (!fx && can.__ttclBody) {
      can.loadTexture(can.__ttclBody);
      can.__ttclBody = null;
    } // (cans are reused for other paints: their body goes back)
  }
}
export function readGarageIcons() {
  const gm = garageGame && garageGame.deref(),
    main = gm && gm.state && gm.state.states && gm.state.states.Main;
  if (!main) {
    return [];
  }
  return [
    ...new Set(
      [].concat(
        Object.values(main.tankIconSprites || {}),
        Object.values(main.currentTankIconSprites || {}),
        main.selectedTankIcon ? [main.selectedTankIcon] : [],
      ),
    ),
  ].filter((icon) => icon && typeof icon._updateIcon === "function");
}
// A change that was refused still shows on the garage's tank (the game paints it before asking the server):
// the tank there is put back to how it really is
export async function applyGarageReal(pid) {
  const details = await lookupById(pid).catch(() => null);
  if (!details) {
    return;
  }
  for (const icon of readGarageIcons()) {
    if (String(icon.playerId) !== String(pid)) {
      continue;
    }
    icon.turretColour = details.turretColour;
    icon.treadColour = details.treadColour;
    icon.baseColour = details.baseColour;
    for (const [slot] of ACC_SLOTS) {
      const worn = details[slot + "Accessory"];
      if (worn && String(worn) !== "0") {
        icon.accessories[slot] = worn;
      } else {
        delete icon.accessories[slot];
      }
    }
    try {
      icon._updateIcon();
    } catch {}
  }
}
// ↶ Undo in the garage: each tank's changes, newest last, kept apart for the Color Lab view (the look as it was) and
// Real (what each part wore). Changes made while held, like one 🎲 roll, undo as one step
const undoSteps = {};
let undoHeld = 0,
  undoMuted = false;
export function holdGarageUndo(hold) {
  undoHeld = hold ? Date.now() : 0;
}
export function muteGarageUndo(mute) {
  undoMuted = mute;
}
export function noteGarageUndo(id, lab, step) {
  if (undoMuted) {
    return;
  }
  const key = id + (lab ? ":lab" : ":real"),
    steps = (undoSteps[key] = undoSteps[key] || []),
    last = steps[steps.length - 1];
  if (undoHeld && last && last.held === undoHeld) {
    if (step.real) {
      last.real = last.real.concat(step.real);
    }
    return;
  } // (the same roll: its first look is the one to go back to)
  steps.push(Object.assign({ held: undoHeld }, step));
  if (steps.length > 30) {
    steps.shift();
  }
}
export function readGarageUndo(id, lab, take = true) {
  const steps = undoSteps[id + (lab ? ":lab" : ":real")];
  if (!steps || !steps.length) {
    return null;
  }
  return take ? steps.pop() : steps[steps.length - 1];
}
export const getGarageUndoCount = (id, lab) => (undoSteps[id + (lab ? ":lab" : ":real")] || []).length;
// Edit the tank's active look from the garage. create = make a saved tank if there isn't one yet.
export function garageLocal(id, fn, create) {
  let e = PLAYER_COLOR_MAP[id];
  if (!e) {
    if (!create) {
      return;
    }
    e = PLAYER_COLOR_MAP[id] = normEntry({});
    lookupById(id)
      .then((d) => {
        if (d && d.username && !e.playerName) {
          e.playerName = d.username;
          if (!e.nickname) {
            e.nickname = d.username;
          }
          saveToStorage();
          try {
            renderList();
          } catch {}
        }
      })
      .catch(() => {});
  }
  if (create) {
    e.enabled = true;
  }
  fn(e.presets[e.active]);
  delete e.presets[e.active].fresh;
  syncActive(e); // (changed: it's its own look now)
  saveToStorage();
  removedIds.delete(id);
  try {
    renderList();
  } catch {}
  setTimeout(() => refreshTanks([id]), 60); // redraw it everywhere (the game won't hear about a change it never sent)
}

// The garage is its own little Phaser game. Watching its loader tells us when it opens (to add the
// Real/All button) and lets us hand it the retired box's art.
export let phaserHooked = false,
  garageGame = null;
let garageButtonT = 0;
export function hookPhaser() {
  if (phaserHooked || !window.Phaser || !Phaser.Loader || !Phaser.Loader.prototype.spritesheet) {
    return;
  }
  phaserHooked = true;
  try {
    hookMapGroups();
  } catch {}
  // the main game: watch its game controller for kills (Laika trophies)
  const origStart = Phaser.StateManager && Phaser.StateManager.prototype.start;
  if (origStart) {
    Phaser.StateManager.prototype.start = function (key, ...rest) {
      const r = origStart.call(this, key, ...rest);
      try {
        if (this.game) {
          PAGE_GAMES.add(this.game);
        } // (page themes recolour its buttons and lobby pictures)
        // The garage is opening: if the game's saved copy of a tank's garage was made in the other mode
        // (e.g. fetched by the game before your settings loaded), make it fetch a fresh one.
        if (key === "Game") {
          GAME_STATE = this.states && this.states.Game;
          watchPickups(GAME_STATE);
          if (this.game) {
            startMazePatterns(this.game);
          }
          mapPickNext();
        }
        if (
          key === "Load" &&
          this.game &&
          this.game.parent &&
          this.game.parent.closest &&
          this.game.parent.closest(".garage")
        ) {
          const stale = loggedInIds().filter((id) => !!garageMode[id] !== garageAllOn(id));
          if (stale.length) {
            refreshTanks(stale, true);
          }
          // As its loading finishes the game works out every item's welding-spark points (a long freeze with Color
          // Lab's ~400 items), but they are only needed for an item being put on, so they're worked out then instead
          const ld = this.states && this.states.Load,
            points = ld && ld.accessoryToWelderPoints;
          if (points && points.__ttclLazy) {
            points.__ttclLazy.ready = false;
          } else if (points) {
            const lazy = { ready: false },
              game = this.game,
              skip = [];
            ld.accessoryToWelderPoints = new Proxy(points, {
              get(made, item) {
                if (item === "__ttclLazy") {
                  return lazy;
                }
                if (typeof item !== "string" || item in made) {
                  return made[item];
                }
                if (!lazy.ready) {
                  return skip;
                } // (the loading loop sees every item as done and moves on)
                made[item] = readWelderPoints(game, item);
                return made[item];
              },
            });
          }
        }
        if (
          key === "Main" &&
          this.game &&
          this.game.parent &&
          this.game.parent.closest &&
          this.game.parent.closest(".garage")
        ) {
          const st = this.states && this.states.Main,
            points = this.states && this.states.Load && this.states.Load.accessoryToWelderPoints;
          if (points && points.__ttclLazy) {
            points.__ttclLazy.ready = true;
          }
          watchGarageMain(st);
          keepGarageTank(st);
        }
        if (key !== "Game") {
          // TankTrouble makes a screen's pictures afresh (white), so they're themed before its first frame
          applyPageOnCreate(this.states && this.states[key]);
          pageBurst();
        }
      } catch {} // (a slip here must never stop the game changing screen)
      return r;
    };
  }
  const orig = Phaser.Loader.prototype.spritesheet;
  Phaser.Loader.prototype.spritesheet = function (key, url, ...rest) {
    try {
      if (typeof key === "string" && /^box\d+$/.test(key)) {
        garageGame = this.game ? new WeakRef(this.game) : null; // weak: a closed garage can still be freed
        if (!garageButtonT) {
          garageButtonT = setTimeout(() => {
            garageButtonT = 0;
            addGarageButton();
          }, 0);
        } // (one call for each burst of box pictures the garage loads, not one per box)
        if (key === "box15" && BOX15_IMG) {
          url = BOX15_IMG;
        }
        if (GARAGE_PICS[key]) {
          url = GARAGE_PICS[key];
        } else if (+key.slice(3) >= 9001 && ASSET_MAP && ASSET_MAP.box1) {
          url = ASSET_MAP.box1;
        } // a Color Lab box still being drawn: the plain box for now
      }
    } catch {}
    return orig.call(this, key, url, ...rest);
  };
  const origImage = Phaser.Loader.prototype.image;
  Phaser.Loader.prototype.image = function (key, url, ...rest) {
    try {
      if (typeof url === "string" && url.includes("ttcl=")) {
        const m = /[?&]ttcl=([\w-]+)/.exec(url);
        if (m) {
          garagePicFor(m[1]);
          const big = /^\/?assets\/images\/tankIcon\//.test(url),
            w = +((/\.png@(\d+)/.exec(url) || [])[1] || 640);
          const pic = big ? garageFrameFor(m[1], w) : GARAGE_PICS["i:" + m[1]];
          if (pic) {
            url = pic;
          } else if (isCustomKey(m[1])) {
            url = standInPic(m[1], big, w);
            (bgPending[m[1]] = bgPending[m[1]] || []).push({ lk: key, big, w });
            bgAdd(m[1], big);
          } // not drawn yet: a plain stand-in (never the game's own, e.g. the Halloween paint), swapped once drawn
        }
      }
    } catch {} // (a slip here leaves the game's own picture)
    return origImage.call(this, key, url, ...rest);
  };
}
// Scroll arrows on a box with more items than fit in one row: after a box opens, make sure they're showing.
// (With fast garage timings the game can hide them right after showing them, e.g. on the first box.)
// Which tank the garage has open: the game's own selection (the tank icons along the top). Every garage
// option (Real / All, 🎲, Find, Pattern in-maze) works on that tank only.
let garageMainRef = null,
  garageSel = null,
  garageWant = null;
export const wantGarageBox = (id) => {
  garageWant = id;
};
export function selPid() {
  try {
    const st = garageMainRef && garageMainRef.deref();
    if (st && st.selectedPlayerId != null && st.game && st.game.isBooted !== false) {
      return String(st.selectedPlayerId);
    }
  } catch {}
  return garagePid;
}
export function onGarageTank() {
  // the open tank changed: its own search list, buttons and name
  const id = selPid();
  if (!id || id === garageSel) {
    return;
  }
  garageSel = id;
  garageWant = id;
  if (garageContent[id] && garageContent[id] !== garageIndexFor) {
    buildGarageIndex(garageContent[id]);
  } // (not again when the index was just built from this same content as it arrived)
  const b = document.querySelector(".garage form button.ttcl-garage");
  if (b) {
    syncGarageButton(b);
  }
  renderGarageMaze();
  const rp = document.getElementById("ttcl-grnd");
  if (rp) {
    rp.remove();
  }
  const gs = document.getElementById("ttcl-gsearch");
  if (gs && gs.dataset.f === "looks") {
    renderGarageSearch();
  } // (that tank's own looks)
  const gl = document.getElementById("ttcl-glooks");
  if (gl && gl._redraw) {
    gl._redraw();
  }
}
function keepGarageTank(st) {
  // the garage restarting (after Real / All) opens the first tank again: go back to the one you had open
  if (!st) {
    return;
  }
  garageMainRef = new WeakRef(st);
  garageSel = null;
  let n = 0;
  const t = setInterval(() => {
    n++;
    try {
      if (st.selectedPlayerId != null) {
        clearInterval(t);
        if (
          garageWant &&
          String(st.selectedPlayerId) !== garageWant &&
          st.tankIconSprites &&
          st.tankIconSprites[garageWant] &&
          typeof st._setTankIconSelection === "function"
        ) {
          st._setTankIconSelection(st.tankIconSprites[garageWant], st);
        }
        onGarageTank();
      }
    } catch {
      clearInterval(t);
    }
    if (n > 60) {
      clearInterval(t);
    }
  }, 50);
}
export function placeGarageBar() {
  try {
    const form = document.querySelector(".garage form");
    if (!form) {
      return;
    }
    const done = form.querySelector("button[type=submit]"),
      st = garageMainRef && garageMainRef.deref(),
      gm = st && st.game;
    const cv = (gm && gm.canvas) || document.querySelector(".garage canvas");
    if (!done || !cv || !cv.isConnected) {
      return;
    }
    const bar = form.contains(cv) ? done.parentNode : form;
    if (!bar || bar.contains(cv)) {
      return;
    }
    const r = cv.getBoundingClientRect();
    if (r.height < 200) {
      return;
    }
    const prev = parseFloat(bar.dataset.ttclLift || "0"),
      top0 = done.getBoundingClientRect().top - prev; // where the row sits without our lift
    const want = r.top + r.height * 0.725 + 5;
    const lift = Math.max(-r.height * 0.4, Math.min(0, Math.round(want - top0)));
    if (Math.abs(lift - prev) < 1) {
      return;
    }
    bar.dataset.ttclLift = String(lift);
    bar.style.transform = lift ? "translateY(" + lift + "px)" : "";
    if (!bar.style.position) {
      bar.style.position = "relative";
    }
    bar.style.zIndex = "2";
  } catch {}
}
function applyPageOnCreate(st) {
  if (!st || st.__ttclPageCreate || typeof st.create !== "function") {
    return;
  }
  st.__ttclPageCreate = true;
  const orig = st.create;
  st.create = function (...a) {
    const r = orig.apply(this, a);
    try {
      pageTick();
    } catch {}
    return r;
  };
}
// An item's welding-spark points, as the game works them out: its picture on a 640 x 384 tank, sampled on a 10 px grid
// with up to 10 px of jitter, keeping the samples that land on the item
function readWelderPoints(game, key) {
  if (!game || !game.cache || !game.cache.checkImageKey(key + "preprocess")) {
    return undefined;
  }
  const canvas = document.createElement("canvas");
  canvas.width = 640;
  canvas.height = 384;
  const g = canvas.getContext("2d", { willReadFrequently: true });
  g.drawImage(game.cache.getImage(key + "preprocess"), 0, 0);
  const alpha = g.getImageData(0, 0, 640, 384).data,
    points = [];
  for (let i = 0; i < 64; i++) {
    for (let j = 0; j < 38; j++) {
      const x = Math.floor((i + 0.5) * 10 + (Math.random() * 2 - 1) * 10),
        y = Math.floor((j + 0.5) * 10 + (Math.random() * 2 - 1) * 10);
      if (alpha[(y * 640 + x) * 4 + 3] > 0) {
        points.push({ x: x / 640 - 0.5, y: y / 384 - 0.5 });
      }
    }
  }
  return points;
}
function watchGarageMain(st) {
  if (!st || st.__ttclWatched || typeof st._setBoxSelection !== "function") {
    return;
  }
  st.__ttclWatched = true;
  const create = st.create;
  st.create = function (...a) {
    try {
      const made = create.apply(this, a);
      st.__ttclTries = 0;
      return made;
    } catch {
      const game = this.game;
      st.__ttclTries = (st.__ttclTries || 0) + 1;
      if (st.__ttclTries <= 3) {
        setTimeout(() => {
          if (game && game.state && !game.pendingDestroy) {
            game.state.start("Load");
          }
        }, 1000);
        return;
      }
      st.__ttclTries = 0;
      toast("The garage couldn't load. Try opening it again", true);
      const done = document.querySelector(".garage form button[type=submit]");
      if (done) {
        done.click();
      }
    }
  }; // (a tank's garage that didn't arrive, from TankTrouble or a reload that crossed one still loading: loaded again up to 3 times, then the garage closes instead of freezing on Loading)
  garageWheel(st);
  if (typeof st._setTankIconSelection === "function") {
    const ot = st._setTankIconSelection;
    st._setTankIconSelection = function (e, t) {
      const r = ot.call(this, e, t);
      setTimeout(onGarageTank, 0);
      return r;
    };
  }
  const orig = st._setBoxSelection;
  st._setBoxSelection = function (e, t) {
    const S0 = t || this;
    if (e && e.getId && isFolderBox(e.getId())) {
      // a folder box: open the folder (the game's own first-box auto-open skips past it)
      if (S0.openBoxEvent && S0.currentBoxSprites && e === S0.currentBoxSprites[0]) {
        const next = S0.currentBoxSprites.find((x) => x && x.getId && !isFolderBox(x.getId()));
        try {
          S0.game.time.events.remove(S0.openBoxEvent);
        } catch {}
        S0.openBoxEvent = null;
        return next ? st._setBoxSelection.call(this, next, t) : undefined;
      }
      const to = folderTarget(e.getId());
      if (to) {
        openBoxFolder(to);
      }
      return;
    }
    const r = orig.call(this, e, t),
      S = t || this;
    try {
      if (e && e.getId) {
        bgBox(e.getId());
      }
    } catch {}
    [400, 900, 1600].forEach((ms) => setTimeout(() => fixGarageArrows(S), ms));
    return r;
  };
}
// Garage: "Pattern in-maze" switches for the garage tank's patterned parts, next to Real / All
let garagePid = null;
export const noteGaragePid = (id) => {
  garagePid = id;
};
// Dimitriums (the game's diamond currency, collectible type 11) picked up in online games: a server
// "collectible destroyed" message (type 8) names who took it; the game still knows what it was at that moment.
export let GAME_STATE = null;

export function startGarage() {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => hookPhaser());
  } else {
    setTimeout(() => hookPhaser(), 0);
  }
}
