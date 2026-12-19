import { GX_PAINT, isPat, normHex, patId } from "../content/colours.js";
import { loadImg } from "../content/images.js";
import {
  BULLET_COLOR,
  BULLET_STYLE,
  MAP_THEMES,
  SHIELD_COLOR,
  bulletArt,
  bulletAsked,
  bulletOnFloor,
  bulletReal,
  bulletTex,
  crateGlyph,
  gameSeasonNow,
  mapBag,
  mapFrame,
  mapNoise,
  mapSheets,
  mapThemeList,
  readFloorTones,
  rimFor,
  shapeRim,
  tintNum,
  wallSym,
} from "../content/maps.js";
import { OBJ_CRATES } from "../content/maps-more.js";
import { BULLET_MOTION, FACE_TRAVEL, glFresh } from "../content/maze-patterns.js";
import { flatHex, toCss } from "../content/registries.js";
import { getAssetMap } from "./assets.js";
import { loggedInIds, lookupById } from "./game-socket.js";
import { laikaSkinChanged } from "./laika-look.js";
import { SHARED, VIEW_REAL, getOverride, shareSee } from "./look-sharing.js";
import { forgetMazeTanks, mazeGame, mazePatternTick, patternSourceFor, perfOn } from "./maze.js";
import { origFetch } from "./network.js";
import { mapT, pageForMaze } from "./page.js";
import { SETTINGS, saveSettings } from "./storage.js";

// Aim lines and laser beams are drawn in the tank's turret colour: on a Color Lab map whose floor is close to that colour
// (Laika's black turret on Code Rain) they'd vanish, so there they're drawn lighter / darker, like the map's bullets
export let MAP_FLOOR_NOW = null,
  MAP_SHOT_STYLE = null;
let mapFloorBase = null; // (the floor's own colours, before the game tints it)

// ---------- Map themes and bullet skins ----------
export let mapTheme = null,
  mapCycle = 0,
  mapGameRef = null,
  mapNext; // mapNext: the next round's map, picked as the last one ends (undefined: not picked yet)
