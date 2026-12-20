import { GX_PAINT, PAINT_FX, isPat, patId } from "../content/colours.js";
import { CUSTOM_ART, SIDE_DESIGN, treadPrint } from "../content/custom-boxes.js";
import { imgCache, loadImg } from "../content/images.js";
import { isLaika } from "../content/laika.js";
import { MAP_THEMES, addRim, bulletArt, mapFrame, readBeamColour, readFloorTones, rimFor } from "../content/maps.js";
import { drawPartFx } from "../content/tank-icon.js";
import {
  MAZE_GROUPS,
  MAZE_TILE,
  aimHooked,
  glFresh,
  mazeParts,
  mazeSet,
  mazeSheets,
  realAsked,
  realCols,
  tintOf,
} from "../content/maze-patterns.js";
import { ASSET_MAP, getAssetMap } from "./assets.js";
import { BACKER_VARIANTS, restyleAcc } from "../content/registries.js";
import { getCustomArt, isCustomKey } from "./custom-box-art.js";
import { lookupById } from "./game-socket.js";
import { getOverride } from "./look-sharing.js";
import { MAP_FLOOR_NOW, mapNext } from "./map-themes.js";
import { SETTINGS } from "./storage.js";
import { applyTeamsGone, fetchTeams } from "./teams.js";

// ---------- Pattern in-maze ----------
// In a match every tank part is a picture from the game's picture sheet ("game" atlas), tinted one colour. For a
// tank whose look has pattern paints (with "Pattern in-maze" on for that part), its parts are pointed at a copy of
// that sheet where the base, the tread and all 17 turret pictures (weapons, firing) carry the pattern, with the
// game's own shading over it. The game keeps animating as normal; only the picture sheet differs. One copy per look.
export let mazeTimer = null,
  mazeGame = null,
  mazeTanks = null,
  mazeTickN = 0;
