import { trophyOfPaint } from "../content/achievement-paints.js";
import { HV_HALO_COLOURS, drawHalo } from "../content/box-heaven.js";
import { TTOC_THEMES } from "../content/box-ttoc.js";
import {
  HAT_FIT,
  HELMET_HUES,
  PIC2,
  PIC2_FIT,
  PIC2_ITEMS,
  drawHatPic,
  drawMaskPic,
  drawPic2,
  drawRaceNumber,
  drawSakuraItem,
  drawSprayCans,
  drawThemeItem,
  helmetVariant,
  itemKit,
  pic2Variant,
  restyleHazmat,
  restyleWings,
  sakuraAcc,
} from "../content/box-sakura.js";
import { drawAura, drawEyewear } from "../content/box-shadow.js";
import { ACC_BOXES, GX_ACC, GX_PAINT, PAINT_FX, PATTERN_NAMES } from "../content/colours.js";
import {
  CUSTOM_ART,
  CUSTOM_ICONS,
  HEAVEN_BOX_PIC,
  SIDE_ART,
  SIDE_PARTS,
  STYLED_PICS,
  UNUSED_ITEMS,
  applySideParts,
  buildGalaxyArt,
  buildPaintPatterns,
  customReq,
  drawBlackHoleBox,
  gxCans,
  gxIcons,
  paintLabel,
  paintLayout,
  readBetaBwPixel,
  recolour,
  savedReq,
  spectralPixel,
  swAsked,
} from "../content/custom-boxes.js";
import { ART_BLOBS, BOX_ART_REV, BOX_GROUPS, CUSTOM_BOX_IDS, GARAGE_PICS } from "../content/garage-folders.js";
import { loadImg } from "../content/images.js";
import { PICTURE_ITEMS, PICTURE_PAINTS, SHELF_PICS, drawHopper } from "../content/laika.js";
import { rewardsOf, trophyByKey } from "../content/laika-trophies.js";
import { CUSTOM_ANY_LAYOUT, MAZE_TILE } from "../content/maze-patterns.js";
import { BACKER_CAMO, BACKER_VARIANTS, EXT_BOXPIC, EXT_ITEM, GAME_NAMES, restyleAcc } from "../content/registries.js";
import { drawPartFx } from "../content/tank-icon.js";
import { achPaintsOf, boxOpen, trophyUsable, usableTrophies } from "./achievements.js";
import { ASSET_MAP, getAssetMap } from "./assets.js";
import { drawnArt, origDrawImage, queuedPic, swapAsked } from "./draw-swap.js";
import { COMMUNITY_PICS, drawItemArt } from "./community.js";
import { refreshSoon } from "./game-socket.js";
import { garageGame, readGarageIcons } from "./garage.js";
import {
  PIC_CACHE,
  TANK_PARTS,
  artCacheSave,
  artOf,
  artRestore,
  lazyArt,
  loadTankParts,
  picBlobGet,
  picCacheLoad,
  picCacheSave,
  readBoxLabel,
  wornIcon,
} from "./garage-boxes.js";
import { ONLINE_ITEMS, ONLINE_PAINTS, PRE_BOXES, readOnlineArt } from "./online-boxes.js";
import { renderPalette } from "./palette.js";
import { PLAYER_COLOR_MAP, SETTINGS } from "./storage.js";
import { MASK_FIT, cropCanvas, sakuraBoxPic, sakuraSprites, shadowArt, themedBoxPic } from "./trophy-art.js";

export let CUSTOM_BOXES;
EXT_BOXPIC.glass = {
  ramp: [
    [0, [10, 24, 34]],
    [0.35, [60, 120, 150]],
    [0.65, [150, 210, 230]],
    [0.88, [220, 245, 255]],
    [1, [255, 255, 255]],
  ],
  overlay() {},
}; // (the Glass box's picture: pale glass blue)
EXT_BOXPIC.backer = {
  from: 6,
  ramp: [
    [0, [30, 18, 2]],
    [0.35, [130, 84, 10]],
    [0.65, [222, 168, 40]],
    [0.88, [255, 226, 140]],
    [1, [255, 255, 255]],
  ],
  overlay() {},
}; // (the Backer box's picture: the game's green Backer box in gold, so the two aren't mistaken)
export const boxEnabled = (id) => !(SETTINGS.boxOff && SETTINGS.boxOff[id]); // a Color Lab box switched off in ⚙ Settings: not shown, not loaded
export const boxAvailable = (b) =>
  b.trophies ? boxOpen(b.id) || usableTrophies().some((t) => t.box === b.trophies) : boxOpen(b.inside || b.id);
export const boxShown = (b) => boxAvailable(b) && boxEnabled(b.inside || b.id); // (a box inside Pre-release goes with it)
const customBoxByPrefix = (key) => CUSTOM_BOXES.find((b) => b.prefix && key.startsWith(b.prefix));
// Glass and Transparent versions of any item (the item effect switch), named by the item they're made from:
// "gls-g-turret43" (a game item) or "trn-c-cs-dice" (a Color Lab item). Each is listed in GX_ACC the first time it's met
const FX_ACC = /^(gls|trn)-(g|c)-(.+)$/;
function readFxAcc(key) {
  const m = FX_ACC.exec(String(key));
  if (!m) {
    return null;
  }
  const game = m[2] === "g",
    base = game ? null : GX_ACC[m[3]],
    part = /(turret|barrel|front|back)\d+$/.exec(m[3]);
  let slot = null;
  if (game) {
    slot = part && part.index === 0 ? part[1] : null;
  } else if (base) {
    slot = base.slot;
  } else if (customBoxByPrefix(m[3]) && part) {
    slot = part[1];
  } // (a box item like "sp-turret43": the slot is in its key)
  if (!slot) {
    return null;
  }
  const name = (game ? GAME_NAMES[m[3]] : customTitle(m[3])) || m[3];
  return (GX_ACC[key] = { slot, name: (m[1] === "gls" ? "Glass " : "Transparent ") + name, box: "glassfx" });
}
// A player's own Backer Treads, picked in the 🛞 Treads panel: one colour or two-tone. Each side is a Color Lab paint,
// a TankTrouble pattern paint (gp42) or a colour: "bk-one-gp42-front33", "bk-two-pt-lava_e02020-front33".
// Listed the first time it's met, like the Glass and Transparent versions
const backerTone = (side) =>
  /^[0-9a-f]{6}$/.test(side)
    ? { rgb: [0, 2, 4].map((n) => parseInt(side.slice(n, n + 2), 16)) }
    : (GX_PAINT[side] && !PAINT_FX[side]) || (/^gp\d+$/.test(side) && PATTERN_NAMES[side.slice(2)])
      ? { paint: side }
      : /^st-(sh|gx|hv|hk|ho|op)$/.test(side)
        ? { style: side.slice(3) }
        : /^bk-[a-z]+$/.test(side) && BACKER_VARIANTS[side + "-front33"] && BACKER_VARIANTS[side + "-front33"].avg
          ? Object.assign({}, BACKER_VARIANTS[side + "-front33"])
          : null; // (st-sh: a style box's version, like Shadow; bk-red: one of the Backer box's colours)
function readBackerTwo(key) {
  const one = /^bk-one-([a-z0-9-]+)-front33$/.exec(String(key));
  if (one) {
    const tone = backerTone(one[1]);
    if (!tone) {
      return null;
    }
    BACKER_VARIANTS[key] = Object.assign({ item: "front33", label: "Your colour" }, tone);
    return (GX_ACC[key] = { slot: "front", name: "Your Backer Treads", box: "backerfx" });
  }
  const m = /^bk-two-([a-z0-9-]+)_([a-z0-9-]+)-front33$/.exec(String(key));
  if (!m) {
    return null;
  }
  const first = backerTone(m[1]),
    second = backerTone(m[2]);
  if (!first || !second) {
    return null;
  }
  BACKER_VARIANTS[key] = { item: "front33", label: "Your two-tone", two: [first, second] };
  return (GX_ACC[key] = { slot: "front", name: "Your Two-Tone Backer Treads", box: "backerfx" });
}
export const isCustomKey = (key) =>
  !!customBoxByPrefix(String(key)) || !!(GX_ACC[key] || readFxAcc(key) || readBackerTwo(key)) || !!GX_PAINT[key];
export const boxOfKey = (key) => {
  const b = customBoxByPrefix(String(key));
  if (b) {
    return b.id;
  }
  if (GX_ACC[key]) {
    const inside = CUSTOM_BOXES.find((x) => x.id === GX_ACC[key].box && x.inside);
    return inside ? inside.inside : GX_ACC[key].box || "galaxy";
  }
  const pb = CUSTOM_BOXES.find((x) => (x.paints || []).includes("p:" + key));
  return pb ? pb.inside || pb.id : null;
};
export const customUsable = (key) =>
  String(key).startsWith("pt-aw-")
    ? !!(trophyOfPaint(key) && trophyUsable(trophyOfPaint(key).key))
    : isCustomKey(key) && (boxOfKey(key) === "hall" ? trophyUsable(key) : boxOpen(boxOfKey(key)));
export const customItems = (box, slot) =>
  customItems0(box, slot).filter((it) => !UNUSED_ITEMS.has(String(it).slice(5)));
const customItems0 = (box, slot) =>
  box.trophies
    ? usableTrophies()
        .filter((t) => t.box === box.trophies)
        .flatMap((t) =>
          rewardsOf(t)
            .filter((r) => r[1] === slot)
            .map((r) => "ttcl:" + r[0]),
        )
        .concat(
          box.trophies === "galaxy" && boxOpen("galaxy")
            ? Object.keys(GX_ACC)
                .filter((k) => GX_ACC[k].slot === slot && !GX_ACC[k].box)
                .map((k) => "ttcl:" + k)
            : [],
        )
    : box.items
      ? Object.keys(GX_ACC)
          .filter((k) => GX_ACC[k].box === box.items && GX_ACC[k].slot === slot)
          .map((k) => "ttcl:" + k)
      : ((ACC_BOXES[box.from] && ACC_BOXES[box.from][slot]) || []).map((n) => "ttcl:" + box.prefix + slot + n);