function pickMapTheme() {
  // the theme for a new round, from the settings
  {
    const gs = gameSeasonNow();
    if (gs && SETTINGS.keepSeason && SETTINGS.keepSeason[gs]) {
      return null;
    }
  } // you'd rather have the game's own Halloween / Christmas maze
  {
    const pk = pageForMaze();
    if (pk) {
      return pk;
    }
  } // a fixed or daily page theme the maze follows too
  const mode = SETTINGS.mapMode || "game";
  if (mode === "game" || SETTINGS.perfMode === "game") {
    return null;
  }
  if (mode === "fixed") {
    return MAP_THEMES[SETTINGS.mapFixed] ? SETTINGS.mapFixed : null;
  }
  const pool = (Array.isArray(SETTINGS.mapPool) && SETTINGS.mapPool.length ? SETTINGS.mapPool : mapThemeList()).filter(
    (k) => MAP_THEMES[k],
  );
  if (!pool.length) {
    return null;
  }
  if (mode === "cycle") {
    return pool[mapCycle++ % pool.length];
  }
  // random: every map in the pool comes up once before any repeats (a shuffled deck), never the same map twice in a row
  const key = pool.join(",");
  if (mapBag.key !== key) {
    mapBag.key = key;
    mapBag.left = [];
  }
  if (!mapBag.left.length) {
    const d = pool.slice();
    for (let i = d.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [d[i], d[j]] = [d[j], d[i]];
    }
    const gap = Math.min(5, Math.floor(d.length / 3)),
      recent = new Set(mapBag.recent.slice(-gap)); // a map seen in the last few rounds isn't dealt again straight after a reshuffle
    for (let t = 0; t < gap && d.length > gap * 2; t++) {
      const i = d.slice(0, gap).findIndex((k) => recent.has(k));
      if (i < 0) {
        break;
      }
      d.push(d.splice(i, 1)[0]);
    }
    mapBag.left = d;
  }
  const k = mapBag.left.shift();
  mapBag.last = k;
  mapBag.recent.push(k);
  if (mapBag.recent.length > 8) {
    mapBag.recent.shift();
  }
  return k;
}
function customMazeKept(game) {
  // a player-made maze keeps its creator's colours and the game's bullets (yours and everyone's) unless "Theme custom mazes" is on
  if (SETTINGS.customMazeThemes === true) {
    return false;
  }
  const st = game.state.states.Game;
  if (st && st.maze) {
    return st.maze.isCustom() === true;
  }
  return false;
}
export function mapPickNext() {
  // choose the next round's map early, so Laika's tank is dressed for it before the round starts
  const mode = SETTINGS.mapMode || "game";
  if (mode === "game" || mode === "fixed") {
    mapNext = undefined;
    return;
  }
  if (mapNext === undefined) {
    mapNext = pickMapTheme();
    readyMapSheet(mapNext).catch(() => {});
  }
  try {
    laikaSkinChanged();
  } catch {}
}
let STD_FLOOR = null;
function stdFloorAvg(game, base) {
  try {
    if (STD_FLOOR) {
      return STD_FLOOR;
    }
    const fr = mapFrame(game, "floor0-0"),
      src = base && (base.__ttclMapOrig || base.source);
    if (!fr || !src) {
      return null;
    }
    const c = document.createElement("canvas");
    c.width = fr.w;
    c.height = fr.h;
    const cg = c.getContext("2d", { willReadFrequently: true });
    cg.drawImage(src, fr.x, fr.y, fr.w, fr.h, 0, 0, fr.w, fr.h);
    return (STD_FLOOR = readFloorTones(cg.getImageData(0, 0, fr.w, fr.h).data));
  } catch {
    return null;
  }
} // (the game's own floor: mines, aim lines and bullets are kept visible on it too)
function buildMapSheet(game, base, key) {
  const T = mapT(key),
    src = base.__ttclMapOrig || base.source;
  if (!T || !src || !src.width) {
    return null;
  }
  const shots = !!T.bullet && bulletMode() !== "normal",
    id =
      (src.src || base.uid || 0) +
      "|" +
      key +
      "|" +
      T.shade +
      "|" +
      shots +
      "|" +
      (SETTINGS.bulletPatterns !== false) +
      "|" +
      (SETTINGS.crateStyle !== "box" && !perfOn() ? "o" : "b") +
      "|" +
      (SETTINGS.plainMaps === true);
  if (mapSheets[id]) {
    return mapSheets[id];
  }
  const sheet = document.createElement("canvas");
  sheet.width = src.width;
  sheet.height = src.height;
  const sg = sheet.getContext("2d", { willReadFrequently: true }); // (read back for each floor tile edge)
  sg.drawImage(src, 0, 0);
  const fd = game.cache.getFrameData("game");
  if (!fd) {
    return null;
  }
  const piece = (fr, draw) => {
    const c = document.createElement("canvas");
    c.width = fr.w;
    c.height = fr.h;
    const g = c.getContext("2d");
    draw(g, fr.w, fr.h);
    sg.clearRect(fr.x, fr.y, fr.w, fr.h);
    sg.drawImage(c, fr.x, fr.y);
  };
  const padEdges = (fr) => {
    // the game's sheet repeats each floor tile's edge 2px round it, so a tile drawn scaled down has no seam.
    // That border still held the game's own floor, which showed as thin lines between tiles, so it's redone from the new tile
    const x0 = Math.max(0, fr.x - 2),
      y0 = Math.max(0, fr.y - 2),
      x1 = Math.min(sheet.width, fr.x + fr.w + 2),
      y1 = Math.min(sheet.height, fr.y + fr.h + 2),
      w = x1 - x0,
      was = document.createElement("canvas");
    was.width = w;
    was.height = y1 - y0;
    const wg = was.getContext("2d", { willReadFrequently: true });
    wg.drawImage(src, x0, y0, w, y1 - y0, 0, 0, w, y1 - y0);
    const o = wg.getImageData(0, 0, w, y1 - y0).data,
      d = sg.getImageData(x0, y0, w, y1 - y0),
      p = d.data;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        if (x >= fr.x && x < fr.x + fr.w && y >= fr.y && y < fr.y + fr.h) {
          continue;
        }
        const i = ((y - y0) * w + (x - x0)) * 4,
          j =
            ((Math.min(fr.y + fr.h - 1, Math.max(fr.y, y)) - y0) * w +
              (Math.min(fr.x + fr.w - 1, Math.max(fr.x, x)) - x0)) *
            4;
        const copied =
          Math.abs(o[i] - o[j]) + Math.abs(o[i + 1] - o[j + 1]) + Math.abs(o[i + 2] - o[j + 2]) < 24 &&
          Math.abs(o[i + 3] - o[j + 3]) < 8;
        if (o[i + 3] !== 0 && !copied) {
          continue;
        } // (part of something else on the sheet)
        p[i] = p[j];
        p[i + 1] = p[j + 1];
        p[i + 2] = p[j + 2];
        p[i + 3] = p[j + 3];
      }
    }
    sg.putImageData(d, x0, y0);
  };
  const orig = (name) => mapFrame(game, name);
  let fav = null;
  const floorAvg = () => {
    if (fav) {
      return fav;
    }
    try {
      const f0 = orig("floor0-0") || { w: 100, h: 100 },
        c = document.createElement("canvas");
      c.width = f0.w;
      c.height = f0.h;
      const cg = c.getContext("2d", { willReadFrequently: true });
      T.floor(cg, 0, f0.w, f0.h, src, orig);
      fav = readFloorTones(cg.getImageData(0, 0, f0.w, f0.h).data) || [200, 200, 200];
    } catch {
      fav = [200, 200, 200];
    }
    return fav;
  }; // the floor's average colour
  const glyphs = [];
  for (let n = 0; orig("crate0-" + n); n++) {
    glyphs.push(crateGlyph(src, orig("crate0-" + n), n));
  } // (every weapon the game has a crate for, new ones included)
  for (const f of fd.getFrames()) {
    const n = f.name,
      fr = { x: f.x, y: f.y, w: f.width, h: f.height };
    if (f.rotated) {
      continue;
    }
    let m;
    if ((m = /^floor(\d+)-(\d+)$/.exec(n))) {
      if (m[1] === "0" && T.keepStandard) {
        continue;
      }
      piece(fr, (g, w, h) => {
        if (SETTINGS.plainMaps === true) {
          const [r, gr, b] = floorAvg();
          g.fillStyle = `rgb(${r},${gr},${b})`;
          g.fillRect(0, 0, w, h);
          return;
        }
        T.floor(g, +m[2], w, h, src, orig);
      });
      padEdges(fr);
    } else if (/^space\d+-\d+$/.test(n)) {
      piece(fr, (g, w, h) => (T.space ? T.space(g, w, h, src, orig) : null));
    } else if (/^(border|wallDecoration)\d+-\d+$/.test(n)) {
      piece(fr, () => {});
    } else if ((m = /^wall(\d+)-\d+$/.exec(n))) {
      if (m[1] === "0" && T.keepStandard) {
        continue;
      }
      piece(fr, (g, w, h) => {
        g.save();
        g.translate((w - 216) / 2, (h - 16) / 2);
        g.drawImage(wallSym(T, src, orig), 0, 0);
        g.restore();
        if (SETTINGS.plainMaps === true) {
          // plain walls: one of the wall's own colours, same shape
          const d = g.getImageData(0, 0, w, h).data,
            fl = floorAvg(),
            floorLum = 0.3 * fl[0] + 0.59 * fl[1] + 0.11 * fl[2],
            tally = {};
          let count = 0;
          for (let i = 0; i < d.length; i += 4) {
            if (d[i + 3] > 128) {
              const k = (d[i] >> 4) + "," + (d[i + 1] >> 4) + "," + (d[i + 2] >> 4),
                t = tally[k] || (tally[k] = [0, 0, 0, 0]);
              t[0] += d[i];
              t[1] += d[i + 1];
              t[2] += d[i + 2];
              t[3]++;
              count++;
            }
          }
          // the wall's most common colour, unless it hardly shows on the floor: then the one that stands out most
          const gapOf = (t) => Math.abs((0.3 * t[0] + 0.59 * t[1] + 0.11 * t[2]) / t[3] - floorLum),
            main = Object.values(tally)
              .filter((t) => t[3] >= count * 0.05)
              .sort((x, y) => y[3] - x[3]);
          let best = main[0];
          if (best && gapOf(best) < 40) {
            for (const t of main) {
              if (gapOf(t) > gapOf(best)) {
                best = t;
              }
            }
          }
          if (!best && count) {
            best = Object.values(tally).reduce(
              (a, t) => [a[0] + t[0], a[1] + t[1], a[2] + t[2], a[3] + t[3]],
              [0, 0, 0, 0],
            );
          }
          if (best) {
            const r = best[0] / best[3],
              gr = best[1] / best[3],
              b = best[2] / best[3];
            g.globalCompositeOperation = "source-atop";
            g.fillStyle = `rgb(${r},${gr},${b})`;
            g.fillRect(0, 0, w, h);
            g.globalCompositeOperation = "source-over";
          }
        }
      });
    } else if ((m = /^crate(\d+)-(\d+)$/.exec(n))) {
      const k = +m[2],
        obj = SETTINGS.crateStyle !== "box" && !perfOn() && OBJ_CRATES[key];
      if (obj) {
        piece(fr, (g) => obj(g, glyphs[k], k, T.shade === "dark"));
      } else {
        if (m[1] === "0" && T.keepStandard) {
          continue;
        }
        piece(fr, (g) => T.crate(g, glyphs[k], k, src, orig));
      }
    } else if (/^shield(Bolt\d|Spark)?$/.test(n) && SHIELD_COLOR[key]) {
      piece(fr, (g, w, h) => {
        // the shield bubble, its sparks and crackles in the map's own colour (same shape and size)
        g.drawImage(src, fr.x, fr.y, fr.w, fr.h, 0, 0, w, h);
        g.globalCompositeOperation = "color";
        g.fillStyle = SHIELD_COLOR[key];
        g.fillRect(0, 0, w, h);
        g.globalCompositeOperation = "destination-in";
        g.drawImage(src, fr.x, fr.y, fr.w, fr.h, 0, 0, w, h);
        g.globalCompositeOperation = "source-over";
      });
    } else if (/^(bullet|doubleBarrel|shotgun|gatlingGun|fragBomb)$/.test(n) && shots) {
      const mk = document.createElement("canvas");
      mk.width = fr.w;
      mk.height = fr.h;
      mk.getContext("2d").drawImage(src, fr.x, fr.y, fr.w, fr.h, 0, 0, fr.w, fr.h);
      piece(fr, (g, w, h) =>
        bulletArt(
          g,
          mk,
          w,
          h,
          bulletOnFloor(BULLET_COLOR[key] || T.bullet[0], floorAvg()),
          T.bullet[1],
          BULLET_STYLE[key],
          BULLET_STYLE[key] && key !== "graffiti" ? floorAvg() : null,
        ),
      );
    } else if (n === "mineShrapnel" || n === "shrapnel") {
      // a mine's or frag bomb's shrapnel: the map's bullet colour (plain light shrapnel on a dark floor with plain bullets), so it shows on every map
      const fl = floorAvg(),
        dk = (0.3 * fl[0] + 0.59 * fl[1] + 0.11 * fl[2]) / 255 < 0.45,
        col = shots ? bulletOnFloor(BULLET_COLOR[key] || T.bullet[0], fl) : dk ? "#eef0f4" : null;
      if (!col) {
        continue;
      }
      const mk = document.createElement("canvas");
      mk.width = fr.w;
      mk.height = fr.h;
      mk.getContext("2d").drawImage(src, fr.x, fr.y, fr.w, fr.h, 0, 0, fr.w, fr.h);
      piece(fr, (g, w, h) => bulletArt(g, mk, w, h, col, null, null, null));
    } else if (/^(smoke|puff)\d+$/.test(n)) {
      // the grey smoke behind a moving tank vanishes on a dark floor, so there it's turned light (same shape)
      const fl = floorAvg();
      if ((0.3 * fl[0] + 0.59 * fl[1] + 0.11 * fl[2]) / 255 >= 0.45) {
        continue;
      }
      piece(fr, (g, w, h) => {
        g.drawImage(src, fr.x, fr.y, fr.w, fr.h, 0, 0, w, h);
        g.globalCompositeOperation = "difference";
        g.fillStyle = "#ffffff";
        g.fillRect(0, 0, w, h);
        g.globalCompositeOperation = "destination-in";
        g.drawImage(src, fr.x, fr.y, fr.w, fr.h, 0, 0, w, h);
        g.globalCompositeOperation = "source-over";
      });
    } else if (/^(bullet|doubleBarrel|shotgun|gatlingGun)$/.test(n) && !shots && bulletMode() === "normal") {
      const fl = floorAvg(),
        lum = (0.3 * fl[0] + 0.59 * fl[1] + 0.11 * fl[2]) / 255;
      if (lum >= 0.45) {
        continue;
      } // themed bullets off: plain bullets, but on a dark floor light ones (the game's black would vanish)
      const mk = document.createElement("canvas");
      mk.width = fr.w;
      mk.height = fr.h;
      mk.getContext("2d").drawImage(src, fr.x, fr.y, fr.w, fr.h, 0, 0, fr.w, fr.h);
      piece(fr, (g, w, h) => bulletArt(g, mk, w, h, "#eef0f4", null, null, null));
    }
  }
  try {
    sheet.__floor = floorAvg();
  } catch {}
  sheet.__style = shots ? BULLET_STYLE[key] || null : null;
  return (mapSheets[id] = sheet);
}
// The next round's maze picture, made ahead from the game's own sheet and its frame list (made as the round starts, it
// held the start up), while the page loads and as each next map is picked. The round finds it by the sheet's address
let gameSheet = null;
export function preloadMapSheet() {
  mapPickNext();
  if (mapNext === undefined) {
    readyMapSheet(pickMapTheme()).catch(() => {});
  } // (a fixed map, or the page theme's)
}
async function readyMapSheet(key) {
  if (!key) {
    return;
  }
  if (!gameSheet) {
    gameSheet = (async () => {
      const map = await getAssetMap();
      if (!map.gameSheetJson || !map.gameSheetPng) {
        return null;
      }
      const [list, img] = await Promise.all([
        origFetch(map.gameSheetJson).then((response) => (response.ok ? response.json() : null)),
        loadImg(map.gameSheetPng),
      ]);
      if (!list || !Array.isArray(list.frames) || !img) {
        return null;
      }
      const frames = list.frames.map((f) => ({
          name: f.filename,
          x: f.frame.x,
          y: f.frame.y,
          width: f.frame.w,
          height: f.frame.h,
          rotated: f.rotated,
        })),
        byName = new Map(frames.map((f) => [f.name, f])),
        frameData = { getFrames: () => frames, getFrameByName: (name) => byName.get(name) || null };
      return { game: { cache: { getFrameData: () => frameData } }, base: { source: img } };
    })();
  }
  const sheet = await gameSheet;
  if (!sheet) {
    gameSheet = null;
    return;
  } // (tried again next time)
  (window.requestIdleCallback || setTimeout)(() => {
    try {
      buildMapSheet(sheet.game, sheet.base, key);
    } catch {}
  });
}
export function applyMapTheme(game, key) {
  let base;
  try {
    base = game.cache.getBaseTexture("game");
  } catch {}
  if (!base) {
    return;
  }
  if (!key) {
    MAP_FLOOR_NOW = null;
    MAP_SHOT_STYLE = null;
    if (base.__ttclMapOrig) {
      base.source = base.__ttclMapOrig;
      base.__ttclMapOrig = null;
      if (base.dirty) {
        base.dirty();
      }
    }
    mapTheme = null;
    mapFloorBase = stdFloorAvg(game, base);
    MAP_FLOOR_NOW = mapFloorBase;
    applyDecorShown(game, "");
    queueMicrotask(() => applyMazeTints(game));
    try {
      laikaSkinChanged();
    } catch {}
    return;
  }
  if (!base.__ttclMapOrig) {
    base.__ttclMapOrig = base.source;
  }
  const sheet = buildMapSheet(game, base, key);
  if (!sheet) {
    applyMapTheme(game, null);
    return;
  } // (a map that can't be drawn leaves the game's own maze, not the last round's map over this one)
  base.source = sheet;
  if (base.dirty) {
    base.dirty();
  }
  mapTheme = key;
  mapFloorBase = sheet.__floor || null;
  MAP_FLOOR_NOW = mapFloorBase;
  MAP_SHOT_STYLE = sheet.__style || null;
  applyDecorShown(game, key);
  queueMicrotask(() => applyMazeTints(game));
  try {
    laikaSkinChanged();
  } catch {}
}
export function mapApplyNow(shadeOnly) {
  // a map chosen mid-round shows straight away (one map; the others start with the next round)
  const game = (mapGameRef && mapGameRef.deref()) || (mazeGame && mazeGame.deref());
  if (!game || !game.state || game.state.current !== "Game") {
    return;
  }
  const mode = SETTINGS.mapMode || "game";
  mapGameRef = new WeakRef(game);
  if (customMazeKept(game)) {
    applyMapTheme(game, null);
    return;
  }
  if (!shadeOnly) {
    mapNext = undefined;
  }
  if (shadeOnly) {
    if (mapTheme) {
      applyMapTheme(game, mapTheme);
    }
    return;
  } // light / dark switched: the same map, repainted
  if (mode === "game" || SETTINGS.perfMode === "game") {
    applyMapTheme(game, null);
  } else if (mode === "fixed") {
    applyMapTheme(game, MAP_THEMES[SETTINGS.mapFixed] ? SETTINGS.mapFixed : null);
  } else {
    applyMapTheme(game, mapTheme || pickMapTheme());
  }
}
function applyMazeTints(game) {
  // the game tints a maze's floors and walls (grey on a normal maze, the creator's colours on a custom one). Under a Color Lab
  // map they're untinted so the map shows in its own colours, Standard (the game's own pictures) gets the game's grey on
  // every maze, Christmas ones included, and without a map the game's tints come back
  const st = game.state.states.Game;
  if (!st || !st.mazeFloorGroup || !st.mazeWallGroup) {
    return;
  }
  const T = mapTheme ? mapT(mapTheme) : null,
    standard = T && T.keepStandard,
    floorTintCounts = new Map();
  for (const group of [st.mazeFloorGroup, st.mazeWallGroup]) {
    for (const sprite of group.children) {
      const frame = String(sprite.frameName);
      if (!/^(floor|wall)\d/.test(frame)) {
        continue;
      }
      if (sprite.__ttclGameTint === undefined) {
        sprite.__ttclGameTint = sprite.tint;
      }
      if (!mapTheme) {
        sprite.tint = sprite.__ttclGameTint;
      } else if (!standard) {
        sprite.tint = 0xffffff;
      } else if (frame.startsWith("floor")) {
        sprite.tint = 0xe6e6e6;
      } else {
        sprite.tint = 0x666666;
      }
      if (frame.startsWith("floor")) {
        floorTintCounts.set(sprite.tint, (floorTintCounts.get(sprite.tint) || 0) + 1);
      }
    }
  }
  if (mapFloorBase) {
    // the floor as it shows, so edges are picked against it (a custom maze's every tile colour, a normal maze's grey)
    if ([...floorTintCounts.keys()].every((tint) => tint === 0xffffff)) {
      MAP_FLOOR_NOW = mapFloorBase;
    } else {
      const applyTint = (colour, tint) => [
        (colour[0] * ((tint >> 16) & 255)) / 255,
        (colour[1] * ((tint >> 8) & 255)) / 255,
        (colour[2] * (tint & 255)) / 255,
      ];
      const shown = [0, 0, 0],
        tones = [];
      let tiles = 0;
      for (const [tint, count] of floorTintCounts) {
        const tinted = applyTint(mapFloorBase, tint);
        for (let i = 0; i < 3; i++) {
          shown[i] += tinted[i] * count;
        }
        tiles += count;
        for (const tone of mapFloorBase.tones || [mapFloorBase]) {
          tones.push(applyTint(tone, tint));
        }
      }
      for (let i = 0; i < 3; i++) {
        shown[i] /= tiles;
      }
      shown.tones = tones;
      MAP_FLOOR_NOW = shown;
    }
  }
  if (st.floorTints && st.floorTints !== st.__ttclThemedFloorTints) {
    st.__ttclGameFloorTints = st.floorTints;
  } // (a new round's own list)
  if (st.__ttclGameFloorTints) {
    if (mapTheme) {
      st.__ttclThemedFloorTints = st.__ttclGameFloorTints.map((column) => column.map(() => 0xffffff));
      st.floorTints = st.__ttclThemedFloorTints;
    } else {
      st.floorTints = st.__ttclGameFloorTints;
    }
  } // (the colour of the rubble shots knock off the floor)
}
function applyDecorShown(game, key) {
  // decorations already laid this round: only the current map's, and none with plain maps or performance mode.
  // The game's border and wall decoration pieces are hidden on Color Lab maps (blank, their edges still picked up specks from the sheet).
  // Only the ones Color Lab hid are shown again, as the game keeps some hidden itself (e.g. the Halloween bones out of season)
  const show = !perfOn() && SETTINGS.plainMaps !== true,
    own = "ttclDecor-" + key + "-";
  const walk = (o, depth) => {
    if (!o || depth > 12) {
      return;
    }
    if (typeof o.key === "string" && o.key.startsWith("ttclDecor-")) {
      o.visible = show && o.key.startsWith(own);
    } else if (o.key === "game" && /^(border|wallDecoration)\d/.test(String(o.frameName))) {
      if (key && o.visible) {
        o.visible = false;
        o.__ttclHid = true;
      } else if (!key && o.__ttclHid) {
        o.visible = true;
        o.__ttclHid = false;
      }
    }
    for (const c of o.children || []) {
      walk(c, depth + 1);
    }
  };
  walk(game.world, 0);
}
function mapDecorKey(game, key, i) {
  // a theme's floor decorations as their own small pictures
  const T = mapT(key),
    k = "ttclDecor-" + key + "-" + T.shade + "-" + i;
  if (game.cache.checkImageKey(k)) {
    return k;
  }
  const c = document.createElement("canvas");
  c.width = c.height = 120;
  T.decor[i](c.getContext("2d"), 120);
  try {
    game.cache.addImage(k, null, c);
  } catch {
    return null;
  }
  return k;
}
function onMazeCreate(group, frame, x, y, first) {
  // called as the game lays out the maze
  const game = group.game;
  if (!game || !game.state || game.state.current !== "Game") {
    return;
  }
  if (first) {
    mapGameRef = new WeakRef(game);
    mapRoundShade = {};
    if (customMazeKept(game)) {
      applyMapTheme(game, null);
      return;
    }
    const k = mapNext !== undefined ? mapNext : pickMapTheme();
    mapNext = undefined;
    applyMapTheme(game, k);
  } // a new maze
  if (!mapTheme || !/^floor/.test(frame) || perfOn() || SETTINGS.plainMaps === true) {
    return;
  }
  const T = mapT(mapTheme);
  if (!T || !T.decor || !T.decor.length) {
    return;
  }
  if (mapNoise(x, y, (mapCycle + 3) * 7.1 + (Date.now() % 997)) > (T.decorRate || 0.16)) {
    return;
  }
  const k = mapDecorKey(game, mapTheme, Math.floor(mapNoise(y, x, 5.3) * T.decor.length));
  if (!k) {
    return;
  }
  const off = 40,
    d = group.create(x + (mapNoise(x, y, 1.7) - 0.5) * off, y + (mapNoise(x, y, 2.9) - 0.5) * off, k);
  if (d) {
    d.anchor.setTo(0.5, 0.5);
    d.rotation = mapNoise(x, y, 4.1) * Math.PI * 2;
    d.alpha = T.decorAlpha || 0.9;
  }
}
// your ★ maps come first in the map pickers (Random and Take turns keep their own order)
export const mapsFavsFirst = () => {
  const favs = SETTINGS.mapFavs || [];
  return [...mapThemeList().filter((k) => favs.includes(k)), ...mapThemeList().filter((k) => !favs.includes(k))];
};
export function toggleMapFav(key) {
  const favs = SETTINGS.mapFavs || [];
  SETTINGS.mapFavs = favs.includes(key) ? favs.filter((k) => k !== key) : [...favs, key];
  saveSettings();
}
export const bulletMode = () => SETTINGS.bulletMode || (SETTINGS.bulletSkin ? "turret" : "map"); // everyone's bullets: 'normal' (the game's), 'map' (the map theme's), 'turret' or 'custom' (SETTINGS.everyBullet)
function ownerTurret(id) {
  const ov = getOverride(id);
  if (ov && ov.turret) {
    return ov.turret;
  }
  const r = bulletReal[id];
  if (r) {
    return r;
  }
  if (!bulletAsked.has(id)) {
    bulletAsked.add(id);
    lookupById(id)
      .then((d) => {
        const c = d && d.turretColour;
        if (c) {
          bulletReal[id] = c.type === "image" ? "p:" + c.imageValue : normHex(c.numericValue || c.rawValue);
        }
      })
      .catch(() => bulletAsked.delete(id));
  }
  return null;
}
function bulletSkin(sprite, id, frame) {
  if (!/^(bullet|doubleBarrel|shotgun|gatlingGun|shrapnel|fragBomb)$/.test(frame) || perfOn()) {
    return;
  }
  if (customMazeKept(sprite.game)) {
    return;
  }
  const p = sprite.gameController && sprite.gameController.getProjectile && sprite.gameController.getProjectile(id);
  const owner = p && p.getPlayerId ? String(p.getPlayerId()) : null;
  if (!owner) {
    return;
  }
  const mine = loggedInIds().includes(owner) && SETTINGS.myBullet; // your own bullet skin, on any map, drawn over the rest
  let v = null;
  const sb =
    !mine &&
    SETTINGS.theirBullets !== false &&
    shareSee() &&
    SETTINGS.on &&
    !VIEW_REAL.has(owner) &&
    SHARED[owner] &&
    SHARED[owner].look &&
    SHARED[owner].look.bullet; // the bullets its owner chose (they use Color Lab too)
  if (mine) {
    v = SETTINGS.myBullet === "turret" ? ownerTurret(owner) : SETTINGS.myBullet;
    try {
      sprite.bringToTop();
    } catch {}
  } else if (sb) {
    v = sb === "turret" ? ownerTurret(owner) : sb;
  } else if (bulletMode() === "turret") {
    v = ownerTurret(owner);
  } else if (bulletMode() === "custom") {
    v = SETTINGS.everyBullet || null;
  } else if (bulletMode() === "map" && mapTheme === "graffiti" && SETTINGS.bulletPatterns !== false) {
    v = "spray:" + Math.floor(Math.random() * 8);
  } // Graffiti: every shot sprayed in its own mix of colours
  if (!v) {
    return;
  }
  const game = sprite.game,
    fr = game && mapFrame(game, frame);
  if (!fr) {
    return;
  }
  const rim = rimFor(v, MAP_FLOOR_NOW),
    key = v + "|" + frame + "|" + fr.w + "|" + (rim ? rim[0] + rim[1] : "");
  let tex = bulletTex[key];
  if (!tex) {
    let base;
    try {
      base = game.cache.getBaseTexture("game");
    } catch {}
    const src = base && (base.__ttclMapOrig || base.source);
    if (!src) {
      return;
    }
    const mk = document.createElement("canvas");
    mk.width = fr.w;
    mk.height = fr.h;
    mk.getContext("2d").drawImage(src, fr.x, fr.y, fr.w, fr.h, 0, 0, fr.w, fr.h);
    let fill = toCss(v) || "#888",
      tile = null;
    if (isPat(v)) {
      tile = patternSourceFor(v);
      if (tile && GX_PAINT[patId(v)]) {
        const t = document.createElement("canvas");
        t.width = fr.w;
        t.height = fr.h;
        const tw = tile.width || 400,
          th = tile.height || 240;
        t.getContext("2d").drawImage(tile, tw * 0.35, th * 0.3, tw * 0.3, th * 0.4, 0, 0, fr.w, fr.h);
        fill = t;
      } else {
        tile = null;
      }
    }
    const n = parseInt((flatHex(v) || "0x888888").slice(2), 16),
      lum = (0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255)) / 255;
    const c = document.createElement("canvas");
    c.width = fr.w;
    c.height = fr.h;
    bulletArt(
      c.getContext("2d"),
      mk,
      fr.w,
      fr.h,
      fill,
      lum > 0.55 ? "#111318" : "#f4f4f2",
      String(v).startsWith("spray:") ? v : undefined,
      undefined,
      rim,
    );
    tex = PIXI.Texture.fromCanvas(c);
    if (!isPat(v) || tile) {
      bulletTex[key] = tex;
    } // (a pattern still loading isn't kept)
  }
  glFresh(game, tex.baseTexture);
  const w0 = sprite.width,
    h0 = sprite.height; // the game's own bullet size on screen: kept exactly, whatever the skin's picture size
  sprite.__ttclBulletOrig = sprite.__ttclBulletOrig || sprite.texture;
  sprite.__ttclScale = sprite.__ttclScale || [sprite.scale.x, sprite.scale.y];
  PIXI.Sprite.prototype.setTexture.call(sprite, tex);
  sprite.width = w0;
  sprite.height = h0;
  sprite.__ttclBullet = true;
}
function patchProjectiles(obj) {
  // the game's bullet picture class (found the first time one is added to the game)
  const P = obj && Object.getPrototypeOf(obj);
  if (!P || P.__ttclShots || typeof P.spawn !== "function") {
    return;
  }
  const s = P.spawn.toString();
  if (!/frameName\s*=\s*\w+\s*,\s*this\.reset\(/.test(s) || !/projectileId/.test(s) || /targetId/.test(s)) {
    return;
  } // (not homing missiles: they turn to face where they fly)
  P.__ttclShots = true;
  const orig = P.spawn;
  P.spawn = function (x, y, id, frame) {
    try {
      if (this.__ttclBullet && this.__ttclBulletOrig) {
        PIXI.Sprite.prototype.setTexture.call(this, this.__ttclBulletOrig);
        if (this.__ttclScale) {
          this.scale.set(this.__ttclScale[0], this.__ttclScale[1]);
        }
        this.__ttclBullet = false;
      }
    } catch {}
    const r = orig.apply(this, arguments);
    try {
      bulletSkin(this, id, frame);
    } catch {}
    this.rotation = 0;
    this.__ttclLast = null;
    this.__ttclAng = null;
    this.__ttclSpin = 1;
    return r;
  };
  const origUp = P.update;
  if (typeof origUp === "function") {
    P.update = function () {
      const r = origUp.apply(this, arguments);
      try {
        if (MAP_SHOT_STYLE && FACE_TRAVEL.has(MAP_SHOT_STYLE) && !this.__ttclBullet && this.exists && !perfOn()) {
          const L = this.__ttclLast,
            x = this.x,
            y = this.y;
          if (L) {
            const dx = x - L[0],
              dy = y - L[1],
              d2 = dx * dx + dy * dy;
            if (d2 > 0.04) {
              const ang = Math.atan2(dy, dx);
              if (BULLET_MOTION === "face") {
                this.rotation = ang;
              } else {
                const A = this.__ttclAng;
                if (A != null && Math.abs(Math.atan2(Math.sin(ang - A), Math.cos(ang - A))) > 0.3) {
                  this.__ttclSpin = -(this.__ttclSpin || 1);
                } // a bounce: the spin kicks back the other way
                this.__ttclAng = ang;
              }
            }
          }
          if (BULLET_MOTION !== "face") {
            const dt = Math.min(0.1, ((this.game && this.game.time && this.game.time.elapsedMS) || 16) / 1000);
            this.rotation += (this.__ttclSpin || 1) * 2 * 2 * Math.PI * dt;
          } // spinning: 2 turns a second
          if (L) {
            L[0] = x;
            L[1] = y;
          } else {
            this.__ttclLast = [x, y];
          }
        } else if (this.rotation) {
          this.rotation = 0;
        }
      } catch {} // (the same little array reused: no garbage every frame)
      return r;
    };
  }
}
function patchFragShots(obj) {
  // the frag bomb and the shrapnel it bursts into: coloured like bullets (each class has one picture, given on creation)
  const P = obj && Object.getPrototypeOf(obj),
    frame = obj && obj.frameName;
  if (!P || P.__ttclFrag || typeof P.spawn !== "function") {
    return;
  }
  P.__ttclFrag = true;
  const orig = P.spawn;
  P.spawn = function (x, y, id) {
    try {
      if (this.__ttclBullet && this.__ttclBulletOrig) {
        PIXI.Sprite.prototype.setTexture.call(this, this.__ttclBulletOrig);
        this.scale.set(this.__ttclScale[0], this.__ttclScale[1]);
        this.__ttclBullet = false;
      }
    } catch {} // (a reused picture starts plain: its last owner's colour isn't kept)
    const r = orig.apply(this, arguments);
    try {
      bulletSkin(this, id, frame);
    } catch {}
    return r;
  };
}
function patchMissiles(obj) {
  const P = obj && Object.getPrototypeOf(obj);
  if (
    !P ||
    P.__ttclMissiles ||
    typeof P.spawn !== "function" ||
    typeof P.updateTarget !== "function" ||
    !/targetId/.test(P.spawn.toString())
  ) {
    return;
  }
  P.__ttclMissiles = true;
  const orig = P.spawn;
  P.spawn = function (...a) {
    const r = orig.apply(this, a);
    for (const ms of [0, 40, 150, 400]) {
      setTimeout(() => {
        try {
          shapeShow(this);
        } catch {}
      }, ms);
    } // (the game tints it once the owner's details arrive)
    return r;
  };
  if (typeof P.update === "function") {
    const ou = P.update;
    P.update = function (...a) {
      const r = ou.apply(this, a);
      try {
        if (this.visible) {
          shapeShow(this);
        }
      } catch {}
      return r;
    };
  }
}
function patchMines(obj) {
  const P = obj && Object.getPrototypeOf(obj);
  if (!P || P.__ttclMines || typeof P.spawn !== "function" || !/trapId/.test(P.spawn.toString())) {
    return;
  }
  P.__ttclMines = true;
  const orig = P.spawn;
  P.spawn = function (...a) {
    const r = orig.apply(this, a);
    for (const ms of [0, 40, 150, 400]) {
      setTimeout(() => {
        try {
          shapeShow(this);
        } catch {}
      }, ms);
    } // (the game tints it once the owner's details arrive)
    return r;
  };
  if (typeof P.update === "function") {
    const ou = P.update;
    P.update = function (...a) {
      const r = ou.apply(this, a);
      try {
        if (this.visible) {
          shapeShow(this);
        }
      } catch {}
      return r;
    };
  } // (if the game sets its colour again, it's shifted again)
}
function shapeShow(m) {
  // a plain mine or homing missile in its owner's turret colour, kept as it is, with an edge where it would be hard to see
  const c = readOwnerTint(m);
  if (c == null || (c === m.__ttclTintOut && m.tint === c && m.__ttclFloor === MAP_FLOOR_NOW)) {
    return;
  }
  m.tint = c;
  m.__ttclTintOut = c;
  m.__ttclFloor = MAP_FLOOR_NOW;
  try {
    shapeRim(m, rimFor("0x" + c.toString(16).padStart(6, "0"), MAP_FLOOR_NOW));
  } catch {}
}
function readOwnerTint(m) {
  // the owner's turret colour as its tank shows it now (a team colour, say, or a pattern paint's main colour), or else
  // the one the game gave it, which the game sometimes gives as text, '0x0d0208'
  const ov = m.playerId != null ? getOverride(String(m.playerId)) : null,
    own = ov && ov.turret ? tintNum(flatHex(ov.turret)) : null;
  return own != null ? own : tintNum(m.tint);
}
function patchTanks(obj) {
  // a tank put in the maze gets its pattern paints straight away (not on the next check)
  const P = obj && Object.getPrototypeOf(obj);
  if (!P || P.__ttclTanks || typeof P.spawn !== "function") {
    return;
  }
  P.__ttclTanks = true;
  const orig = P.spawn;
  P.spawn = function (...a) {
    const r = orig.apply(this, a);
    try {
      forgetMazeTanks();
      mazePatternTick();
      for (const ms of [0, 40, 120]) {
        setTimeout(() => {
          forgetMazeTanks();
          mazePatternTick();
        }, ms);
      }
    } catch {}
    return r;
  }; // (again just after: the game tints the tank once its details arrive)
}
export function hookMapGroups() {
  if (!window.Phaser || !Phaser.Group || Phaser.Group.prototype.__ttclMaps) {
    return;
  }
  Phaser.Group.prototype.__ttclMaps = true;
  const oCreate = Phaser.Group.prototype.create;
  Phaser.Group.prototype.create = function (x, y, key, frame, ...rest) {
    const first = this.length === 0; // (checked before the game's tile goes in: an empty floor group = a new maze)
    const r = oCreate.call(this, x, y, key, frame, ...rest);
    if (key === "game" && typeof frame === "string" && /^(border|floor)\d/.test(frame)) {
      try {
        onMazeCreate(this, frame, x, y, first);
      } catch {}
    }
    if (r && mapTheme && key === "game" && typeof frame === "string" && /^(border|wallDecoration)\d/.test(frame)) {
      r.visible = false;
      r.__ttclHid = true;
    }
    return r;
  };
  const oAdd = Phaser.Group.prototype.add;
  Phaser.Group.prototype.add = function (child, ...rest) {
    try {
      if (child && child.gameController && child.key === "game") {
        patchProjectiles(child);
      }
      if (child && child.turret && child.leftTread) {
        patchTanks(child);
      }
      if (child && child.key === "game" && child.glow) {
        patchMines(child);
      }
      if (child && child.key === "game" && child.gameController && /^(shrapnel|fragBomb)$/.test(child.frameName)) {
        patchFragShots(child);
      }
      if (child && child.key === "game" && child.gameController && typeof child.updateTarget === "function") {
        patchMissiles(child);
      }
    } catch {}
    return oAdd.call(this, child, ...rest);
  };
}

// ---- more maps, each with a light and a dark version (built from a palette and a few motifs) ----
let mapRoundShade = {}; // 🎲 Mix: each round's map comes up light or dark at random (kept for the whole round)
export const mapShade = (key) => {
  const T = MAP_THEMES[key];
  if (!T) {
    return "light";
  }
  const s = SETTINGS.mapShade;
  if (s === "mix") {
    return mapRoundShade[key] || (mapRoundShade[key] = Math.random() < 0.5 ? "light" : "dark");
  }
  return s === "light" || s === "dark" ? s : T.def;
};