export const forgetMazeTanks = () => {
  mazeTanks = null;
};
// Performance mode: fewer effects in a round ("on"), and the game's own maps too ("game")
export const perfOn = () => SETTINGS.perfMode === "on" || SETTINGS.perfMode === "game";
export const mazeFeature = () => SETTINGS.mazePatterns !== false && !perfOn();
export function startMazePatterns(game) {
  // also keeps colours live: changes made in the panel show on tanks mid-round
  mazeGame = new WeakRef(game);
  if (!mazeTimer) {
    mazeTimer = setInterval(mazePatternTick, 200);
  }
}
export function patternSourceFor(v) {
  // a canvas/image for a pattern paint value, or null (starts loading if needed)
  if (!isPat(v)) {
    return null;
  }
  const id = patId(v);
  if (id.startsWith("bks~")) {
    return backerStripesFor(id);
  } // Backer Treads in a round
  if (GX_PAINT[id]) {
    if (CUSTOM_ART[id]) {
      return MAZE_TILE[id] || CUSTOM_ART[id];
    }
    getCustomArt(id);
    return null;
  }
  // the game's own paints use their spray can label, as the game only draws them on the side-view tank
  const u = ASSET_MAP && ASSET_MAP["icon" + id];
  if (!u) {
    getAssetMap();
    return null;
  }
  const c = imgCache[u];
  if (c && c.__done) {
    return c.__done;
  }
  if (!c) {
    Promise.all([loadImg(u), TEXTURED_TANKS.has(Number(id)) ? loadImg("ttcl-art:tt-" + id + ".webp") : null]).then(
      ([im, tanks]) => {
        if (!im) {
          return;
        }
        const label = document.createElement("canvas");
        label.width = 400;
        label.height = 240;
        label.getContext("2d").drawImage(im, 5, 33, 42, 79, 0, 0, 400, 240); // (the label's flat middle, without the can's rounded top)
        label.tanks = tanks;
        imgCache[u].__done = label;
      },
    );
  }
  return null;
}
// Textured Tanks (github.com/kamarov-therussiantank/Textured-Tanks, MIT licence): the tank in each of the game's
// own pattern paints, as one strip per paint (the base, the tread, then turrets 0 to 16)
const TEXTURED_TANKS = new Set([
  13, 14, 33, 42, 43, 45, 50, 60, 61, 107, 108, 109, 110, 120, 150, 151, 152, 153, 160, 161, 162, 163, 164, 165, 166,
  167,
]);
function mazeSheetFor(game, sprite, parts, rescan) {
  // see-through paints in a round: 10% with an outline that shows on the floor (light on a dark map, dark on a light one)
  const fl = MAP_FLOOR_NOW || [200, 200, 200],
    ring = (0.3 * fl[0] + 0.59 * fl[1] + 0.11 * fl[2]) / 255 < 0.45 ? "rgba(240,244,255,0.95)" : "rgba(30,30,40,0.9)";
  const baseTex = sprite.__ttclOrigBase || sprite.texture.baseTexture,
    key = (baseTex.uid || 0) + "|" + parts.turret + "|" + parts.base + "|" + parts.treads + "|" + ring;
  if (mazeSheets[key]) {
    mazeSheets[key].__ttclUsed = performance.now();
    if (rescan) {
      glFresh(game, mazeSheets[key]);
    } // (once a second, as checking the graphics card waits for it)
    return mazeSheets[key];
  }
  const srcs = {};
  for (const part in parts) {
    if (parts[part]) {
      srcs[part] = patternSourceFor(parts[part]);
      if (!srcs[part]) {
        return null;
      }
    }
  } // pattern art still loading
  const img = baseTex.source;
  if (!img || !img.width) {
    return null;
  }
  const fd = game.cache.getFrameData(sprite.key);
  if (!fd) {
    return null;
  }
  const sheet = document.createElement("canvas");
  sheet.width = img.width;
  sheet.height = img.height;
  const sg = sheet.getContext("2d");
  sg.drawImage(img, 0, 0);
  for (const f of fd.getFrames()) {
    const part = Object.keys(MAZE_GROUPS).find((p) => srcs[p] && MAZE_GROUPS[p](f.name));
    if (!part || f.rotated) {
      continue;
    }
    const src = srcs[part],
      sw = src.width || 400,
      sh = src.height || 240;
    if (src.tanks) {
      const turret = part === "turret" ? Number(f.name.slice(6)) : -1,
        left = part === "base" ? 0 : part === "treads" ? 68 : 80 + turret * 68;
      sg.clearRect(f.x, f.y, f.width, f.height);
      sg.drawImage(
        src.tanks,
        left,
        0,
        part === "treads" ? 12 : 68,
        part === "base" ? 84 : part === "treads" ? 80 : 82,
        f.x,
        f.y,
        f.width,
        f.height,
      );
      continue;
    } // (drawn already shaded)
    const tc = document.createElement("canvas");
    tc.width = f.width;
    tc.height = f.height;
    const tg = tc.getContext("2d");
    const fx = PAINT_FX[patId(parts[part])];
    if (fx) {
      const pc = document.createElement("canvas");
      pc.width = f.width;
      pc.height = f.height;
      const pg = pc.getContext("2d");
      pg.drawImage(src, 0, 0, f.width, f.height);
      pg.globalCompositeOperation = "multiply";
      pg.drawImage(img, f.x, f.y, f.width, f.height, 0, 0, f.width, f.height);
      pg.globalCompositeOperation = "destination-in";
      pg.drawImage(img, f.x, f.y, f.width, f.height, 0, 0, f.width, f.height);
      drawPartFx(tg, pc, { fill: 0.1, glint: part === "turret" ? fx.glint : 0 }, f.width, f.height, ring);
      sg.clearRect(f.x, f.y, f.width, f.height);
      sg.drawImage(tc, f.x, f.y);
      continue;
    }
    // same pattern scale on every part: the base (68 wide) shows the whole pattern, smaller parts a piece of it.
    // Paints drawn for the side view (sponsor liveries) are turned so they run along the tank like on its pictures.
    const pk = patId(parts[part]);
    if (SIDE_DESIGN[pk]) {
      tg.save();
      tg.setTransform(0, -f.height / sw, f.width / sh, 0, 0, f.height); // its left (back) at the bottom, top (top of the hull) on the left
      if (part === "treads") {
        const tp = treadPrint(pk);
        if (tp) {
          tg.drawImage(tp, 0, 0, tp.width, tp.height, 0, 0, sw, sh);
        } else {
          tg.drawImage(src, 0, sh * 0.82, sw, sh * 0.18, 0, 0, sw, sh);
        }
      } else {
        tg.drawImage(src, 0, 0, sw, sh, 0, 0, sw, sh);
      }
      tg.restore();
    } else {
      tg.drawImage(
        src,
        0,
        0,
        Math.min(sw, (f.width * sw) / 68),
        Math.min(sh, (f.height * sh) / 84),
        0,
        0,
        f.width,
        f.height,
      );
    }
    tg.globalCompositeOperation = "multiply";
    tg.drawImage(img, f.x, f.y, f.width, f.height, 0, 0, f.width, f.height); // the game's shading
    if (src.over) {
      tg.globalCompositeOperation = "source-over";
      tg.drawImage(
        src.over,
        0,
        0,
        Math.min(sw, (f.width * sw) / 68),
        Math.min(sh, (f.height * sh) / 84),
        0,
        0,
        f.width,
        f.height,
      );
    }
    tg.globalCompositeOperation = "destination-in";
    tg.drawImage(img, f.x, f.y, f.width, f.height, 0, 0, f.width, f.height);
    sg.clearRect(f.x, f.y, f.width, f.height);
    sg.drawImage(tc, f.x, f.y);
  }
  mazeSheets[key] = PIXI.BaseTexture.fromCanvas(sheet);
  mazeSheets[key].__ttclUsed = performance.now();
  return mazeSheets[key];
}
function mazeColours(t, id, ov) {
  const sprites = { base: [t], turret: [t.turret], treads: [t.leftTread, t.rightTread] };
  let want = null;
  if (ov && (ov.turret || ov.base || ov.treads)) {
    want = {};
    for (const p in sprites) {
      want[p] = ov[p] ? tintOf(ov[p]) : null;
    }
    t.__ttclLive = true;
  } else if (t.__ttclLive) {
    // look switched off: back to the real colours
    const r = realCols[id];
    if (!r) {
      if (!realAsked.has(id)) {
        realAsked.add(id);
        lookupById(id)
          .then((d) => {
            realCols[id] = { base: d.baseColour, turret: d.turretColour, treads: d.treadColour };
          })
          .catch(() => {})
          .finally(() => realAsked.delete(id));
      }
      return;
    }
    want = {};
    for (const p in sprites) {
      const c = r[p];
      want[p] = c ? parseInt(String(c.numericValue || c.rawValue).replace(/^#/, "0x"), 16) : null;
    }
    t.__ttclLive = false;
  }
  if (!want) {
    return;
  }
  for (const p in sprites) {
    const n = want[p];
    if (n == null || isNaN(n)) {
      continue;
    }
    for (const sp of sprites[p]) {
      if (!sp || sp.__ttclOrigBase) {
        continue;
      }
      if (Number(sp.tint) !== n) {
        sp.tint = n;
      }
    }
  } // patterned parts carry their own colour
}
let aimFloor = null; // (a beam crosses the whole maze, so it's judged on the floor's average, not its lightest and darkest bits or tiles)
function applyAimVisibility(o) {
  // an aim line or laser keeps its owner's colour unless it would barely show on the floor; then it's nudged just enough
  // to be seen, still one line at the game's own width (no edge)
  try {
    const gd = o.graphicsData;
    if (!gd || !gd.length || gd[0].__ttclSeen) {
      return;
    } // (once per drawing: the game draws it afresh each frame)
    const c = o.colour,
      n = typeof c === "string" ? (/^0x[0-9a-f]{6}$/i.test(c) ? parseInt(c.slice(2), 16) : NaN) : c;
    if (typeof n !== "number" || Number.isNaN(n)) {
      return;
    } // (the game gives some tanks' beams their colour as text like '0x0d0208', others as a number)
    if (!MAP_FLOOR_NOW) {
      return;
    }
    if (!aimFloor || aimFloor.of !== MAP_FLOOR_NOW) {
      aimFloor = MAP_FLOOR_NOW.slice(0, 3);
      aimFloor.of = MAP_FLOOR_NOW;
    }
    const colour = readBeamColour(n, aimFloor);
    if (colour === n) {
      return;
    }
    for (const d of gd) {
      if (d.lineWidth) {
        d.lineColor = colour;
        d._lineTint = colour;
      }
    }
    gd[0].__ttclSeen = true;
    o.dirty = true;
  } catch {}
}
function hookAimLines(game) {
  const st = game.state.states.Game;
  if (!st) {
    return;
  }
  const groups = [];
  for (const k of Object.keys(st)) {
    try {
      const g = st[k];
      if (g && g.children && /laser|aim|beam|ray/i.test(k)) {
        groups.push([k, g]);
      }
    } catch {}
  }
  if (DEV_BUILD) {
    window.__ttclDbg = () =>
      JSON.stringify({
        floor: MAP_FLOOR_NOW,
        groups: groups.map(([k, g]) => [
          k,
          g.children.map((o) => ({
            ctor: o.constructor && o.constructor.name,
            colour: o.colour,
            nudged: (o.graphicsData && o.graphicsData[0] && o.graphicsData[0].__ttclSeen) === true,
            hooked: aimHooked.has(o),
            vis: o.visible,
            keys: Object.keys(o).slice(0, 20).join(","),
          })),
        ]),
      });
  }
  for (const [, grp] of groups) {
    for (const o of grp.children) {
      if (!o || typeof o.update !== "function" || !("colour" in o)) {
        continue;
      }
      const P = Object.getPrototypeOf(o);
      if (P && !P.__ttclAimP && Object.prototype.hasOwnProperty.call(P, "update")) {
        P.__ttclAimP = true;
        const pu = P.update;
        P.update = function () {
          const r = pu.apply(this, arguments);
          applyAimVisibility(this);
          return r;
        };
      } // (every beam of that kind, including ones made after this check)
      if (aimHooked.has(o)) {
        continue;
      }
      aimHooked.add(o);
      applyAimVisibility(o);
    }
  }
}
// The Backer Treads a look wears, for the tank's own treads in a round (the game draws no items there): its blocks
// across the treads, in turn for a two-tone, with the tank's own tread colour between them like the item
// ("p:bks~p:pt-lava~0xc8a020~0x7a2ac8"), or null
export function mazeBackerTreads(look) {
  const front = String((look && look.acc && look.acc.front) || ""),
    worn = /^ttcl:(.+)$/.exec(front),
    fx = worn && /^(gls|trn)-[gc]-(.+)$/.exec(worn[1]),
    key = fx ? fx[2] : worn ? worn[1] : front === "33" ? "front33" : null,
    style = key && /^(sh|gx|hv|hk|ho|op)-a-front33$/.exec(key);
  const variant =
    key === "front33"
      ? { item: "front33", avg: "0x24bc64" }
      : style
        ? { item: "front33", style: style[1] }
        : key && isCustomKey(key) && BACKER_VARIANTS[key]; // (the game's own green ones, a style box's, or a Color Lab colour)
  if (!variant || variant.item !== "front33") {
    return null;
  } // (isCustomKey lists a player's own colours the first time they're met)
  const tone = (spec) =>
    spec.style
      ? "st:" + spec.style
      : spec.rainbow
        ? "p:45"
        : spec.paint
          ? "p:" + spec.paint.replace(/^gp/, "")
          : spec.rgb
            ? "0x" + spec.rgb.map((n) => n.toString(16).padStart(2, "0")).join("")
            : spec.avg || null;
  const sides = fx
    ? [fx[1] === "gls" ? "p:pt-glass" : "p:pt-clear", fx[1] === "gls" ? "p:pt-glass" : "p:pt-clear"]
    : variant.two
      ? variant.two.map(tone)
      : [tone(variant), tone(variant)]; // (Glass and Transparent treads get see-through blocks)
  const own = look.treads && (isPat(look.treads) || /^0x/i.test(look.treads)) ? look.treads : "-";
  return sides[0] && sides[1] ? "p:bks~" + sides.join("~") + "~" + own : null;
}
const backerStripes = {};
// the tread under the blocks, laid out like a paint (the tread takes a 70x228 strip of it), in the tread's own colour or
// paint (dark when the look has none). The blocks ride on the tread's shading (backerShadesFor) so they move with it
function backerStripesFor(id) {
  if (backerStripes[id]) {
    return backerStripes[id];
  }
  const parts = id.split("~"),
    sides = [parts[1], parts[2]].concat(parts[3] !== "-" ? [parts[3]] : []),
    fills = sides.map((side) => {
      if (side.startsWith("st:")) {
        return backerStyleFill(side.slice(3));
      }
      const source = isPat(side) ? patternSourceFor(side) : "#" + side.slice(2);
      if (!source || !source.tanks) {
        return source;
      }
      const tread = document.createElement("canvas");
      tread.width = 400;
      tread.height = 240;
      tread.getContext("2d").drawImage(source.tanks, 68, 0, 12, 80, 0, 0, 70, 228);
      tread.shaded = true;
      return tread;
    }); // (the game's own paints: their tread as on a painted tank in a round, so the pattern is the same size)
  if (fills.some((fill) => !fill)) {
    return null;
  } // (a paint still loading)
  const c = document.createElement("canvas");
  c.width = 400;
  c.height = 240;
  const g = c.getContext("2d");
  const over = document.createElement("canvas");
  over.width = 400;
  over.height = 240;
  const paint = (fill, x, y, w, h) => {
    if (typeof fill === "string") {
      g.fillStyle = fill;
      g.fillRect(x, y, w, h);
    } else {
      g.drawImage(fill, x, y, w, h, x, y, w, h);
      if (fill.shaded) {
        over.getContext("2d").drawImage(fill, x, y, w, h, x, y, w, h);
        c.over = over;
      }
    }
  }; // (blocks of the game's paints come shaded already: put back over the game's shading, as on a painted tank)
  if (fills[2]) {
    paint(fills[2], 0, 0, 400, 240);
  } else {
    g.fillStyle = "#2b2b2b";
    g.fillRect(0, 0, 400, 240);
  }
  c.fills = fills;
  return (backerStripes[id] = c);
}
const backerStyles = {};
// a style box's look (Shadow, Cosmic...) on the Backer Treads' green, laid out like a paint
function backerStyleFill(kind) {
  if (!backerStyles[kind]) {
    const green = document.createElement("canvas");
    green.width = 400;
    green.height = 240;
    const gg = green.getContext("2d");
    gg.fillStyle = "#24bc64";
    gg.fillRect(0, 0, 400, 240);
    backerStyles[kind] = restyleAcc(green, kind, 400, 240);
  }
  return backerStyles[kind];
}
const backerShades = {};
// The blocks, one per raised link of the game's tread (7 px long, 14 px apart on its 80 px frame), drawn on the tread's
// shading, which the game moves on one of 12 steps per link as the tread turns. Two sets, so a two-tone tread keeps its
// colours in order each time a link goes round
function backerShadesFor(game, id) {
  if (backerShades[id]) {
    return backerShades[id];
  }
  const stripes = backerStripesFor(id),
    base = game.cache.getBaseTexture("game"),
    img = base && (base.__ttclMapOrig || base.source),
    frames = game.cache.getFrameData("game"),
    tread = frames && frames.getFrameByName("tread");
  if (!stripes || !img || !tread) {
    return null;
  }
  const sheet = document.createElement("canvas");
  sheet.width = 24 * 12;
  sheet.height = 80;
  const texture = PIXI.BaseTexture.fromCanvas(sheet),
    shades = [[], []];
  for (let parity = 0; parity < 2; parity++) {
    for (let step = 0; step < 12; step++) {
      const shade = frames.getFrameByName("treadShade" + step),
        top = 12 - (step * 14) / 12,
        cell = document.createElement("canvas");
      cell.width = 12;
      cell.height = 80;
      const cg = cell.getContext("2d"),
        plain = document.createElement("canvas");
      plain.width = 12;
      plain.height = 80;
      for (let link = -1; link < 6; link++) {
        const fill = stripes.fills[(link + 2 + parity) % 2],
          y = top + link * 14,
          pg = plain.getContext("2d");
        if (typeof fill === "string") {
          pg.fillStyle = fill;
          pg.fillRect(0, y, 12, 7);
        } else if (!fill.shaded) {
          pg.drawImage(fill, 0, (y * 228) / 80, 70, 20, 0, y, 12, 7);
        }
      }
      cg.drawImage(plain, 0, 0);
      cg.globalCompositeOperation = "multiply";
      cg.drawImage(img, tread.x, tread.y, 12, 80, 0, 0, 12, 80); // the game's shading, as on a coloured tread
      cg.globalCompositeOperation = "destination-in";
      cg.drawImage(plain, 0, 0); // (only on the blocks, so the tread shows through between them)
      cg.globalCompositeOperation = "source-over";
      for (let link = -1; link < 6; link++) {
        const fill = stripes.fills[(link + 2 + parity) % 2],
          y = top + link * 14;
        if (typeof fill !== "string" && fill.shaded) {
          cg.drawImage(fill, 0, (y * 228) / 80, 70, 20, 0, y, 12, 7);
        }
      } // (the game's paints come shaded already)
      cg.globalCompositeOperation = "destination-in";
      cg.drawImage(img, tread.x, tread.y, 12, 80, 0, 0, 12, 80);
      cg.globalCompositeOperation = "source-over";
      cg.drawImage(img, shade.x, shade.y, 12, 80, 0, 0, 12, 80);
      sheet.getContext("2d").drawImage(cell, (parity * 12 + step) * 12, 0);
      shades[parity][step] = new PIXI.Texture(texture, new PIXI.Rectangle((parity * 12 + step) * 12, 0, 12, 80));
    }
  }
  return (backerShades[id] = shades);
}
// The game sets a tread's shading frame by name every frame. While Backer Treads are worn, that name picks the matching
// block picture instead, and a step that jumps round (11 to 0 or back) swaps the two-tone order
function applyTreadShades(tank, shades) {
  for (const shade of [tank.leftTreadShade, tank.rightTreadShade]) {
    if (!shade) {
      continue;
    }
    if (shades && shade.__ttclShades !== shades) {
      shade.__ttclStep = shade.__ttclShades ? shade.__ttclStep : Number(String(shade.frameName).slice(10)) || 0;
      shade.__ttclParity = 0;
      shade.__ttclShades = shades;
      Object.defineProperty(shade, "frameName", {
        configurable: true,
        get: () => "treadShade" + shade.__ttclStep,
        set: (name) => {
          const step = Number(String(name).slice(10)) || 0;
          if (step === shade.__ttclStep) {
            return;
          }
          if (Math.abs(step - shade.__ttclStep) > 6) {
            shade.__ttclParity = 1 - shade.__ttclParity;
          }
          shade.__ttclStep = step;
          shade.setTexture(shade.__ttclShades[shade.__ttclParity][step]);
        },
      });
      shade.setTexture(shades[0][shade.__ttclStep]);
    } else if (!shades && shade.__ttclShades) {
      delete shade.frameName;
      shade.__ttclShades = null;
      shade.loadTexture("game", "treadShade" + shade.__ttclStep);
    }
  }
}
export function mazePatternTick() {
  const game = mazeGame && mazeGame.deref();
  if (!game || !game.world || game.pendingDestroy || !game.state || game.state.current !== "Game") {
    clearInterval(mazeTimer);
    mazeTimer = null;
    mazeTanks = null;
    applyTeamsGone();
    return;
  }
  if (!window.PIXI || !PIXI.BaseTexture) {
    return;
  }
  const rescan = !mazeTanks || ++mazeTickN % 5 === 0;
  if (rescan) {
    // look for tanks once a second; in between only touch the ones found
    try {
      hookAimLines(game);
    } catch {}
    const now = performance.now();
    for (const key in mazeSheets) {
      if (now - mazeSheets[key].__ttclUsed > 60000) {
        try {
          mazeSheets[key].destroy();
        } catch {}
        delete mazeSheets[key];
      }
    } // (a patterned look no tank has worn for a minute is let go, as each is a copy of the game's whole picture sheet, on the graphics card too)
    mazeTanks = [];
    const walk = (o, depth) => {
      if (!o || depth > 6) {
        return;
      }
      if (o.playerId != null && o.turret && o.leftTread && o.texture) {
        mazeTanks.push(o);
        return;
      }
      const ch = o.children;
      if (ch) {
        for (let i = 0; i < ch.length; i++) {
          walk(ch[i], depth + 1);
        }
      }
    };
    walk(game.world, 0);
    fetchTeams(mazeTanks.map((tank) => String(tank.playerId)));
  }
  for (const t of mazeTanks) {
    try {
      const id = String(t.playerId),
        ov = getOverride(id, true);
      if (mapNext !== undefined && isLaika(id)) {
        for (const part of [t, t.turret, t.leftTread, t.rightTread]) {
          if (part && part.texture && part.texture.baseTexture.__ttclUsed) {
            part.texture.baseTexture.__ttclUsed = performance.now();
          }
        } // (its patterned look is still shown, so it isn't let go)
        continue;
      } // between rounds: Laika's old tank is left alone, the next one arrives already dressed
      const backer =
          ov && SETTINGS.mazeBacker !== false && !(ov.maze && ov.maze.treads === false) ? mazeBackerTreads(ov) : null,
        look = backer ? Object.assign({}, ov, { treads: backer }) : ov; // (Backer Treads worn: the treads in their look)
      mazeColours(t, id, look);
      let parts = SETTINGS.mazePatterns !== false ? mazeParts(look) : null;
      if (parts && (perfOn() || SETTINGS.mazeGlass === false)) {
        for (const part in parts) {
          const paint = parts[part] && patId(parts[part]);
          const keep = paint && (paint.startsWith("bks~") || (PAINT_FX[paint] && SETTINGS.mazeGlass !== false));
          if (paint && !keep && (perfOn() || PAINT_FX[paint])) {
            parts[part] = null;
          }
        }
        if (!parts.turret && !parts.base && !parts.treads) {
          parts = null;
        }
      } // (Performance mode: patterns in their main colour; Backer Treads and see-through paints stay unless their own Maze tab switches are off)
      const sheet = parts ? mazeSheetFor(game, t, parts, rescan) : null;
      mazeSet(t, sheet && parts.base ? sheet : null);
      mazeSet(t.turret, sheet && parts.turret ? sheet : null);
      mazeSet(t.leftTread, sheet && parts.treads ? sheet : null);
      mazeSet(t.rightTread, sheet && parts.treads ? sheet : null);
      applyTreadShades(
        t,
        sheet && parts.treads && patId(parts.treads).startsWith("bks~")
          ? backerShadesFor(game, patId(parts.treads))
          : null,
      );
    } catch {}
  }
}

export function startMaze() {
  // DEV check: every map (and its light/dark look) against paints close to its floor, measuring how much a mine, a laser and a bullet
  // stand out from the floor under them after Color Lab's changes. window.__ttclMapTest() -> a table; the picture is kept in __ttclMapTestImg
  if (!DEV_BUILD) {
    return;
  } // (the DEV build only, like __ttclDbg)
  window.__ttclMapTest = (opts) => {
    opts = opts || {};
    const game = mazeGame && mazeGame.deref();
    if (!game) {
      return "no game: start or join a game first";
    }
    let base;
    try {
      base = game.cache.getBaseTexture("game");
    } catch {}
    const src = base && (base.__ttclMapOrig || base.source);
    if (!src) {
      return "no sheet";
    }
    const orig = (n) => mapFrame(game, n),
      f0 = orig("floor0-0"),
      fm = orig("mine"),
      fb = orig("bullet");
    if (!f0 || !fm || !fb) {
      return "no frames";
    }
    const lum = (c) => (0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]) / 255,
      hx = (c) =>
        "#" +
        c
          .map((v) =>
            Math.max(0, Math.min(255, Math.round(v)))
              .toString(16)
              .padStart(2, "0"),
          )
          .join(""),
      rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const looks = [["standard", null]];
    for (const k of Object.keys(MAP_THEMES)) {
      const T = MAP_THEMES[k];
      for (const sh of ["light", "dark"]) {
        if (T[sh] && typeof T[sh].floor === "function") {
          looks.push([k, sh]);
        }
      }
      if (!T.light && !T.dark && typeof T.floor === "function") {
        looks.push([k, ""]);
      }
    }
    const W = f0.w,
      H = f0.h,
      rows = [],
      cell = 64,
      only = opts.only ? new RegExp(opts.only, "i") : null;
    const sheetC = document.createElement("canvas");
    const PA = 9;
    sheetC.width = cell * (PA + 1) * 3;
    sheetC.height = cell * looks.length;
    const SG = sheetC.getContext("2d");
    SG.fillStyle = "#222";
    SG.fillRect(0, 0, sheetC.width, sheetC.height);
    SG.font = "9px sans-serif";
    const tint = (fr, colHex) => {
      const c = document.createElement("canvas");
      c.width = fr.w;
      c.height = fr.h;
      const g = c.getContext("2d");
      g.drawImage(src, fr.x, fr.y, fr.w, fr.h, 0, 0, fr.w, fr.h);
      g.globalCompositeOperation = "multiply";
      g.fillStyle = colHex;
      g.fillRect(0, 0, fr.w, fr.h);
      g.globalCompositeOperation = "destination-in";
      g.drawImage(src, fr.x, fr.y, fr.w, fr.h, 0, 0, fr.w, fr.h);
      g.globalCompositeOperation = "source-over"; // (so an edge drawn on it later sits on top instead of cutting it out)
      return c;
    };
    const withRim = (c, fr, rim) => {
      if (!rim) {
        return c;
      }
      const g = c.getContext("2d");
      addRim(
        g,
        fr.w,
        fr.h,
        (c2, x, y, ww, hh) => c2.drawImage(src, fr.x, fr.y, fr.w, fr.h, x, y, ww, hh),
        rim[0],
        rim[1],
      );
      return c;
    };
    let li = 0;
    for (const [key, sh] of looks) {
      if (only && !only.test(key)) {
        li++;
        continue;
      }
      const fc = document.createElement("canvas");
      fc.width = W;
      fc.height = H;
      const fg = fc.getContext("2d", { willReadFrequently: true });
      try {
        if (key === "standard") {
          fg.drawImage(src, f0.x, f0.y, W, H, 0, 0, W, H);
        } else {
          const T = MAP_THEMES[key],
            v = sh ? T[sh] : T;
          if (v.keepStandard) {
            fg.drawImage(src, f0.x, f0.y, W, H, 0, 0, W, H);
          } else {
            v.floor(fg, 0, W, H, src, orig);
          }
        }
      } catch (e) {
        rows.push([key, sh, "floor error " + e.message]);
        li++;
        continue;
      }
      const fd = fg.getImageData(0, 0, W, H).data;
      let r = 0,
        g2 = 0,
        b = 0,
        n = 0;
      for (let i = 0; i < fd.length; i += 16) {
        r += fd[i];
        g2 += fd[i + 1];
        b += fd[i + 2];
        n++;
      }
      const floor = readFloorTones(fd) || [r / n, g2 / n, b / n]; // (with its dark and light tones, as the game's edges are picked)
      const fH = hx(floor),
        fl = lum(floor),
        paints = [
          fH,
          hx(floor.map((v) => v + 25)),
          hx(floor.map((v) => v - 25)),
          "#000000",
          "#0d0208",
          "#ffffff",
          "#808080",
          hx([floor[1], floor[2], floor[0]].map((v) => Math.min(255, v * 1.1))),
          hx(floor.map((v) => 255 - v)),
        ];
      // how far the thing is from the floor under it, over the thing's own pixels (mean colour distance, 0..441)
      const score = (thing, fr, ox, oy) => {
        const tc = document.createElement("canvas");
        tc.width = fr.w;
        tc.height = fr.h;
        const tg = tc.getContext("2d", { willReadFrequently: true });
        tg.drawImage(fc, ox, oy, fr.w, fr.h, 0, 0, fr.w, fr.h);
        const fl0 = tg.getImageData(0, 0, fr.w, fr.h).data;
        tg.drawImage(thing, 0, 0);
        const d = tg.getImageData(0, 0, fr.w, fr.h).data,
          a = thing.getContext("2d").getImageData(0, 0, fr.w, fr.h).data;
        let s = 0,
          m = 0;
        for (let i = 0; i < d.length; i += 4) {
          if (a[i + 3] > 40) {
            s += Math.hypot(d[i] - fl0[i], d[i + 1] - fl0[i + 1], d[i + 2] - fl0[i + 2]);
            m++;
          }
        }
        return m ? s / m : 0;
      };
      const lineScore = (colHex) => {
        const c = rgb(colHex);
        let s = 0,
          m = 0;
        for (let i = 0; i < fd.length; i += 4) {
          s += Math.hypot(fd[i] - c[0], fd[i + 1] - c[1], fd[i + 2] - c[2]);
          m++;
        }
        return s / m;
      }; // (a thin line: its colour against every floor pixel it could cross)
      const worst = { mine: 999, laser: 999, bullet: 999 };
      const det = [],
        beamsNudged = [];
      SG.drawImage(fc, 0, li * cell, cell, cell);
      SG.fillStyle = fl > 0.5 ? "#000" : "#fff";
      SG.fillText((key + (sh ? " " + sh : "")).slice(0, 14), 2, li * cell + 10);
      paints.forEach((p, pi) => {
        const rim = rimFor(p, floor),
          mine = withRim(tint(fm, p), fm, rim);
        const bul = (() => {
          const mk = document.createElement("canvas");
          mk.width = fb.w;
          mk.height = fb.h;
          mk.getContext("2d").drawImage(src, fb.x, fb.y, fb.w, fb.h, 0, 0, fb.w, fb.h);
          const c = document.createElement("canvas");
          c.width = fb.w;
          c.height = fb.h;
          bulletArt(
            c.getContext("2d"),
            mk,
            fb.w,
            fb.h,
            p,
            lum(rgb(p)) > 0.55 ? "#111318" : "#f4f4f2",
            undefined,
            undefined,
            rim,
          );
          return c;
        })();
        const ms = score(mine, fm, (W - fm.w) / 2, (H - fm.h) / 2),
          ls = lineScore(p),
          bs = score(bul, fb, (W - fb.w) / 2, (H - fb.h) / 2);
        worst.mine = Math.min(worst.mine, ms);
        worst.laser = Math.min(worst.laser, ls);
        worst.bullet = Math.min(worst.bullet, bs);
        det.push([p, Math.round(ms), Math.round(ls), Math.round(bs)]);
        // picture: per paint, a floor piece with the mine, a laser stroke and a bullet (bullet drawn 3x so it can be judged)
        const x0 = cell * (1 + pi) * 3;
        SG.drawImage(fc, 0, 0, W, H, x0, li * cell, cell * 3, cell);
        SG.drawImage(mine, x0 + 4, li * cell + (cell - fm.h * 0.8) / 2, fm.w * 0.8, fm.h * 0.8);
        const beam = readBeamColour(parseInt(p.slice(1), 16), floor.slice(0, 3)); // (as applyAimVisibility shows it)
        SG.strokeStyle = "#" + beam.toString(16).padStart(6, "0");
        SG.lineWidth = 2;
        SG.beginPath();
        SG.moveTo(x0 + cell * 0.9, li * cell + cell * 0.8);
        SG.lineTo(x0 + cell * 1.9, li * cell + cell * 0.2);
        SG.stroke();
        beamsNudged.push(beam === parseInt(p.slice(1), 16) ? null : p);
        SG.imageSmoothingEnabled = false;
        SG.drawImage(bul, x0 + cell * 2.1, li * cell + cell / 2 - fb.h * 1.5, fb.w * 3, fb.h * 3);
        SG.imageSmoothingEnabled = true;
        SG.fillStyle = p;
        SG.fillRect(x0, li * cell + cell - 6, 10, 6);
      });
      rows.push({
        map: key + (sh ? " (" + sh + ")" : ""),
        floor: fH,
        mine: Math.round(worst.mine),
        laser: Math.round(worst.laser),
        bullet: Math.round(worst.bullet),
        det,
        beamsNudged: beamsNudged.filter(Boolean),
      });
      li++;
    }
    try {
      window.__ttclMapTestImg = sheetC.toDataURL("image/jpeg", 0.8);
    } catch {}
    window.__ttclMapTestRows = rows;
    return rows
      .map((r) =>
        r.map ? r.map + " " + r.floor + " mine " + r.mine + " laser " + r.laser + " bullet " + r.bullet : r.join(" "),
      )
      .join("\n");
  };
}