export function customTitle(key) {
  if (GX_ACC[key]) {
    return GX_ACC[key].name;
  }
  const b = customBoxByPrefix(key);
  if (!b) {
    const t = trophyByKey(key);
    return t ? (t.alt === key ? t.altItem : t.item) : key;
  }
  const rest = key.slice(b.prefix.length);
  return b.name + " " + (GAME_NAMES[rest] || rest.replace(/^([a-z]+)(\d+)$/, "$1 #$2"));
}
// Items whose shelf picture is drawn along with them (the game's own shelf picture painted to match), so one whose
// picture came back from the saved copy draws it again rather than showing the worn picture cropped
export const drawsOwnShelf = (key) =>
  BACKER_VARIANTS[key] !== undefined ||
  /^(sh|gx|hv|hk|ho|op|cu)-a-|^(sh|gx)-haz(mat|hose)$|^(lr|th|bb|hh|hl)-/.test(key) ||
  customBoxByPrefix(key) !== undefined;
// A game item's own shelf picture (front-on, as the game's boxes show it) painted the way its worn picture was. It is
// placed as if it were the worn picture, so a pattern comes out the size and place it has on the tank instead of
// several times smaller across the small shelf picture. paint(picture, width, height) returns the painted copy
function readShelfLike(icon, worn, paint) {
  const iconWidth = icon.naturalWidth || icon.width,
    iconHeight = icon.naturalHeight || icon.height,
    shelf = cropCanvas(icon),
    wornPart = cropCanvas(worn),
    scale = Math.max(shelf.width, shelf.height) / Math.max(wornPart.width, wornPart.height),
    room = Math.max(iconWidth, Math.round((worn.naturalWidth || worn.width) * scale)),
    left = Math.max(0, Math.min(room - iconWidth, Math.round(wornPart.left * scale - shelf.left))),
    top = Math.max(0, Math.round(wornPart.top * scale - shelf.top));
  const c = document.createElement("canvas");
  c.width = room;
  c.height = Math.max(Math.round((worn.naturalHeight || worn.height) * scale), top + iconHeight);
  c.getContext("2d").drawImage(icon, left, top);
  const painted = paint(c, c.width, c.height),
    out = document.createElement("canvas");
  out.width = iconWidth;
  out.height = iconHeight;
  out.getContext("2d").drawImage(painted, left, top, iconWidth, iconHeight, 0, 0, iconWidth, iconHeight);
  return out;
}
// recolours only a Backer item's green, keeping the item's own shading
function drawBackerVariant(img, vr, tiles, patternScale, patternX = 0, patternY = 0) {
  const width = img.naturalWidth || img.width,
    height = img.naturalHeight || img.height,
    scale = patternScale || width / 1280,
    fills = {};
  for (const paint in tiles || {}) {
    const fc = document.createElement("canvas");
    fc.width = width;
    fc.height = height;
    const fg = fc.getContext("2d");
    fg.fillStyle = fg.createPattern(tiles[paint], "repeat");
    fg.setTransform(scale, 0, 0, scale, patternX, patternY);
    fg.fillRect(-patternX / scale, -patternY / scale, width / scale, height / scale);
    fills[paint] = fg.getImageData(0, 0, width, height).data;
  } // (each paint at half the size it has on a tank, so the pattern shows on a small item)
  const styled = {};
  for (const side of vr.two || []) {
    if (side.style && !styled[side.style]) {
      styled[side.style] = restyleAcc(img, side.style, width, height)
        .getContext("2d")
        .getImageData(0, 0, width, height).data;
    }
  } // (a style box's version of the item, for its blocks)
  let left = 0,
    right = width,
    tones = null;
  if (vr.rainbow || vr.two) {
    const sc = document.createElement("canvas");
    sc.width = width;
    sc.height = height;
    const sg = sc.getContext("2d", { willReadFrequently: true });
    sg.drawImage(img, 0, 0);
    const px = sg.getImageData(0, 0, width, height).data;
    left = width;
    right = 0;
    let top = height,
      bottom = 0;
    for (let i = 3; i < px.length; i += 4) {
      if (px[i]) {
        const x = ((i - 3) / 4) % width,
          y = Math.floor((i - 3) / 4 / width);
        left = Math.min(left, x);
        right = Math.max(right, x + 1);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y + 1);
      }
    } // (the rainbow runs across the item itself)
    if (vr.two) {
      // each tread block's bright face is found on its own (the darker ledges join the blocks), the blocks along the
      // top and the bottom are coloured by turns from left to right, and the rest of the green spreads out from them
      const green = (pixel, bright) => {
        const at = pixel * 4,
          brightest = Math.max(px[at], px[at + 1], px[at + 2]);
        return (
          px[at + 3] &&
          px[at + 1] === brightest &&
          brightest - Math.min(px[at], px[at + 1], px[at + 2]) >= 16 &&
          (!bright || brightest >= 170)
        );
      };
      const owner = new Int32Array(width * height).fill(-1),
        blocks = [],
        midY = (top + bottom) / 2;
      for (let start = 0; start < width * height; start++) {
        if (owner[start] !== -1 || !green(start, true)) {
          continue;
        }
        const stack = [start];
        let sumX = 0,
          sumY = 0,
          count = 0;
        owner[start] = blocks.length;
        while (stack.length) {
          const pixel = stack.pop(),
            x = pixel % width;
          sumX += x;
          sumY += Math.floor(pixel / width);
          count++;
          for (const next of [x > 0 ? pixel - 1 : -1, x < width - 1 ? pixel + 1 : -1, pixel - width, pixel + width]) {
            if (next >= 0 && next < width * height && owner[next] === -1 && green(next, true)) {
              owner[next] = blocks.length;
              stack.push(next);
            }
          }
        }
        blocks.push({ x: sumX / count, y: sumY / count, tone: 0, block: count >= (width * height) / 8000 });
      }
      const real = blocks.filter((block) => block.block);
      for (const row of [real.filter((block) => block.y < midY), real.filter((block) => block.y >= midY)]) {
        row.sort((first, second) => first.x - second.x);
        row.forEach((block, rank) => {
          block.tone = rank % 2;
        });
      }
      for (const block of blocks) {
        if (!block.block && real.length) {
          block.tone = real.reduce((best, other) =>
            Math.hypot(other.x - block.x, other.y - block.y) < Math.hypot(best.x - block.x, best.y - block.y)
              ? other
              : best,
          ).tone;
        }
      } // (specks too small to be a block take the colour of the block beside them)
      tones = new Uint8Array(width * height);
      let queue = [];
      for (let pixel = 0; pixel < width * height; pixel++) {
        if (owner[pixel] !== -1) {
          tones[pixel] = blocks[owner[pixel]].tone;
          queue.push(pixel);
        }
      }
      while (queue.length) {
        const nextQueue = [];
        for (const pixel of queue) {
          const x = pixel % width;
          for (const next of [x > 0 ? pixel - 1 : -1, x < width - 1 ? pixel + 1 : -1, pixel - width, pixel + width]) {
            if (next >= 0 && next < width * height && owner[next] === -1 && green(next, false)) {
              owner[next] = owner[pixel];
              tones[next] = tones[pixel];
              nextQueue.push(next);
            }
          }
        }
        queue = nextQueue;
      } // (each darker face and ledge takes the colour of the block it grows from)
    }
  }
  const toRgb = (hue, sat, l) => {
    const c2 = (1 - Math.abs(2 * l - 1)) * sat,
      h = hue / 60,
      x2 = c2 * (1 - Math.abs((h % 2) - 1)),
      m2 = l - c2 / 2,
      rgb = [
        [c2, x2, 0],
        [x2, c2, 0],
        [0, c2, x2],
        [0, x2, c2],
        [x2, 0, c2],
        [c2, 0, x2],
      ][Math.floor(h) % 6];
    return [(rgb[0] + m2) * 255, (rgb[1] + m2) * 255, (rgb[2] + m2) * 255];
  };
  return recolour(img, (d, i) => {
    const r = d[i] / 255,
      g = d[i + 1] / 255,
      b = d[i + 2] / 255,
      max = Math.max(r, g, b),
      min = Math.min(r, g, b),
      light = (max + min) / 2,
      chroma = max - min;
    if (g !== max || chroma < 0.06) {
      return;
    }
    const sat = chroma / (1 - Math.abs(2 * light - 1));
    const spec = tones ? vr.two[tones[i / 4]] : vr,
      fill = spec.paint && fills[spec.paint];
    let rgb;
    if (spec.style) {
      rgb = [styled[spec.style][i], styled[spec.style][i + 1], styled[spec.style][i + 2]];
    } else if (fill) {
      const k = Math.min(1.6, light / 0.45);
      rgb = [fill[i] * k, fill[i + 1] * k, fill[i + 2] * k];
    } else if (vr.rainbow) {
      const x = (i / 4) % width;
      rgb = toRgb(Math.min(330, Math.max(0, ((x - left) / Math.max(1, right - left)) * 330)), sat, light);
    } else {
      rgb = spec.rgb
        ? spec.rgb.map((value) => value * Math.min(1.6, light / 0.45))
        : spec.hue == null
          ? toRgb(0, 0, spec.black ? light * 0.35 : Math.min(0.85, light * 1.3))
          : toRgb(spec.hue, sat, light);
    }
    d[i] = Math.min(255, rgb[0]);
    d[i + 1] = Math.min(255, rgb[1]);
    d[i + 2] = Math.min(255, rgb[2]);
  });
}
let PAINT_ART = null;
export function getCustomArt(key, savedOnly) {
  if (CUSTOM_ART[key]) {
    return Promise.resolve(CUSTOM_ART[key]);
  }
  if (customReq[key]) {
    return customReq[key];
  }
  if (savedReq[key]) {
    return savedReq[key];
  }
  if (savedOnly) {
    return getAssetMap()
      .then(() => (PIC_CACHE ? null : picBlobGet(key)))
      .then(() => (ART_BLOBS[key] instanceof Blob ? artRestore(key) : false))
      .then(() => CUSTOM_ART[key] || null)
      .catch(() => null);
  } // (only a picture saved before, never drawn now)
  return (savedReq[key] = getAssetMap()
    .then(() => (PIC_CACHE ? null : picBlobGet(key)))
    .then(() => (ART_BLOBS[key] instanceof Blob ? artRestore(key) : false))
    .catch(() => false)
    .then((ok) => {
      if (ok && CUSTOM_ART[key]) {
        return CUSTOM_ART[key];
      }
      return Promise.resolve(drawCustomArt(key)).then((c) => {
        if (c) {
          if (PIC_CACHE) {
            artCacheSave(key);
          } else {
            setTimeout(
              () =>
                picCacheLoad()
                  .then(() => artCacheSave(key))
                  .catch(() => {}),
              4000,
            );
          }
        }
        return c || null;
      }); // (saved for next time once the game has finished starting)
    })
    .finally(() => {
      delete savedReq[key];
    }));
}
// a Backer item's shelf picture is drawn from the game's own icon, which a saved picture doesn't carry
export function redrawBacker(key) {
  const art = CUSTOM_ART[key];
  delete CUSTOM_ART[key];
  const drawing = drawCustomArt(key);
  CUSTOM_ART[key] ??= art; // (the item stays usable while its picture is redrawn)
  return drawing;
}
function drawCustomArt(key) {
  if (CUSTOM_ART[key]) {
    return Promise.resolve(CUSTOM_ART[key]);
  }
  if (customReq[key]) {
    return customReq[key];
  }
  if (ONLINE_ITEMS[key]) {
    // an item or paint sent online (a beta copy's Pre-release box): its pictures as they were sent
    const paint = ONLINE_ITEMS[key].slot === "paint";
    customReq[key] = readOnlineArt(key)
      .then(async ({ art, icon }) => {
        const [img, ic] = await Promise.all([art ? loadImg(art) : null, icon ? loadImg(icon) : null]);
        if (!img) {
          return null;
        }
        const c = document.createElement("canvas");
        c.width = paint ? 400 : 640;
        c.height = paint ? 240 : 384;
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        if (!paint) {
          CUSTOM_ICONS[key] = ic || null;
        }
        CUSTOM_ART[key] = c;
        afterCustomArt(key);
        return c;
      })
      .catch(() => null)
      .finally(() => {
        delete customReq[key];
      });
    return customReq[key];
  }
  const gamePaint = /^gp(\d+)$/.exec(key);
  if (BACKER_CAMO[key] || gamePaint) {
    // the game's Emerald camo (Backer box) recoloured, or one of the game's pattern paints as it is (gp42, for Backer
    // Treads), cut from the hull and mirrored so it tiles like Color Lab's paints
    const colour = "colours/colour" + (gamePaint ? gamePaint[1] : 33);
    customReq[key] = getAssetMap()
      .then((map) => (map[colour] ? loadImg(map[colour]) : null))
      .then((img) => {
        if (!img) {
          return null;
        }
        const scale = (img.naturalWidth || img.width) / 640,
          patch = document.createElement("canvas"),
          c = document.createElement("canvas");
        patch.width = 200;
        patch.height = 120;
        patch
          .getContext("2d")
          .drawImage(
            gamePaint ? img : drawBackerVariant(img, BACKER_CAMO[key]),
            200 * scale,
            235 * scale,
            200 * scale,
            100 * scale,
            0,
            0,
            200,
            120,
          );
        c.width = 400;
        c.height = 240;
        const g = c.getContext("2d");
        for (const [flipX, flipY] of [
          [1, 1],
          [-1, 1],
          [1, -1],
          [-1, -1],
        ]) {
          g.setTransform(flipX, 0, 0, flipY, flipX < 0 ? 400 : 0, flipY < 0 ? 240 : 0);
          g.drawImage(patch, 0, 0);
        } // (mirrored four ways, so the camo repeats without a seam)
        CUSTOM_ART[key] = c;
        afterCustomArt(key);
        return c;
      })
      .catch(() => null)
      .finally(() => {
        delete customReq[key];
      });
    return customReq[key];
  }
  if (PICTURE_PAINTS[key]) {
    customReq[key] = loadImg(PICTURE_PAINTS[key])
      .then((img) => {
        if (!img) {
          return null;
        }
        const c = document.createElement("canvas");
        c.width = 400;
        c.height = 240;
        c.getContext("2d").drawImage(img, 0, 0, 400, 240);
        CUSTOM_ART[key] = c;
        afterCustomArt(key);
        return c;
      })
      .catch(() => null)
      .finally(() => {
        delete customReq[key];
      });
    return customReq[key];
  }
  if (key.startsWith("pt-") && GX_PAINT[key]) {
    // (the game's TankTrouble font is loaded first: the sponsor decals use it)
    const fontReady = PAINT_ART
      ? Promise.resolve()
      : Promise.race([
          document.fonts && document.fonts.load
            ? document.fonts.load("bold 20px TankTrouble").catch(() => {})
            : Promise.resolve(),
          new Promise((r) => setTimeout(r, 1500)),
        ]);
    return (customReq[key] = fontReady
      .then(() => {
        if (!PAINT_ART) {
          try {
            PAINT_ART = buildPaintPatterns();
          } catch {
            PAINT_ART = {};
          }
        }
        if (PAINT_ART[key]) {
          CUSTOM_ART[key] = PAINT_ART[key];
          afterCustomArt(key);
        }
        return CUSTOM_ART[key] || null;
      })
      .finally(() => {
        delete customReq[key];
      }));
  }
  if (/^sk-a-[a-z]+\d+$/.test(key)) {
    // the game's snow items as heaps of sakura petals
    const item = key.slice(5);
    customReq[key] = getAssetMap()
      .then(async (map) => {
        const u = map["acc640/" + item] || map["accessories/" + item];
        const [img, ic, sp] = await Promise.all([
          u ? loadImg(u) : null,
          map["accIcon/" + item] ? loadImg(map["accIcon/" + item]) : null,
          sakuraSprites(),
        ]);
        if (!img) {
          return null;
        }
        if (ic) {
          CUSTOM_ICONS[key] = sakuraAcc(ic, sp);
        }
        const c = sakuraAcc(img, sp, 640, 384);
        CUSTOM_ART[key] = c;
        afterCustomArt(key);
        return c;
      })
      .catch(() => null)
      .finally(() => {
        delete customReq[key];
      });
    return customReq[key];
  }
  if (FX_ACC.test(key) && readFxAcc(key)) {
    // an item made see-through: drawn like a part in the Glass or Transparent paint
    const [, fx, kind, base] = FX_ACC.exec(key);
    customReq[key] = (
      kind === "g"
        ? getAssetMap().then((map) => {
            const u = map["acc640/" + base] || map["accessories/" + base];
            return u ? loadImg(u) : null;
          })
        : getCustomArt(base)
    )
      .then((img) => {
        if (!img) {
          return null;
        }
        const c = document.createElement("canvas");
        c.width = 640;
        c.height = 384;
        drawPartFx(c.getContext("2d"), img, PAINT_FX[fx === "gls" ? "pt-glass" : "pt-clear"], 640, 384);
        CUSTOM_ART[key] = c;
        afterCustomArt(key);
        return c;
      })
      .catch(() => null)
      .finally(() => {
        delete customReq[key];
      });
    return customReq[key];
  }
  const styled =
    /^(sh|gx|hv|hk|ho|op|cu)-a-([a-z]+\d+)$/.exec(key) ||
    /^(?:lr|th|bb|hh|hl)-(sh|gx|hv|hk|ho|op|cu|ox|og|silver)$/.exec(key);
  if (styled) {
    // a game accessory in Shadow / Cosmic / Heavenly / Hacker / Holo / Cursed / onyx style, or an item with Color Lab's
    // own pictures (STYLED_PICS), whose shelf picture is already front-on
    const kind = styled[1],
      item = styled[2] || "turret50",
      own = STYLED_PICS[key.slice(0, 2)],
      paint = (pic, width, height) => {
        if (kind !== "silver") {
          return restyleAcc(pic, kind, width, height);
        }
        const plain = document.createElement("canvas");
        plain.width = width;
        plain.height = height;
        plain.getContext("2d").drawImage(pic, 0, 0, width, height);
        return plain;
      };
    customReq[key] = getAssetMap()
      .then(async (map) => {
        const u = own ? own[0] : map["acc640/" + item] || map["accessories/" + item],
          iconUrl = own ? own[1] : map["accIcon/" + item],
          [img, ic] = await Promise.all([u ? loadImg(u) : null, iconUrl ? loadImg(iconUrl) : null]);
        if (!img) {
          return null;
        }
        if (own) {
          CUSTOM_ICONS[key] = ic ? paint(ic, ic.naturalWidth, ic.naturalHeight) : null;
        } else {
          CUSTOM_ICONS[key] = ic ? readShelfLike(ic, img, paint) : null;
        }
        const c = paint(img, 640, 384);
        CUSTOM_ART[key] = c;
        afterCustomArt(key);
        return c;
      })
      .catch(() => null)
      .finally(() => {
        delete customReq[key];
      });
    return customReq[key];
  }
  if (BACKER_VARIANTS[key]) {
    // a green Backer item in another colour, a rainbow or in a pattern paint
    const vr = BACKER_VARIANTS[key],
      paints = [vr.paint].concat((vr.two || []).map((side) => side.paint)).filter(Boolean);
    customReq[key] = Promise.all([getAssetMap(), ...paints.map((paint) => getCustomArt(paint))])
      .then(async ([map]) => {
        const u = map["acc640/" + vr.item] || map["accessories/" + vr.item];
        const [img, ic] = await Promise.all([
          u ? loadImg(u) : null,
          map["accIcon/" + vr.item] ? loadImg(map["accIcon/" + vr.item]) : null,
        ]);
        if (!img) {
          return null;
        }
        const tiles = {};
        for (const paint of paints) {
          if (MAZE_TILE[paint] || CUSTOM_ART[paint]) {
            tiles[paint] = MAZE_TILE[paint] || CUSTOM_ART[paint];
          }
        }
        const c = drawBackerVariant(img, vr, tiles);
        if (ic) {
          const worn = cropCanvas(img),
            shelf = cropCanvas(ic),
            wornScale = (img.naturalWidth || img.width) / 1280,
            shelfScale = wornScale * (Math.max(shelf.width, shelf.height) / Math.max(worn.width, worn.height));
          CUSTOM_ICONS[key] = drawBackerVariant(
            ic,
            vr,
            tiles,
            shelfScale,
            shelf.left - (worn.left / wornScale) * shelfScale,
            shelf.top - (worn.top / wornScale) * shelfScale,
          );
        } else {
          CUSTOM_ICONS[key] = null;
        } // (its pattern at the size and place it has on the item worn, not spread over the whole shelf picture)
        CUSTOM_ART[key] = c;
        afterCustomArt(key);
        return c;
      })
      .catch(() => null)
      .finally(() => {
        delete customReq[key];
      });
    return customReq[key];
  }
  if (COMMUNITY_PICS[key]) {
    // a player-made item from the Community box: its picture placed where its maker put it
    customReq[key] = loadImg(COMMUNITY_PICS[key].pic)
      .then((img) => {
        if (!img) {
          return null;
        }
        const c = drawItemArt(img, COMMUNITY_PICS[key].place);
        CUSTOM_ART[key] = c;
        afterCustomArt(key);
        return c;
      })
      .catch(() => null)
      .finally(() => {
        delete customReq[key];
      });
    return customReq[key];
  }
  if (HAT_FIT[key]) {
    customReq[key] = loadImg(HAT_FIT[key][0])
      .then((img) => {
        if (!img) {
          return null;
        }
        const c = drawHatPic(img, HAT_FIT[key]);
        CUSTOM_ART[key] = c;
        afterCustomArt(key);
        return c;
      })
      .catch(() => null)
      .finally(() => {
        delete customReq[key];
      });
    return customReq[key];
  }
  if (PIC2_ITEMS[key]) {
    // pictures from hand-made sheets (and the spray cans from the game's own can)
    const [pic, v] = PIC2_ITEMS[key];
    customReq[key] = getAssetMap()
      .then(async (map) => {
        const ld = (k) => (map[k] ? loadImg(map[k]) : null);
        const [barrel, base, leftTread, rightTread, turret] = await Promise.all([
          ld("barrel"),
          ld("base"),
          ld("leftTread"),
          ld("rightTread"),
          ld("turret"),
        ]);
        let c;
        if (!pic) {
          const [can, shade] = await Promise.all([
            map.sprayCan ? loadImg(map.sprayCan) : null,
            map.sprayCanShade ? loadImg(map.sprayCanShade) : null,
          ]);
          if (!can) {
            return null;
          }
          c = drawSprayCans(can, shade, v.split("|"));
        } else {
          const ph = /^phantom/.test(pic),
            [img, extra] = await Promise.all([loadImg(PIC2[pic]), ph ? loadImg(PIC2[pic + "reg"]) : null]);
          if (!img) {
            return null;
          }
          const base0 = ph && v && v.split("|")[2] === "" ? await loadImg(PIC2[pic + "nb"]) : img;
          c = drawPic2(
            pic2Variant(pic, v, base0, extra),
            PIC2_FIT[pic],
            { barrel, base, leftTread, rightTread, turret },
            key,
          );
        }
        CUSTOM_ART[key] = c;
        afterCustomArt(key);
        return c;
      })
      .catch(() => null)
      .finally(() => {
        delete customReq[key];
      });
    return customReq[key];
  }
  if (/^rc-num-\d{1,3}$/.test(key)) {
    // hangs on the game's dog-tag chain
    customReq[key] = getAssetMap()
      .then(async (map) => {
        const ld = (k) => (map[k] ? loadImg(map[k]) : null);
        const chain = (await ld("acc640/front7")) || (await ld("accessories/front7")); // the Laika Dog Tags' ball chain
        const c = drawRaceNumber(key.slice(7), { chain });
        CUSTOM_ART[key] = c;
        afterCustomArt(key);
        return c;
      })
      .catch(() => null)
      .finally(() => {
        delete customReq[key];
      });
    return customReq[key];
  }
  if (/^rc-helmet(up)?-/.test(key)) {
    // a race helmet (visor down, or up): on the dome, the barrel out of the chin under the visor
    customReq[key] = getAssetMap()
      .then(async (map) => {
        const up = key.startsWith("rc-helmetup-"),
          [img, barrel, turret] = await Promise.all([
            loadImg(PIC2[up ? "helmetup" : "helmet"]),
            map.barrel ? loadImg(map.barrel) : null,
            map.turret ? loadImg(map.turret) : null,
          ]);
        if (!img) {
          return null;
        }
        const c = drawPic2(
          helmetVariant(img, HELMET_HUES[key.slice(up ? 12 : 10)]),
          PIC2_FIT[up ? "helmetup" : "helmet"],
          { barrel, turret },
          key,
        );
        CUSTOM_ART[key] = c;
        afterCustomArt(key);
        return c;
      })
      .catch(() => null)
      .finally(() => {
        delete customReq[key];
      });
    return customReq[key];
  }
  if (MASK_FIT[key]) {
    // the oni / kitsune cut from hand-made picture
    customReq[key] = getAssetMap()
      .then(async (map) => {
        const [img, barrel, turret] = await Promise.all([
          loadImg(MASK_FIT[key].pic),
          map.barrel ? loadImg(map.barrel) : null,
          map.turret ? loadImg(map.turret) : null,
        ]);
        if (!img) {
          return null;
        }
        const c = drawMaskPic(img, MASK_FIT[key], { barrel, turret });
        CUSTOM_ART[key] = c;
        afterCustomArt(key);
        return c;
      })
      .catch(() => null)
      .finally(() => {
        delete customReq[key];
      });
    return customReq[key];
  }
  if (EXT_ITEM[key]) {
    // add-on items (achievement rewards, Shinobi, Agent): drawn by their own function, auras round the tank
    const X = EXT_ITEM[key];
    customReq[key] = getAssetMap()
      .then(async (map) => {
        const ld = (k) => (map[k] ? loadImg(map[k]) : null),
          P = {},
          A = {};
        await Promise.all(
          ["turret", "barrel", "base", "leftTread", "rightTread"].map(async (k) => {
            P[k] = await ld(k);
          }),
        );
        await Promise.all(
          (X.uses || []).map(async (u) => {
            const v = u.startsWith("ttcl-art:")
              ? u
              : u.startsWith("icon:")
                ? map["accIcon/" + u.slice(5)]
                : u === "trophy"
                  ? map.trophy
                  : u === "dimitrium"
                    ? map.dimitrium
                    : map["acc640/" + u] || map["accessories/" + u];
            A[u] = v ? await loadImg(v) : null;
          }),
        );
        if ((X.uses || []).some((u) => u.startsWith("ttcl-art:") && !A[u])) {
          return null;
        } // its picture didn't load: not drawn (or saved) empty, tried again next time
        let c;
        if (X.aura && !X.draw) {
          if (!P.base) {
            return null;
          }
          c = drawAura(X.aura, P);
        } else {
          c = document.createElement("canvas");
          c.width = 640;
          c.height = 384;
          const cg = c.getContext("2d", { willReadFrequently: true }),
            kit = itemKit(cg, P);
          X.draw(cg, kit, P, A);
          if (X.shelf) {
            const ic = X.shelf(kit, A);
            if (ic) {
              CUSTOM_ICONS[key] = ic;
            }
          }
        } // (its shading reads the picture back while drawing)
        CUSTOM_ART[key] = c;
        afterCustomArt(key);
        return c;
      })
      .catch((e) => {
        console.warn("[Color Lab] item", key, e);
        return null;
      })
      .finally(() => {
        delete customReq[key];
      });
    return customReq[key];
  }
  if (
    /^(ds-(fin|anchor|ring)|cn-(cupcake|lolly|cane)|ac-(crown|shades|joystick)|sf-(hat|binos|flag)|sm-(tophat|stack|gears)|kg-(plume|banner|shield)|ww-(hat|badge|cactus)|tp-(straw|palm|surf)|mc-(radar|jet|rockets)|cs-(visor|chips|dice))$/.test(
      key,
    )
  ) {
    // Deep Sea, Sweet Shop, Arcade, Safari, Steampunk and Kingdom items
    customReq[key] = getAssetMap()
      .then(async (map) => {
        const ld = (k) => (map[k] ? loadImg(map[k]) : null);
        const [turret, barrel] = await Promise.all([ld("turret"), ld("barrel")]);
        const c = drawThemeItem(key, { turret, barrel });
        CUSTOM_ART[key] = c;
        afterCustomArt(key);
        return c;
      })
      .catch(() => null)
      .finally(() => {
        delete customReq[key];
      });
    return customReq[key];
  }
  if (/^sk-(kitsune|oni|kabuto|kanzashi|lantern|kitsuneplate|oniplate)$/.test(key)) {
    // Sakura items and the masks
    customReq[key] = getAssetMap()
      .then(async (map) => {
        const hu = map["acc640/turret79"] || map["accessories/turret79"],
          P = { barrel: map.barrel ? await loadImg(map.barrel) : null, hood: hu ? await loadImg(hu) : null };
        const c = drawSakuraItem(key.startsWith("mask-") ? key.slice(5) : key.slice(3), P);
        CUSTOM_ART[key] = c;
        afterCustomArt(key);
        return c;
      })
      .catch(() => null)
      .finally(() => {
        delete customReq[key];
      });
    return customReq[key];
  }
  if (/^ew-/.test(key) || key === "hk-visor") {
    // eyewear, cut round the game's own barrel
    customReq[key] = getAssetMap()
      .then(async (map) => {
        const P = { barrel: map.barrel ? await loadImg(map.barrel) : null };
        const c = drawEyewear(key === "hk-visor" ? "hackvisor" : key.slice(3), P);
        CUSTOM_ART[key] = c;
        afterCustomArt(key);
        return c;
      })
      .catch(() => null)
      .finally(() => {
        delete customReq[key];
      });
    return customReq[key];
  }
  if (
    /^gx-aura-/.test(key) ||
    key === "hk-aura" ||
    key === "ho-aura" ||
    key === "sh-aura" ||
    key === "sk-aura" ||
    key === "rc-aura" ||
    key === "gf-aura" ||
    key === "ds-aura" ||
    key === "cn-aura" ||
    key === "ac-aura" ||
    key === "sf-aura" ||
    key === "sm-aura" ||
    key === "kg-aura" ||
    key === "ww-aura" ||
    key === "tp-aura" ||
    key === "mc-aura" ||
    key === "cs-aura"
  ) {
    // auras drawn round the game's own tank shape
    customReq[key] = getAssetMap()
      .then(async (map) => {
        const P = {};
        await Promise.all(
          ["turret", "barrel", "base", "leftTread", "rightTread"].map(async (k) => {
            P[k] = map[k] ? await loadImg(map[k]) : null;
          }),
        );
        if (!P.base) {
          return null;
        }
        const c = drawAura(
          key === "rc-aura"
            ? "speed"
            : key === "gf-aura"
              ? "splat"
              : key === "ds-aura"
                ? "bubbles"
                : key === "cn-aura"
                  ? "sprinkles"
                  : key === "ac-aura"
                    ? "pixels"
                    : key === "sf-aura"
                      ? "leaves"
                      : key === "sm-aura"
                        ? "steam"
                        : key === "kg-aura"
                          ? "glint"
                          : key === "ww-aura"
                            ? "dust"
                            : key === "tp-aura"
                              ? "hibiscus"
                              : key === "mc-aura"
                                ? "electric"
                                : key === "cs-aura"
                                  ? "jackpot"
                                  : key === "hk-aura"
                                    ? "code"
                                    : key === "ho-aura"
                                      ? "prism"
                                      : key === "sh-aura"
                                        ? "shadow"
                                        : key === "sk-aura"
                                          ? "sakura"
                                          : key.slice(8),
          P,
        );
        CUSTOM_ART[key] = c;
        afterCustomArt(key);
        return c;
      })
      .catch(() => null)
      .finally(() => {
        delete customReq[key];
      });
    return customReq[key];
  }
  if (/^(gx|sh|ho|op)-wings$/.test(key)) {
    // the angel wings, restyled
    const kind = { sh: "shadow", gx: "cosmic", ho: "holo", op: "opal" }[key.slice(0, 2)];
    customReq[key] = Promise.all([loadImg(PICTURE_ITEMS["hv-wings"]), loadImg(SHELF_PICS["hv-wings"])])
      .then(([w, full]) => {
        if (!w) {
          return null;
        }
        const f = document.createElement("canvas");
        f.width = 640;
        f.height = 384;
        f.getContext("2d").drawImage(w, 0, 0, 640, 384);
        const c = restyleWings(f, kind);
        if (full) {
          const fc = document.createElement("canvas");
          fc.width = full.width;
          fc.height = full.height;
          fc.getContext("2d").drawImage(full, 0, 0);
          const r = restyleWings(fc, kind);
          const ic = document.createElement("canvas");
          ic.width = ic.height = 120;
          const k = Math.min(112 / r.width, 112 / r.height);
          ic.getContext("2d").drawImage(
            r,
            (120 - r.width * k) / 2,
            (120 - r.height * k) / 2,
            r.width * k,
            r.height * k,
          );
          CUSTOM_ICONS[key] = ic;
        }
        CUSTOM_ART[key] = c;
        afterCustomArt(key);
        return c;
      })
      .catch(() => null)
      .finally(() => {
        delete customReq[key];
      });
    return customReq[key];
  }
  if (/^(gx|sh)-haz(mat|hose)$/.test(key)) {
    // the game's hazmat hood or its hose, restyled
    const hose = key.endsWith("hose"),
      item = hose ? "barrel79" : "turret79";
    customReq[key] = getAssetMap()
      .then(async (map) => {
        const u = map["acc640/" + item] || map["accessories/" + item],
          [img, ic] = await Promise.all([
            u ? loadImg(u) : null,
            map["accIcon/" + item] ? loadImg(map["accIcon/" + item]) : null,
          ]),
          kind = key.startsWith("sh-") ? "shadow" : "cosmic";
        if (!img) {
          return null;
        }
        CUSTOM_ICONS[key] = ic
          ? readShelfLike(ic, img, (pic, width, height) => restyleHazmat(pic, kind, width, height, hose))
          : null;
        const c = restyleHazmat(img, kind, 640, 384, hose);
        CUSTOM_ART[key] = c;
        afterCustomArt(key);
        return c;
      })
      .catch(() => null)
      .finally(() => {
        delete customReq[key];
      });
    return customReq[key];
  }
  if (key.startsWith("sh-") || key === "hv-cape") {
    // Shadow box art (and the Divine Cape, made the same way)
    customReq[key] = shadowArt()
      .then((a) => {
        const c = a && (a.frames[key] || a.patterns[key]);
        if (c) {
          CUSTOM_ART[key] = c;
          afterCustomArt(key);
        }
        return c || null;
      })
      .finally(() => {
        delete customReq[key];
      });
    return customReq[key];
  }
  if (HV_HALO_COLOURS[key]) {
    const c = drawHalo(HV_HALO_COLOURS[key]);
    CUSTOM_ART[key] = c;
    afterCustomArt(key);
    return Promise.resolve(c);
  }
  if (PICTURE_ITEMS[key]) {
    customReq[key] = Promise.all([loadImg(PICTURE_ITEMS[key]), SHELF_PICS[key] ? loadImg(SHELF_PICS[key]) : null])
      .then(([img, full]) => {
        if (!img) {
          return null;
        }
        if (full) {
          // shelf picture: the whole item, centred in the game's 120x120 icon
          const ic = document.createElement("canvas");
          ic.width = ic.height = 120;
          const k = Math.min(112 / full.width, 112 / full.height);
          ic.getContext("2d").drawImage(
            full,
            (120 - full.width * k) / 2,
            (120 - full.height * k) / 2,
            full.width * k,
            full.height * k,
          );
          CUSTOM_ICONS[key] = ic;
        }
        const c = document.createElement("canvas");
        c.width = 640;
        c.height = 384;
        c.getContext("2d").drawImage(img, 0, 0, 640, 384);
        CUSTOM_ART[key] = c;
        afterCustomArt(key);
        return c;
      })
      .catch(() => null)
      .finally(() => {
        delete customReq[key];
      });
    return customReq[key];
  }
  if (key === "gx-hopper") {
    // drawn around the game's own tank picture
    customReq[key] = getAssetMap()
      .then(async (map) => {
        const P = {};
        await Promise.all(
          ["turret", "barrel", "base", "leftTread", "rightTread"].map(async (k) => {
            P[k] = map[k] ? await loadImg(map[k]) : null;
          }),
        );
        if (!P.base || !P.turret) {
          return null;
        }
        const c = await drawHopper(P);
        if (!c) {
          return null;
        }
        // shelf picture: a dark tank wearing it
        const t = document.createElement("canvas");
        t.width = 640;
        t.height = 384;
        const tg = t.getContext("2d");
        for (const k of ["leftTread", "turret", "base", "rightTread", "barrel"]) {
          tg.drawImage(P[k], 0, 0, 640, 384);
        }
        tg.globalCompositeOperation = "source-atop";
        tg.fillStyle = "rgba(40,52,120,.88)";
        tg.fillRect(0, 0, 640, 384);
        tg.globalCompositeOperation = "source-over";
        tg.drawImage(c, 0, 0);
        const crop = cropCanvas(t),
          ic = document.createElement("canvas");
        ic.width = ic.height = 120;
        const k = Math.min(116 / crop.width, 116 / crop.height);
        ic.getContext("2d").drawImage(
          crop,
          (120 - crop.width * k) / 2,
          (120 - crop.height * k) / 2,
          crop.width * k,
          crop.height * k,
        );
        CUSTOM_ICONS[key] = ic;
        CUSTOM_ART[key] = c;
        afterCustomArt(key);
        return c;
      })
      .catch(() => null)
      .finally(() => {
        delete customReq[key];
      });
    return customReq[key];
  }
  if (GX_ACC[key] || GX_PAINT[key]) {
    customReq[key] = galaxyArt()
      .then((a) => {
        const c = a && (a.frames[key] || a.patterns[key === "gx-voidpaint" ? "gx-blackhole" : key]);
        if (c) {
          CUSTOM_ART[key] = c;
          afterCustomArt(key);
        }
        return c || null;
      })
      .finally(() => {
        delete customReq[key];
      });
    return customReq[key];
  }
  const box = customBoxByPrefix(key);
  if (!box) {
    return Promise.resolve(null);
  }
  customReq[key] = getAssetMap()
    .then(async (map) => {
      const item = key.slice(box.prefix.length);
      const u = map["acc640/" + item] || map["accessories/" + item];
      if (!u) {
        return null;
      }
      const [img, ic] = await Promise.all([
        loadImg(u),
        map["accIcon/" + item] ? loadImg(map["accIcon/" + item]) : null,
      ]);
      if (!img) {
        return null;
      }
      const paint = (pic, width, height) => {
        if (box.style) {
          return restyleAcc(pic, box.style, width, height);
        }
        if (item !== "turret18") {
          return recolour(pic, box.pix === "bw" ? readBetaBwPixel(item) : spectralPixel);
        }
        // the ghost was nearly invisible once recoloured: a glowing spectral blue instead, a little more solid
        const ghost = recolour(pic, (d, i) => {
          const l = (d[i] + d[i + 1] + d[i + 2]) / 765;
          d[i] = 60 + l * 150;
          d[i + 1] = 190 + l * 65;
          d[i + 2] = 230 + l * 25;
          d[i + 3] = Math.min(255, d[i + 3] * 1.8);
        });
        const gc = document.createElement("canvas");
        gc.width = ghost.width;
        gc.height = ghost.height;
        const gg = gc.getContext("2d");
        gg.shadowColor = "#7af0ff";
        gg.shadowBlur = (16 * width) / 640;
        gg.drawImage(ghost, 0, 0);
        gg.shadowBlur = 0;
        gg.drawImage(ghost, 0, 0);
        return gc;
      };
      CUSTOM_ICONS[key] = ic ? readShelfLike(ic, img, paint) : null;
      CUSTOM_ART[key] = paint(img, 640, 384);
      setTimeout(() => garageArtReady(key), 0);
      // tanks already drawn without it get redrawn now the art exists (none, usually: nothing drew it yet)
      if (swapAsked.has(key)) {
        swapAsked.delete(key);
        const ids = Object.keys(PLAYER_COLOR_MAP).filter((id) => {
          const e = PLAYER_COLOR_MAP[id];
          return e.acc && Object.values(e.acc).some((v) => String(v) === "ttcl:" + key);
        });
        if (ids.length) {
          refreshSoon(ids);
        }
      }
      return CUSTOM_ART[key];
    })
    .catch(() => null)
    .finally(() => {
      delete customReq[key];
    });
  return customReq[key];
}
export function garageArtReady(key) {
  // an item or paint finished drawing while the garage is open: the garage tank that wears it is redrawn,
  // and its welding-spark points (sampled when the garage loaded, from a picture that was still empty) are taken again
  try {
    const gm = garageGame && garageGame.deref(),
      st = gm && gm.state && gm.state.states;
    if (!st) {
      return;
    }
    const mark = "ttcl=" + key + "&";
    const M = st.Main;
    for (const ti of readGarageIcons()) {
      let wears = false;
      try {
        wears =
          JSON.stringify(ti.accessories || {}).includes(mark) ||
          Object.values(ti).some((v) =>
            typeof v === "string"
              ? v.includes(mark)
              : v && typeof v === "object" && !v.game && JSON.stringify(v).includes(mark),
          );
      } catch {}
      if (wears) {
        try {
          ti._updateIcon();
        } catch {}
      }
    }
    const T = (st.Load && st.Load.accessoryToWelderPoints) || (M && M.accessoryToWelderPoints);
    const f = artOf(key);
    if (!T || !f) {
      return;
    }
    for (const k in T) {
      if (!k.includes(mark) || (T[k] && T[k].length)) {
        continue;
      }
      const W = 320,
        H = Math.round((W * f.height) / f.width),
        c = document.createElement("canvas");
      c.width = W;
      c.height = H;
      const g = c.getContext("2d", { willReadFrequently: true });
      origDrawImage.call(g, f, 0, 0, W, H);
      const d = g.getImageData(0, 0, W, H).data,
        pts = T[k] || (T[k] = []);
      for (let x = 5; x < W; x += 10) {
        for (let y = 5; y < H; y += 10) {
          const sx = Math.min(W - 1, Math.max(0, Math.round(x + (Math.random() * 2 - 1) * 5))),
            sy = Math.min(H - 1, Math.max(0, Math.round(y + (Math.random() * 2 - 1) * 5)));
          if (d[(sy * W + sx) * 4 + 3] > 0) {
            pts.push({ x: sx / W - 0.5, y: sy / H - 0.5 });
          }
        }
      }
    } // (the game's own sampling: 10px cells, jittered)
  } catch {}
}
export function afterCustomArt(key) {
  if (GX_PAINT[key] && CUSTOM_ART[key] && !MAZE_TILE[key]) {
    MAZE_TILE[key] = CUSTOM_ART[key];
    CUSTOM_ANY_LAYOUT[key] = CUSTOM_ART[key] = paintLayout(CUSTOM_ART[key], key);
  }
  if (GX_PAINT[key] && typeof SIDE_ART[key] === "function" && CUSTOM_ART[key] && !CUSTOM_ART[key].__side) {
    try {
      const c = SIDE_ART[key](MAZE_TILE[key]);
      c.__side = true;
      CUSTOM_ANY_LAYOUT[key] = CUSTOM_ART[key] = c;
    } catch {}
  } // its own side view, drawn now (before anything shows it)
  else if (GX_PAINT[key] && SIDE_ART[key] && CUSTOM_ART[key] && !CUSTOM_ART[key].__side) {
    Promise.all([loadImg(SIDE_ART[key]), SIDE_PARTS[key] && loadImg(SIDE_PARTS[key])]).then(([im, parts]) => {
      if (!im) {
        return;
      } // its own side-view picture, used as the game uses its own
      if (parts) {
        applySideParts(key, parts);
      }
      const t = MAZE_TILE[key],
        c = document.createElement("canvas");
      c.width = (t && t.width) || 640;
      c.height = (t && t.height) || 384;
      c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
      c.__side = true;
      CUSTOM_ANY_LAYOUT[key] = CUSTOM_ART[key] = c;
      if (!drawnArt.has(key)) {
        return;
      } // only tanks already drawn with it are redrawn
      const ids = Object.keys(PLAYER_COLOR_MAP).filter((id) => {
        const e = PLAYER_COLOR_MAP[id];
        return e && [e.turret, e.base, e.treads].includes("p:" + key);
      });
      if (ids.length) {
        refreshSoon(ids);
      }
    });
  }
  if (GX_ACC[key] && !drawsOwnShelf(key) && !CUSTOM_ICONS[key] && !GARAGE_PICS["i:" + key]) {
    if (TANK_PARTS) {
      const w = wornIcon(key, CUSTOM_ART[key]);
      if (w) {
        CUSTOM_ICONS[key] = w;
      }
    } else {
      loadTankParts().then(() => {
        if (!CUSTOM_ICONS[key] && CUSTOM_ART[key]) {
          const w = wornIcon(key, CUSTOM_ART[key]);
          if (w) {
            CUSTOM_ICONS[key] = w;
            delete GARAGE_PICS["i:" + key];
          }
        }
      });
    }
  }
  garageArtReady(key);
  if (!swapAsked.has(key)) {
    return;
  } // nothing was drawn without it yet: no redraw needed
  swapAsked.delete(key);
  const ids = Object.keys(PLAYER_COLOR_MAP).filter((id) => {
    const e = PLAYER_COLOR_MAP[id];
    return (
      [e.turret, e.base, e.treads].includes("p:" + key) ||
      (e.acc && Object.values(e.acc).some((v) => String(v) === "ttcl:" + key))
    );
  });
  if (ids.length) {
    refreshSoon(ids);
  }
}
export function gxCanIcon(key) {
  // the paint's spray can label (saved like the garage pictures)
  if (!gxCans[key] && GARAGE_PICS["can:" + key]) {
    gxCans[key] = GARAGE_PICS["can:" + key];
  }
  if (!gxCans[key]) {
    const f = MAZE_TILE[key];
    if (!f) {
      return gxPaintIcon(key);
    }
    let can = paintLabel(f, 78, 183, true, key);
    if (PAINT_FX[key]) {
      const solid = can;
      can = document.createElement("canvas");
      can.width = solid.width;
      can.height = solid.height;
      drawPartFx(
        can.getContext("2d"),
        solid,
        Object.assign({}, PAINT_FX[key], { fill: PAINT_FX[key].fill * 2.5 }),
        solid.width,
        solid.height,
      );
    } // (a see-through paint's can is see-through too)
    gxCans[key] = GARAGE_PICS["can:" + key] = can.toDataURL();
    picCacheSave();
  }
  return gxCans[key];
}
export function gxPaintIcon(key) {
  // round swatch picture for the paint menu (null until the art is made; saved like the garage pictures)
  if (!gxIcons[key] && GARAGE_PICS["sw:" + key]) {
    gxIcons[key] = GARAGE_PICS["sw:" + key];
  }
  if (!gxIcons[key]) {
    const f = MAZE_TILE[key] || CUSTOM_ART[key];
    if (!f) {
      if (!swAsked.has(key)) {
        swAsked.add(key);
        getAssetMap()
          .then(picCacheLoad)
          .then(() => (GARAGE_PICS["sw:" + key] ? 1 : queuedPic(() => getCustomArt(key))))
          .then((x) => {
            swAsked.delete(key);
            if (x) {
              try {
                renderPalette();
              } catch {}
            }
          })
          .catch(() => swAsked.delete(key));
      }
      return null;
    }
    const c = paintLabel(f, 60, 60, false);
    gxIcons[key] = GARAGE_PICS["sw:" + key] = c.toDataURL();
    picCacheSave();
  }
  return gxIcons[key];
}
export let galaxyArtReq = null;
let GALAXY_BOX = null;
// The Galaxy 'box' is an actual black hole, drawn on its own (the box's paints and items aren't needed for it)
export function readGalaxyBox() {
  if (!GALAXY_BOX) {
    GALAXY_BOX = drawBlackHoleBox().toDataURL();
  }
  return GALAXY_BOX;
}
export function galaxyArt() {
  if (!galaxyArtReq) {
    galaxyArtReq = getAssetMap()
      .then(async (map) => {
        const load = (name) => {
          const m = /^tankIcon\/accessories\/([a-z]+\d+)\.png@640$/.exec(name);
          const u = m && (map["acc640/" + m[1]] || map["accessories/" + m[1]]);
          return u ? loadImg(u) : Promise.resolve(null);
        };
        return buildGalaxyArt(load);
      })
      .catch(() => {
        galaxyArtReq = null;
        return null;
      });
  }
  return galaxyArtReq;
}
// Black Hacker box: the game's Hacker box turned black, its digits matrix green
let hackerBoxReq = null;
function hackerBoxPic() {
  if (hackerBoxReq) {
    return hackerBoxReq;
  }
  hackerBoxReq = getAssetMap()
    .then((map) => (map["box5"] ? loadImg(map["box5"]) : null))
    .then((img) => {
      if (!img) {
        return null;
      }
      // purple faces -> black, the box's own 0/1 digits -> glowing matrix green
      const ss = (lo, hi, x) => {
        x = Math.max(0, Math.min(1, (x - lo) / (hi - lo)));
        return x * x * (3 - 2 * x);
      };
      const c = recolour(img, (d, i) => {
        const l = (0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]) / 255,
          dark = Math.min(1, l / 0.25),
          glow = ss(0.27, 0.48, l);
        d[i] = 4 + 10 * dark + 120 * Math.pow(glow, 3);
        d[i + 1] = 6 + 22 * dark + 227 * glow;
        d[i + 2] = 4 + 10 * dark + 90 * Math.pow(glow, 2.5);
      });
      return c.toDataURL();
    })
    .catch(() => null);
  return hackerBoxReq;
}

export function customAccValue(key) {
  const box = customBoxByPrefix(key);
  // the picture the game loads before ours is drawn over it: one of the same slot (or a pattern paint)
  const acc = GX_ACC[key] || readFxAcc(key) || readBackerTwo(key);
  if (!acc && !GX_PAINT[key] && !box) {
    return null;
  }
  const carrier = acc
    ? "accessories/" + acc.slot + "1"
    : GX_PAINT[key]
      ? "colours/colour13"
      : "accessories/" + key.slice(box.prefix.length);
  const u = ASSET_MAP && ASSET_MAP[carrier];
  if (!u) {
    getAssetMap();
    return null;
  }
  if (!CUSTOM_ART[key] && !lazyArt) {
    getCustomArt(key);
  } // (filling the garage from saved pictures: drawn only when actually used)
  return "/../../../../.." + u + "?ttcl=" + key + "&"; // the original item's picture, swapped when drawn
}

export function startCustomBoxArt() {
  // --- custom boxes ---
  CUSTOM_BOXES = [
    {
      id: "spectral",
      name: "Spectral",
      from: 3,
      prefix: "sp-",
      paints: ["0x39ff14", "0x00ffc8", "0x00b3ff", "0xff00e6", "0xb026ff", "0x5a00b5", "0x1a0033", "0xe6d6ff"],
    },
    // the Beta box in black and white
    {
      id: "betabw",
      name: "Beta B&W",
      from: 7,
      prefix: "bw-",
      pix: "bw",
      paints: ["0xe5e5e5", "0x7f7f7f", "0x4c4c4c", "0x000000", "0xffffff"],
    },
    // the Beta box in the other boxes' looks (in the Beta folder with Beta B&W)
    ...[
      ["sh", "Shadow", ["0x0b0614", "0x2a0f4a", "0x6a2cff", "0x3fa9ff"]],
      ["gx", "Cosmic", ["0x1a0b3d", "0x4b2a9a", "0x8a5cff", "0xff6ad5"]],
      ["hv", "Heavenly", ["0xf4f6ff", "0xe8d9a8", "0xa9d8ff"]],
      ["hk", "Hacker", ["0x001a06", "0x0a3d12", "0x00ff41"]],
      ["ho", "Holo", ["0xff8ce6", "0x8cf0ff", "0xfff08c"]],
      ["op", "Opal Holo", ["0xdff3ff", "0xf6dcff", "0xc9f6e8"]],
      ["cu", "Cursed", ["0x1a0b2e", "0x6a2cff", "0xb3121e"]],
    ].map(([style, name, paints]) => ({
      id: "beta" + style,
      name: name + " Beta",
      from: 7,
      prefix: "bt-" + style + "-",
      style,
      paints,
    })),
    // the Laika trophy bones live here; the box appears once you've earned one
    {
      id: "galaxy",
      name: "Galaxy",
      picFrom: 2,
      get paints() {
        return boxOpen("galaxy")
          ? Object.keys(GX_PAINT)
              .filter((k) => k.startsWith("gx-"))
              .map((k) => "p:" + k)
              .concat(achPaintsOf("galaxy"))
          : achPaintsOf("galaxy");
      },
      trophies: "galaxy",
    },
    // weapon mastery and Dimitri rewards; appears once you've earned one
    {
      id: "arsenal",
      name: "Arsenal",
      picFrom: 1,
      picFn: () => themedBoxPic("arsenal"),
      get paints() {
        return achPaintsOf("arsenal");
      },
      trophies: "arsenal",
    },
    // paint-only boxes (preview)
    {
      id: "elements",
      name: "Elements",
      picFrom: 3,
      pix: "fire",
      picFn: () => themedBoxPic("elements"),
      items: "elements",
      paints: [
        "p:pt-lava",
        "p:pt-ocean",
        "p:pt-ice",
        "p:pt-toxic",
        "p:pt-thunder",
        "0xff4500",
        "0x00a2ff",
        "0x9be7ff",
        "0x7cff00",
        "0x3a2fa0",
      ],
    },
    {
      id: "materials",
      name: "Materials",
      picFrom: 9,
      pix: "chrome",
      picFn: () => themedBoxPic("materials"),
      items: "materials",
      paints: [
        "p:pt-carbon",
        "p:pt-marble",
        "p:pt-wood",
        "p:pt-goldfoil",
        "p:pt-chrome",
        "0x1b1d22",
        "0xf3efe8",
        "0x8a5628",
        "0xd4a017",
        "0xc0c6d0",
      ],
    },
    {
      id: "glass",
      name: "Glass",
      picFrom: 9,
      pix: "chrome",
      picFn: () => themedBoxPic("glass"),
      paints: [
        "p:pt-clear",
        "p:pt-glass",
        "p:pt-glass-blue",
        "p:pt-glass-green",
        "p:pt-glass-pink",
        "p:pt-glass-smoke",
      ],
    },
    // Heaven: the author's Celestial Heart box (its own picture) and its items
    {
      id: "heaven",
      name: "Heaven",
      pic: HEAVEN_BOX_PIC,
      items: "heaven",
      paints: [
        "p:hv-pearl",
        "p:hv-clouds",
        "p:hv-starlight",
        "p:hv-aurora",
        "p:hv-spikes",
        "0xf4f6ff",
        "0xe8d9a8",
        "0xa9d8ff",
        "0xffe58a",
        "0xc7b6ff",
      ],
    },
    // Shadow: an original shadow-army theme (black-violet smoke, glowing violet and blue)
    {
      id: "shadow",
      name: "Shadow",
      picFn: () => shadowArt().then((a) => (a && a.box ? a.box.toDataURL() : null)),
      items: "shadow",
      paints: [
        "p:sh-mist",
        "p:sh-monarch",
        "p:sh-abyss",
        "p:sh-flame",
        "0x0b0614",
        "0x2a0f4a",
        "0x6a2cff",
        "0x3fa9ff",
        "0xb388ff",
      ],
    },
    // Hacker: a black version of the game's Hacker box, with matrix-green code
    {
      id: "hacker",
      name: "Code Rain",
      picFn: hackerBoxPic,
      items: "hacker",
      paints: [
        "p:pt-coderain",
        "p:pt-binary",
        "p:pt-terminal",
        "p:pt-circuit",
        "p:pt-glitch",
        "p:pt-missingtex",
        "0x000000",
        "0x00ff41",
        "0x008f11",
        "0x003b00",
        "0x0d0208",
      ],
    },
    // Sakura: a Japanese theme (blossoms, masks, helmet, lantern)
    {
      id: "sakura",
      name: "Sakura",
      picFn: sakuraBoxPic,
      items: "sakura",
      paints: [
        "p:pt-sakura",
        "p:pt-nightsakura",
        "p:pt-seigaiha",
        "p:pt-lacquer",
        "p:pt-goldleaf",
        "0xffb7c5",
        "0xe8618c",
        "0x2b2a5c",
        "0xc0272d",
        "0xf4ecd8",
      ],
    },
    // Eyewear: goggles and glasses for the turret
    {
      id: "eyewear",
      name: "Eyewear",
      picFrom: 1,
      pix: "chrome",
      picFn: () => themedBoxPic("eyewear"),
      items: "eyewear",
      paints: [],
    },
    // Racing and Graffiti: paints for now (their items come from hand-made pictures later)
    {
      id: "racing",
      name: "Racing",
      picFn: () => themedBoxPic("racing"),
      items: "racing",
      paints: [
        "p:pt-chequered",
        "p:pt-stripes",
        "p:pt-livery",
        "p:pt-tyre",
        "p:pt-podium",
        "p:pt-sponsor-red",
        "p:pt-sponsor-blue",
        "p:pt-sponsor-black",
        "p:pt-sponsor-yellow",
        "0xd7141f",
        "0xffd400",
        "0x0b47c8",
        "0x111214",
        "0xf4f4f2",
      ],
    },
    {
      id: "graffiti",
      name: "Graffiti",
      picFn: () => themedBoxPic("graffiti"),
      items: "graffiti",
      paints: [
        "p:pt-brick",
        "p:pt-drips",
        "p:pt-splatter",
        "p:pt-tags",
        "p:pt-spraycamo",
        "0xff2d95",
        "0x22e0ff",
        "0xc6ff1a",
        "0xffd400",
        "0x9b4dff",
      ],
    },
    // Deep Sea, Sweet Shop, Arcade: paint boxes with a few items each
    {
      id: "deepsea",
      name: "Deep Sea",
      picFn: () => themedBoxPic("deepsea"),
      items: "deepsea",
      paints: [
        "p:pt-reef",
        "p:pt-scales",
        "p:pt-kelp",
        "p:pt-jelly",
        "p:pt-sand",
        "0x006d77",
        "0x83c5be",
        "0xff7f6a",
        "0x0b1d3a",
        "0xf1d08a",
      ],
    },
    {
      id: "sweets",
      name: "Sweet Shop",
      picFn: () => themedBoxPic("sweets"),
      items: "sweets",
      paints: [
        "p:pt-sprinkles",
        "p:pt-frosting",
        "p:pt-peppermint",
        "p:pt-gummy",
        "p:pt-waffle",
        "0xff8fc7",
        "0x8ee8d8",
        "0xfff1a8",
        "0x6b3a1f",
        "0xd61f3c",
      ],
    },
    {
      id: "arcade",
      name: "Arcade",
      picFn: () => themedBoxPic("arcade"),
      items: "arcade",
      paints: [
        "p:pt-pixelcamo",
        "p:pt-synthwave",
        "p:pt-scanline",
        "p:pt-neonmaze",
        "p:pt-pixelpals",
        "0xff2bd6",
        "0x00e5ff",
        "0xfff200",
        "0x2dff6e",
        "0x14102a",
      ],
    },
    {
      id: "safari",
      name: "Safari",
      picFn: () => themedBoxPic("safari"),
      items: "safari",
      paints: [
        "p:pt-leopard",
        "p:pt-zebra",
        "p:pt-tiger",
        "p:pt-giraffe",
        "p:pt-jungle",
        "0xc3b091",
        "0x556b2f",
        "0xd2a15a",
        "0x1f6b3a",
        "0xf28c28",
      ],
    },
    {
      id: "steampunk",
      name: "Steampunk",
      picFn: () => themedBoxPic("steampunk"),
      items: "steampunk",
      paints: [
        "p:pt-gears",
        "p:pt-brass",
        "p:pt-copper",
        "p:pt-blueprint",
        "p:pt-rust",
        "0xb5893a",
        "0x8c4a2f",
        "0x3b2a1e",
        "0x5f6b6b",
        "0xe8d8b0",
      ],
    },
    {
      id: "kingdom",
      name: "Kingdom",
      picFn: () => themedBoxPic("kingdom"),
      items: "kingdom",
      paints: [
        "p:pt-velvet",
        "p:pt-chainmail",
        "p:pt-castle",
        "p:pt-heraldry",
        "p:pt-tapestry",
        "0x5b1f7a",
        "0xd4af37",
        "0x8b0000",
        "0x1c3f94",
        "0xa9a9a9",
      ],
    },
    {
      id: "wildwest",
      name: "Wild West",
      picFn: () => themedBoxPic("wildwest"),
      items: "wildwest",
      paints: [
        "p:pt-wanted",
        "p:pt-saloon",
        "p:pt-denim",
        "p:pt-cowhide",
        "p:pt-canyon",
        "0xc2733a",
        "0x8b5a2b",
        "0xe3c58f",
        "0x3b5b8c",
        "0x5a2e1a",
      ],
    },
    {
      id: "tropical",
      name: "Tropical",
      picFn: () => themedBoxPic("tropical"),
      items: "tropical",
      paints: [
        "p:pt-hibiscus",
        "p:pt-pineapple",
        "p:pt-tiki",
        "p:pt-waves",
        "p:pt-tropsunset",
        "0x00b4d8",
        "0xff6f61",
        "0xffd23f",
        "0x2a9d8f",
        "0xf4e1c1",
      ],
    },
    {
      id: "mech",
      name: "Mech",
      picFn: () => themedBoxPic("mech"),
      items: "mech",
      paints: [
        "p:pt-hazard",
        "p:pt-hexarmour",
        "p:pt-plating",
        "p:pt-oilslick",
        "p:pt-plasma",
        "0x6c757d",
        "0xffc300",
        "0x00b4ff",
        "0x212529",
        "0xff4500",
      ],
    },
    {
      id: "casino",
      name: "Casino",
      picFn: () => themedBoxPic("casino"),
      items: "casino",
      paints: [
        "p:pt-felt",
        "p:pt-suits",
        "p:pt-roulette",
        "p:pt-chips",
        "p:pt-jackpot",
        "0x0b6623",
        "0xc8102e",
        "0x111111",
        "0xd4af37",
        "0xf5f0e1",
      ],
    },
    {
      id: "ninja",
      name: "Shinobi",
      picFn: () => themedBoxPic("ninja"),
      items: "ninja",
      paints: [
        "p:pt-indigo",
        "p:pt-tidescale",
        "p:pt-sumie",
        "p:pt-asanoha",
        "p:pt-shinobi",
        "0x1e2a5a",
        "0xb3242c",
        "0x16171d",
        "0xf4efe2",
        "0xd4af37",
      ],
    },
    {
      id: "agent",
      name: "Agent",
      picFn: () => themedBoxPic("agent"),
      items: "agent",
      paints: [
        "p:pt-blacksuit",
        "p:pt-pinstripe",
        "p:pt-navysuit",
        "p:pt-whitetux",
        "p:pt-tuxedo",
        "p:pt-linen",
        "p:pt-sharkskin",
        "p:pt-tactical",
        "p:pt-greatcoat",
        "p:pt-tweed",
        "p:pt-smokingjacket",
        "p:pt-resortshirt",
        "p:pt-ghillie",
        "p:pt-fieldsuit",
        "0x111111",
        "0xb3121e",
        "0x1c2f66",
        "0xf2efe8",
        "0x8a8f98",
      ],
    },
    // Cursed Seal: an original dark-sorcery theme (talismans, prayer beads, a sealed blade, a watching eye, violet flame)
    {
      id: "cursed",
      name: "Cursed Seal",
      picFn: () => themedBoxPic("cursed"),
      items: "cursed",
      paints: [
        "p:pt-maliceswirl",
        "p:pt-sealscript",
        "p:pt-endlessvoid",
        "p:pt-academy",
        "p:pt-crimsonfault",
        "0x1a0b2e",
        "0x6a2cff",
        "0xb3121e",
        "0xf2e6c8",
        "0x0c101c",
      ],
    },
    // Pre-release: items before they're out, for beta copies (sent online) and the DEV copy
    {
      id: "testing",
      name: "Pre-release",
      picFn: () => themedBoxPic("testing"),
      items: "testing",
      paints: ONLINE_PAINTS,
    },
    // Community: items players made themselves, approved by the Color Lab team (they come from the server)
    {
      id: "community",
      name: "Community",
      picFn: () => themedBoxPic("community"),
      items: "community",
      paints: [],
    },
    // Streetwear: headphones, beanies, sneakers, chains, a boombox and a hoodie hood
    {
      id: "backer",
      name: "Backer",
      picFn: () => themedBoxPic("backer"),
      items: "backer",
      paints: Object.keys(BACKER_CAMO).map((key) => "p:" + key),
    },
    {
      id: "streetwear",
      name: "Streetwear",
      picFn: () => themedBoxPic("streetwear"),
      items: "streetwear",
      paints: [
        "p:pt-stickerbomb",
        "p:pt-tiedye",
        "p:pt-puffer",
        "p:pt-patchdenim",
        "p:pt-reflective",
        "0xff2d95",
        "0xc6ff1a",
        "0x111111",
        "0xf4f4f2",
        "0x3a6ea5",
      ],
    },
    // achievement rewards (Achievements tab in the panel lists them all, unearned ones locked, with how to get them); the box appears once one is earned
    {
      id: "hall",
      name: "Achievements",
      picFn: () => themedBoxPic("hall"),
      get paints() {
        return achPaintsOf("hall");
      },
      trophies: "hall",
    },
    {
      id: "holo",
      name: "Holo",
      picFrom: 10,
      pix: "holo",
      picFn: () => themedBoxPic("holo"),
      items: "holo",
      paints: [
        "p:pt-holo",
        "p:pt-opal",
        "p:pt-rainbow",
        "p:pt-sunset",
        "p:pt-candy",
        "0xff9ad5",
        "0xa0e7ff",
        "0xc7a6ff",
        "0xfff59a",
        "0xff6b6b",
      ],
    },
    // the TTOC year signs in a theme each
    ...TTOC_THEMES.map((t) => ({
      id: t.id,
      name: "TTOC " + t.name,
      picFn: () => themedBoxPic(t.id),
      items: t.id,
      paints: [],
    })),
  ];
  readPreBoxes();
}
// The smaller boxes inside the Pre-release folder (PRE_BOXES), each the Pre-release box with its name on a label.
// Numbered from 9081 in the order they're listed; a number that changes hands has its picture drawn again
const preLabels = {};
export function readPreBoxes() {
  if (!CUSTOM_BOXES) {
    return;
  } // (before the boxes are made: they read it then)
  CUSTOM_BOXES = CUSTOM_BOXES.filter((b) => !b.inside);
  const folder = BOX_GROUPS.find((x) => x.id === "testing");
  folder.boxes = ["testing"];
  let number = 9081;
  for (const id of Object.keys(PRE_BOXES)) {
    const name = PRE_BOXES[id].name;
    CUSTOM_BOXES.push({
      id,
      name,
      inside: "testing",
      picFn: () => readPreBoxPic(name),
      items: id,
      paints: PRE_BOXES[id].paints,
    });
    CUSTOM_BOX_IDS[id] = number;
    BOX_ART_REV[id] = "pre-" + name;
    if (preLabels[number] !== id + name) {
      preLabels[number] = id + name;
      delete GARAGE_PICS["box" + number];
    }
    folder.boxes.push(id);
    number++;
  }
}
async function readPreBoxPic(name) {
  const pic = await themedBoxPic("testing"),
    img = typeof pic === "string" ? await loadImg(pic) : pic;
  if (!img) {
    return null;
  }
  const c = document.createElement("canvas");
  c.width = 560;
  c.height = 280;
  const g = c.getContext("2d");
  for (let fr = 0; fr < 2; fr++) {
    g.drawImage(img, fr * 280, 0, 280, 280, fr * 280 + 6, 4, 268, 224);
    readBoxLabel(g, fr * 280, name);
  } // (closed | open, a little shorter to leave room for the label, like the folders)
  return c.toDataURL();
}
