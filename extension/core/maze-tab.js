import { GX_PAINT, isPat, patId } from "../content/colours.js";
import { LAIKA_SKINS } from "../content/laika.js";
import { MAP_THEMES, bulletArt, gameSeasonNow, mapThemeList } from "../content/maps.js";
import { OBJ_CRATES } from "../content/maps-more.js";
import { PAGE_SPECIAL, pageDailyKey, pageThemeName, pageThemeOk } from "../content/page-themes.js";
import { flatHex, toCss } from "../content/registries.js";
import { getCustomArt } from "./custom-box-art.js";
import { loggedInIds } from "./game-socket.js";
import { colourName, renderGarageMaze } from "./garage-search.js";
import { laikaDog, laikaSkinChanged, redoLaikaSkin } from "./laika-look.js";
import { getOverride, shareMyLooks } from "./look-sharing.js";
import { bulletMode, getPickupPics, mapApplyNow, mapsFavsFirst, toggleMapFav } from "./map-themes.js";
import { patternSourceFor, perfOn } from "./maze.js";
import { onlineUsable } from "./online-boxes.js";
import { mapT, pageKeyNow, pagePal } from "./page.js";
import { $, toast } from "./panel.js";
import { SETTINGS, saveSettings } from "./storage.js";

// ---------- settings page: what shows in the panel and the garage ----------
export const isShown = (k) => !(SETTINGS.hide && SETTINGS.hide[k]);
export const SET_ITEMS = {
  setPanel: [
    ["rnd", "🎲 Random and its ▾ options", "Random looks and where they come from"],
    ["party", "🎉 Party mode switch", "The pink button next to 🎲 Random. If party mode is on it keeps going"],
    ["hex", "Hex code box", "Typing colours like #ff0000"],
    ["swatches", "Swatches", "Box-by-box paints, items and ★ favourites"],
  ],
  setGarage: [
    ["gsearch", "🔍 Find in garage", "The search list, bottom-left"],
    ["gdice", "🎲 Random look", ""],
    ["gpower", "⏻ On / off", ""],
    ...(DEV_BUILD ? [["greq", "🧩 Request an item", ""]] : []), // (item requests: not open to players yet)
    ["gfx", "✨ Item effects", ""],
    ["goff", "✕ Take off", ""],
    ["gmz", "Pattern in-maze buttons", ""],
  ],
  setPage: [
    ["online", "🟢 Color Lab online box", "On the left of the lobby"],
    [
      "lab",
      "💬 Message Color Lab box",
      "On the right of the lobby. Your messages are still in ⚙ Settings > 📨 Messages",
    ],
    [
      "queue",
      "👥 Queue box",
      "In online games: who's queuing and spectating, on the right under Message Color Lab (⚙ on the box)",
    ],
    [
      "qplain",
      "Queue box: names only",
      "Switch off to show each player's tank too (a little more work while you play)",
    ],
    [
      "qtags",
      "🏷 Queue tags in chat",
      "[1st] (place in the queue) and [Spec] (spectating) after names in the game's chat",
    ],
    ["gear", "Color Lab in the game's settings box", "Under Server and Quality: on / off, online / offline and maps"],
  ],
};
// ---------- Maze tab: patterns in the maze, the map and bullets, all in one place ----------
// your dimitrium and coin at the size they are in a round, grabbed once like the game does it each time you pick a
// colour, then still (nothing keeps moving behind a round, and in performance mode nothing moves at all)
function populatePickupPreview(section) {
  const box = document.createElement("div"),
    canvases = [],
    moves = [];
  box.style.cssText =
    "position:relative;height:120px;margin:6px 0;border-radius:8px;overflow:hidden;background:#1a1d26 0 0/120px";
  try {
    const floor = document.createElement("canvas");
    floor.width = floor.height = 120;
    mapT(MAP_THEMES[SETTINGS.mapFixed] ? SETTINGS.mapFixed : "deepsea").floor(floor.getContext("2d"), 0, 120, 120);
    box.style.backgroundImage = `url("${floor.toDataURL()}")`;
  } catch {} // (Standard's floor is the game's own, so it keeps the plain background)
  for (const [names, left, fly] of [
    [["diamondGlow", "diamondRays", "diamondRays", "diamond", "sparkle"], 30, 40],
    [["gold", "sparkle"], 70, -40],
  ]) {
    const item = document.createElement("div");
    item.style.cssText = `position:absolute;left:${left}%;top:46px`;
    names.forEach((name, i) => {
      const canvas = document.createElement("canvas");
      canvas.style.cssText = "position:absolute;transform:translate(-50%,-50%)";
      if (name === "diamondRays") {
        canvas.style.opacity = 0.7;
        moves.push(
          canvas.animate(
            {
              transform: [
                "translate(-50%,-50%) rotate(0deg)",
                `translate(-50%,-50%) rotate(${i === 1 ? 160 : -110}deg)`,
              ],
            },
            { duration: 4000 },
          ),
        );
      } else if (name === "sparkle") {
        canvas.style.cssText += ";left:7px;top:-9px";
        moves.push(
          canvas.animate(
            {
              transform: [
                "translate(-50%,-50%) scale(0)",
                "translate(-50%,-50%) scale(1) rotate(90deg)",
                "translate(-50%,-50%) scale(0) rotate(180deg)",
              ],
            },
            { duration: 1200, iterations: 3 },
          ),
        );
      }
      item.appendChild(canvas);
      canvases.push([name, canvas]);
    });
    moves.push(
      item.animate(
        [
          { transform: "scale(1)", opacity: 1 },
          { transform: "scale(1)", opacity: 1, offset: 0.45, easing: "ease" },
          { transform: "scale(2)", opacity: 1, offset: 0.6 },
          { transform: "scale(2)", opacity: 1, offset: 0.67, easing: "ease-in" },
          { transform: `translate(${fly}px,64px) scale(0.5)`, opacity: 1, offset: 0.87 },
          { transform: `translate(${fly}px,64px) scale(0)`, opacity: 0, offset: 0.88 },
          { transform: "scale(0)", opacity: 0, offset: 0.93 },
          { transform: "scale(1)", opacity: 1 },
        ],
        { duration: 4000 },
      ),
    );
    box.appendChild(item);
  }
  section.appendChild(box);
  for (const move of moves) {
    move.cancel();
  }
  const applyPreview = async (grabbed) => {
    const names = grabbed ? ["diamondGlow", "diamondRays", "diamond", "sparkle", "gold"] : ["diamond", "gold"],
      pics = await getPickupPics(names).catch(() => null); // (only the two main pictures while a colour is dragged, for slow computers)
    if (!pics) {
      return;
    }
    for (const [name, canvas] of canvases) {
      if (!pics[name]) {
        continue;
      }
      canvas.width = pics[name].width;
      canvas.height = pics[name].height;
      canvas.style.width = canvas.width / 2 + "px";
      canvas.getContext("2d").drawImage(pics[name], 0, 0);
    }
    if (grabbed && !perfOn()) {
      for (const move of moves) {
        move.currentTime = 0;
        move.play();
      }
    }
  };
  applyPreview(true);
  return applyPreview;
}
export const BULLET_COLS = [
  "0xffffff",
  "0xfff200",
  "0xff8a00",
  "0xe02020",
  "0xff3fa0",
  "0x9b4dff",
  "0x1e5aff",
  "0x00e5ff",
  "0x2dff6e",
  "0x111214",
];
let bulletMask = null;
export function bulletWarn(v) {
  // a line under the bullet choices: how visible the colour is, and what Color Lab does about it
  let hex = null;
  try {
    if (v === "turret") {
      const o = getOverride(loggedInIds()[0] || "");
      hex = o && o.turret ? flatHex(o.turret) : null;
    } else if (v) {
      hex = flatHex(v);
    }
  } catch {}
  if (!hex) {
    return v === "turret"
      ? "Your bullets follow your turret paint. If it blends into a map's floor, Color Lab adds an edge so others can still see them."
      : "";
  }
  const n = parseInt(String(hex).slice(2), 16),
    lum = (0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255)) / 255;
  if (lum < 0.2) {
    return "⚠ Very dark bullets are hard to see on dark maps. Color Lab adds a light edge there so others can still see them.";
  }
  if (lum > 0.82) {
    return "⚠ Very light bullets blend into light maps. Color Lab adds a dark edge there so others can still see them.";
  }
  return "On a map whose floor is close to this colour, Color Lab adds an edge so your bullets can still be seen.";
}
const bulletIcons = {};
const pageSwatches = {},
  mapTiles = {};
export function bulletIcon(v, size = 22) {
  // a small bullet picture for a choice: a colour, a paint, the game's black or a pair of colours
  if (!bulletMask) {
    bulletMask = document.createElement("canvas");
    bulletMask.width = bulletMask.height = 20;
    const g = bulletMask.getContext("2d");
    g.fillStyle = "#000";
    g.beginPath();
    g.arc(10, 10, 9.5, 0, 7);
    g.fill();
  }
  const id = isPat(v) ? "" : String(v); // (a paint's picture can still be loading, so paints are drawn each time)
  let c = id ? bulletIcons[id] : null;
  if (!c) {
    c = document.createElement("canvas");
    c.width = c.height = 20;
    const g = c.getContext("2d");
    if (v === "normal") {
      g.drawImage(bulletMask, 0, 0);
      g.fillStyle = "rgba(255,255,255,.35)";
      g.beginPath();
      g.arc(8, 7.5, 1.8, 0, 7);
      g.fill();
    } else if (Array.isArray(v)) {
      bulletArt(g, bulletMask, 20, 20, v[0], v[1]);
    } else if (v === "turret") {
      const f = document.createElement("canvas");
      f.width = f.height = 20;
      const fg = f.getContext("2d");
      ["#e02020", "#2dff6e", "#1e5aff", "#fff200"].forEach((col, i) => {
        fg.fillStyle = col;
        fg.beginPath();
        fg.moveTo(10, 10);
        fg.arc(10, 10, 12, (i * Math.PI) / 2, ((i + 1) * Math.PI) / 2);
        fg.fill();
      });
      bulletArt(g, bulletMask, 20, 20, f, "#111318");
    } else {
      let fill = toCss(v) || "#888";
      if (isPat(v)) {
        const t = patternSourceFor(v);
        if (t && GX_PAINT[patId(v)]) {
          const f = document.createElement("canvas");
          f.width = f.height = 20;
          f.getContext("2d").drawImage(
            t,
            (t.width || 400) * 0.35,
            (t.height || 240) * 0.3,
            (t.width || 400) * 0.3,
            (t.height || 240) * 0.4,
            0,
            0,
            20,
            20,
          );
          fill = f;
        }
      }
      const n = parseInt((flatHex(v) || "0x888888").slice(2), 16),
        lum = (0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255)) / 255;
      bulletArt(g, bulletMask, 20, 20, fill, lum > 0.55 ? "#111318" : "#f4f4f2");
    }
    if (id) {
      bulletIcons[id] = c;
    }
  }
  const icon = document.createElement("canvas");
  icon.width = icon.height = 20;
  icon.getContext("2d").drawImage(c, 0, 0);
  icon.style.width = icon.style.height = size + "px";
  return icon;
}
const mapThumbs = {};
export function mapThumb(key) {
  // a little square of the map: floor, a wall and a crate
  const copy = (src) => {
    const o = document.createElement("canvas");
    o.width = o.height = 44;
    o.getContext("2d").drawImage(src, 0, 0);
    return o;
  }; // (a canvas copied with cloneNode comes out blank)
  const T = key === "game" ? null : mapT(key),
    tk = key + "|" + (T ? T.shade : "") + "|" + (SETTINGS.crateStyle || "box");
  if (mapThumbs[tk]) {
    return copy(mapThumbs[tk]);
  }
  const c = document.createElement("canvas");
  c.width = c.height = 44;
  const g = c.getContext("2d");
  if (key === "game" || !T || T.keepStandard) {
    g.fillStyle = key === "game" ? "#d9d2c5" : "#e6e6e6";
    g.fillRect(0, 0, 44, 44);
    g.fillStyle = "#555";
    g.fillRect(0, 20, 44, 4);
    g.fillRect(20, 0, 4, 22);
    if (key === "game") {
      g.font = "18px sans-serif";
      g.textAlign = "center";
      g.fillText("🎃", 11, 40);
    }
  } else {
    const f = document.createElement("canvas");
    f.width = f.height = 100;
    T.floor(f.getContext("2d"), 0, 100, 100); // (half a tile is plenty for 44px, and a quarter of the work)
    g.drawImage(f, 0, 0, 44, 44);
    const w = document.createElement("canvas");
    w.width = 216;
    w.height = 16;
    T.wall(w.getContext("2d"), 216, 16);
    g.drawImage(w, 0, 0, 216, 16, -2, 20, 48, 4);
    g.save();
    g.translate(24, -2);
    g.rotate(Math.PI / 2);
    g.drawImage(w, 0, 0, 216, 16, 0, 0, 24, 4);
    g.restore();
    const k = document.createElement("canvas");
    k.width = k.height = 64;
    if (SETTINGS.crateStyle !== "box" && OBJ_CRATES[key]) {
      OBJ_CRATES[key](k.getContext("2d"), null, 0, T.shade === "dark");
    } else {
      T.crate(k.getContext("2d"), null, 0);
    }
    g.drawImage(k, 26, 26, 16, 16);
    if (T.bullet) {
      const b = bulletIcon(T.bullet, 7);
      g.drawImage(b, 7, 30, 7, 7);
    }
  }
  mapThumbs[tk] = c;
  return copy(c);
}
// the Maze tab's pages: its list shows these, and each opens on its own with a Back button
const MAZE_PAGES = [
  ["tanks", "🛡", "Tanks", "Patterns, glass and Laika in the maze"],
  ["page", "🎨", "Page theme", "The TankTrouble page in a map's colours"],
  ["map", "🗺", "Map", "Which map, light or dark, crates and seasons"],
  ["bullets", "💥", "Bullets", "Everyone's bullets and your own"],
];
let mazePage = null; // the open page, or null for the list
export function openMazePage(key) {
  mazePage = key;
  renderMazeTab();
  $("panel").scrollTop = 0;
}
export function renderMazeTab() {
  const host = $("mazeBody");
  if (!host) {
    return;
  }
  host.innerHTML = "";
  if (!mazePage) {
    for (const [key, icon, title, about] of MAZE_PAGES) {
      const row = document.createElement("div");
      row.className = "navrow";
      row.innerHTML =
        '<span class="ni"></span><span class="nt"><span></span><small></small></span><span class="nc">›</span>';
      row.children[0].textContent = icon;
      row.children[1].children[0].textContent = title;
      row.children[1].children[1].textContent = about;
      row.onclick = () => openMazePage(key);
      host.appendChild(row);
    }
    return;
  }
  const head = document.createElement("div");
  head.className = "sethead";
  head.innerHTML = '<button class="small grey">‹ Back</button><span></span>';
  head.children[0].onclick = () => openMazePage(null);
  const pageTitle = MAZE_PAGES.find((page) => page[0] === mazePage)[2];
  head.children[1].textContent = pageTitle;
  host.appendChild(head);
  const offPage = document.createElement("div"); // (the other pages' parts are still made, just not shown)
  const sec = (title, sub, page) => {
    const d = document.createElement("div");
    d.className = "mzsec";
    d.innerHTML = '<div class="sublbl"></div><small class="mzsub"></small>';
    d.children[0].textContent = title === pageTitle ? "" : title; // (the page's own name is already at the top)
    d.children[1].textContent = sub || "";
    (page === mazePage ? host : offPage).appendChild(d);
    return d;
  };
  const tiles = (parent) => {
    const t = document.createElement("div");
    t.className = "mztiles";
    parent.appendChild(t);
    return t;
  };
  const tile = (parent, icon, label, on, tip, fn) => {
    const b = document.createElement("button");
    b.className = "mztile" + (on ? " on" : "");
    b.title = tip || label;
    if (icon) {
      b.appendChild(icon);
    }
    const l = document.createElement("span");
    l.textContent = label;
    b.appendChild(l);
    b.onclick = fn;
    parent.appendChild(b);
    return b;
  };
  const reapply = () => {
    try {
      mapApplyNow(true);
    } catch {}
  };
  // tanks
  const st = sec("In the maze", "", "tanks");
  const tg = document.createElement("div");
  tg.className = "setrow";
  tg.innerHTML =
    '<span class="tog' +
    (SETTINGS.mazePatterns !== false ? " on" : "") +
    '"></span><span><span>Pattern paints in the maze</span><small>Off = every pattern shows as its main colour</small></span>';
  tg.onclick = () => {
    SETTINGS.mazePatterns = SETTINGS.mazePatterns === false;
    saveSettings();
    tg.children[0].classList.toggle("on", SETTINGS.mazePatterns);
    try {
      renderGarageMaze();
    } catch {}
    toast("Patterns in the maze " + (SETTINGS.mazePatterns ? "on" : "off") + " (next round)");
  };
  st.appendChild(tg);
  for (const [key, title, about] of [
    ["mazeBacker", "Backer Treads in the maze", "Off = treads in their own colour, without the Backer Treads blocks"],
    ["mazeGlass", "Glass and Transparent in the maze", "Off = see-through paints show as their main colour"],
  ]) {
    const row = document.createElement("div");
    row.className = "setrow";
    row.innerHTML =
      '<span class="tog' +
      (SETTINGS[key] !== false ? " on" : "") +
      '"></span><span><span></span><small></small></span>';
    row.children[1].children[0].textContent = title;
    row.children[1].children[1].textContent = about;
    row.onclick = () => {
      SETTINGS[key] = SETTINGS[key] === false;
      saveSettings();
      row.children[0].classList.toggle("on", SETTINGS[key]);
      toast(title + " " + (SETTINGS[key] ? "on" : "off") + " (next round)");
    };
    st.appendChild(row);
  } // (players' looks in a round, kept in Performance mode too)
  const lk = document.createElement("div");
  lk.className = "setrow";
  lk.innerHTML =
    '<span class="tog' +
    (SETTINGS.laikaSkin !== false ? " on" : "") +
    "\"></span><span><span>Laika dresses up</span><small>Laika wears a theme's paints and hat: the Color Lab map's, or one you pick (unless you saved a look for her)</small></span>";
  lk.onclick = () => {
    SETTINGS.laikaSkin = SETTINGS.laikaSkin === false;
    saveSettings();
    redoLaikaSkin();
    laikaSkinChanged();
    renderMazeTab();
  };
  st.appendChild(lk);
  if (SETTINGS.laikaSkin !== false) {
    const lr = document.createElement("div");
    lr.className = "mzpaint";
    const ls = document.createElement("select");
    lr.title = "Which look Laika wears";
    const opt = (v, t) => {
      const o = document.createElement("option");
      o.value = v;
      o.textContent = t;
      ls.appendChild(o);
    };
    opt("map", "Laika's look: follows the map");
    for (const k of Object.keys(LAIKA_SKINS)) {
      opt(k, "Laika's look: always " + (MAP_THEMES[k] ? MAP_THEMES[k].name : k));
    }
    ls.value = SETTINGS.laikaLook && LAIKA_SKINS[SETTINGS.laikaLook] ? SETTINGS.laikaLook : "map";
    ls.onchange = () => {
      SETTINGS.laikaLook = ls.value;
      saveSettings();
      redoLaikaSkin();
      laikaSkinChanged();
      toast("Laika's look changes the next time she appears");
    };
    lr.appendChild(ls);
    st.appendChild(lr);
  }
  const dg = document.createElement("div");
  dg.className = "setrow";
  dg.innerHTML =
    '<span class="tog' +
    (SETTINGS.laikaDog ? " on" : "") +
    "\"></span><span><span>🧪 Repaint Laika's dog too</span><small>Experimental: her robot dog in the same theme (hats, crowns, headbands and shades included). Switch off if anything looks wrong</small></span>";
  dg.onclick = () => {
    SETTINGS.laikaDog = !SETTINGS.laikaDog;
    saveSettings();
    laikaDog();
    dg.children[0].classList.toggle("on", SETTINGS.laikaDog);
  };
  st.appendChild(dg);
  // page theme: the TankTrouble page in a map's colours
  {
    const pm = SETTINGS.pageMode || "off",
      sp = sec(
        "Page theme",
        "The page around the game (background, header, side boxes, buttons, lobby pictures, forum, news and shop) in a map's colours",
        "page",
      );
    sp.id = "mzPage";
    const ps = document.createElement("div");
    ps.className = "mzseg";
    sp.appendChild(ps);
    for (const [m, t, tip] of [
      ["off", "Off", "The normal page"],
      ["map", "🗺 Match map", "The page follows the map you're playing on"],
      ["fixed", "One theme", "Always the same page theme"],
      ["daily", "📅 Daily", "A new page theme every day (the same one for everyone)"],
    ]) {
      const b = document.createElement("button");
      b.className = "small" + (pm === m ? "" : " grey");
      b.textContent = t;
      b.title = tip;
      b.onclick = () => {
        SETTINGS.pageMode = m;
        if (m === "fixed" && !pageThemeOk(SETTINGS.pageFixed)) {
          SETTINGS.pageFixed = pageKeyNow || "volcano";
        }
        saveSettings();
        renderMazeTab();
      };
      ps.appendChild(b);
    }
    if (pm !== "off") {
      const fl = document.createElement("small");
      fl.className = "mzsub";
      fl.textContent = "Forum threads and replies:";
      sp.appendChild(fl);
      const fs = document.createElement("div");
      fs.className = "mzseg";
      sp.appendChild(fs);
      const fm = SETTINGS.pageForum || "theme";
      for (const [v, t, tip] of [
        ["theme", "🎨 Themed", "Threads and replies in the page theme's colours"],
        ["dark", "🌙 Dark", "Threads and replies dark; the rest of the page keeps the theme"],
        ["off", "Normal", "Threads and replies as TankTrouble shows them"],
      ]) {
        const b = document.createElement("button");
        b.className = "small" + (fm === v ? "" : " grey");
        b.textContent = t;
        b.title = tip;
        b.onclick = () => {
          SETTINGS.pageForum = v;
          saveSettings();
          renderMazeTab();
        };
        fs.appendChild(b);
      }
    }
    if (pm === "fixed" || pm === "daily") {
      if (pm === "fixed") {
        const pr = document.createElement("div");
        pr.className = "mzpaint";
        const sel = document.createElement("select");
        for (const k of [
          ...Object.keys(PAGE_SPECIAL),
          ...mapThemeList().filter((themeKey) => themeKey !== "standard"),
        ]) {
          const o = document.createElement("option");
          o.value = k;
          o.textContent = "Page theme: " + pageThemeName(k);
          sel.appendChild(o);
        }
        sel.value = SETTINGS.pageFixed;
        sel.onchange = () => {
          SETTINGS.pageFixed = sel.value;
          saveSettings();
          renderMazeTab();
        };
        pr.appendChild(sel);
        sp.appendChild(pr);
        // the same list as colour tiles: header strip, page, box and accent colours of each theme (hover for its name)
        const grid = document.createElement("div");
        grid.style.cssText =
          "display:grid;grid-template-columns:repeat(auto-fill,minmax(38px,1fr));gap:4px;max-height:156px;overflow-y:auto;margin:4px 0 2px;padding:2px";
        let picked = null;
        for (const k of [...sel.options].map((o) => o.value)) {
          let P = null;
          try {
            P = pagePal(k);
          } catch {}
          if (!P) {
            continue;
          }
          const on = k === SETTINGS.pageFixed,
            kept = pageSwatches[k];
          if (kept && kept.on === on && kept.P === P) {
            if (on) {
              picked = kept.t;
            }
            grid.appendChild(kept.t);
            continue;
          } // (kept from the last time the tab was drawn, so only the old and new picks change)
          const t = document.createElement("div");
          pageSwatches[k] = { on, P, t };
          if (on) {
            picked = t;
          }
          t.title = pageThemeName(k);
          t.style.cssText =
            "height:30px;border-radius:5px;cursor:pointer;box-sizing:border-box;border:2px solid " +
            (on ? "#fff" : "rgba(255,255,255,.18)") +
            ";background:linear-gradient(" +
            P.header +
            " 0 7px,transparent 7px),linear-gradient(90deg," +
            P.bgTop +
            " 0 45%," +
            P.panel +
            " 45% 100%);box-shadow:inset 0 -5px 0 " +
            P.accent +
            (on ? ",0 0 6px " + P.accent : "");
          t.onclick = () => {
            SETTINGS.pageFixed = k;
            saveSettings();
            renderMazeTab();
          };
          grid.appendChild(t);
        }
        sp.appendChild(grid);
        if (picked) {
          setTimeout(() => {
            try {
              grid.scrollTop = picked.offsetTop - grid.offsetTop - 40;
            } catch {}
          }, 0);
        }
      } else {
        const k = pageDailyKey(),
          n = document.createElement("small");
        n.className = "mzsub";
        n.textContent =
          "Today: " +
          (k ? pageThemeName(k) : "-") +
          " · Halloween, Christmas and Easter get their own theme on their dates";
        sp.appendChild(n);
      }
      const tm = document.createElement("div");
      tm.className = "setrow";
      tm.innerHTML =
        '<span class="tog' +
        (SETTINGS.pageToMaze ? " on" : "") +
        '"></span><span><span>Use it for the maze too</span><small>The maze (and Laika) get the same theme. Off = the maze keeps its own setting below</small></span>';
      tm.onclick = () => {
        SETTINGS.pageToMaze = !SETTINGS.pageToMaze;
        saveSettings();
        try {
          mapApplyNow();
        } catch {}
        renderMazeTab();
      };
      sp.appendChild(tm);
    }
  }
  // map
  const mode = SETTINGS.mapMode || "game",
    sm = sec("Map", "Floors, walls, crates and bullets - only on your screen", "map");
  for (const [sk, sectionTitle, ssub] of [
    [
      "halloween",
      "🎃 Keep the game's Halloween maze",
      "From 1 October to 1 November, the game's own Halloween maze instead of your Color Lab map",
    ],
    [
      "christmas",
      "🎄 Keep the game's Christmas maze",
      "In December, the game's own Christmas maze instead of your Color Lab map",
    ],
  ]) {
    const on = !!(SETTINGS.keepSeason && SETTINGS.keepSeason[sk]),
      r = document.createElement("div");
    r.className = "setrow";
    r.innerHTML = '<span class="tog' + (on ? " on" : "") + '"></span><span><span></span><small></small></span>';
    r.children[1].children[0].textContent = sectionTitle;
    r.children[1].children[1].textContent = ssub + (gameSeasonNow() === sk ? " (on now)" : "");
    r.onclick = () => {
      SETTINGS.keepSeason = Object.assign({}, SETTINGS.keepSeason, { [sk]: !on });
      saveSettings();
      try {
        mapApplyNow();
      } catch {}
      renderMazeTab();
    };
    sm.appendChild(r);
  }
  const mzl = (t) => {
    const d = document.createElement("div");
    d.style.cssText = "font:11px Arial;opacity:.8;margin:7px 0 2px";
    d.textContent = t;
    sm.appendChild(d);
  };
  mzl("Which map:");
  const seg = document.createElement("div");
  seg.className = "mzseg";
  sm.appendChild(seg);
  for (const [m, t] of [
    ["game", "Game's"],
    ["fixed", "One map"],
    ["random", "🎲 Random"],
    ["cycle", "🔁 Take turns"],
  ]) {
    const b = document.createElement("button");
    b.className = "small" + (mode === m ? "" : " grey");
    b.textContent = t;
    b.onclick = () => {
      SETTINGS.mapMode = m;
      if (m === "fixed" && !MAP_THEMES[SETTINGS.mapFixed]) {
        SETTINGS.mapFixed = mapThemeList().find((k) => k !== "standard") || "standard";
      }
      saveSettings();
      try {
        mapApplyNow();
      } catch {}
      renderMazeTab();
    };
    seg.appendChild(b);
  }
  mzl("⚡ Performance mode:");
  const pf = document.createElement("div");
  pf.className = "mzseg";
  sm.appendChild(pf);
  const pcur = ["on", "game"].includes(SETTINGS.perfMode) ? SETTINGS.perfMode : "off";
  for (const [v, t, tip] of [
    ["off", "Off", "Every map effect on"],
    [
      "on",
      "⚡ On",
      "Fewer effects in a round: no floor decorations, pattern paints in their main colour in the maze, plain crates and bullets. Your looks (Backer Treads and Glass too) and the map colours stay",
    ],
    ["game", "⚡ On + game's maps", "Like On, with the game's own maps instead of Color Lab's"],
  ]) {
    const b = document.createElement("button");
    b.className = "small" + (pcur === v ? "" : " grey");
    b.textContent = t;
    b.title = tip;
    b.onclick = () => {
      SETTINGS.perfMode = v;
      saveSettings();
      try {
        mapApplyNow();
      } catch {}
      renderMazeTab();
    };
    pf.appendChild(b);
  }
  if (mode !== "game") {
    mzl("🧹 Plain maps:");
    const pl = document.createElement("div");
    pl.className = "mzseg";
    sm.appendChild(pl);
    for (const [v, t, tip] of [
      [false, "Off", "Every map with its floor details, wall patterns and decorations"],
      [true, "🧹 On", "Floors and walls in the map's colours only, no cracks, patterns or decorations"],
    ]) {
      const b = document.createElement("button");
      b.className = "small" + ((SETTINGS.plainMaps === true) === v ? "" : " grey");
      b.textContent = t;
      b.title = tip;
      b.onclick = () => {
        SETTINGS.plainMaps = v;
        saveSettings();
        try {
          mapApplyNow(true);
        } catch {}
        renderMazeTab();
      };
      pl.appendChild(b);
    }
    mzl("🗺 Theme custom mazes:");
    const cm = document.createElement("div");
    cm.className = "mzseg";
    sm.appendChild(cm);
    for (const [v, t, tip] of [
      [false, "Off", "Player-made mazes keep their creator's colours and the game's bullets"],
      [true, "🗺 On", "Color Lab's map covers player-made mazes too"],
    ]) {
      const b = document.createElement("button");
      b.className = "small" + ((SETTINGS.customMazeThemes === true) === v ? "" : " grey");
      b.textContent = t;
      b.title = tip;
      b.onclick = () => {
        SETTINGS.customMazeThemes = v;
        saveSettings();
        try {
          mapApplyNow();
        } catch {}
        renderMazeTab();
      };
      cm.appendChild(b);
    }
    mzl("Light or dark:");
    const sh = document.createElement("div");
    sh.className = "mzseg";
    sm.appendChild(sh);
    const cur = ["light", "dark", "mix"].includes(SETTINGS.mapShade) ? SETTINGS.mapShade : "theme";
    for (const [v, t, tip] of [
      ["theme", "Each map's own", "Every map in its usual look"],
      ["light", "☀ Light", "Every map in its light version"],
      ["dark", "🌙 Dark", "Every map in its dark version (easier on the eyes)"],
      ["mix", "🎲 Mix", "Each round, light or dark at random"],
    ]) {
      const b = document.createElement("button");
      b.className = "small" + (cur === v ? "" : " grey");
      b.textContent = t;
      b.title = tip;
      b.onclick = () => {
        SETTINGS.mapShade = v;
        saveSettings();
        try {
          mapApplyNow(true);
        } catch {}
        renderMazeTab();
      };
      sh.appendChild(b);
    }
    mzl("Weapon crates:");
    const cs = document.createElement("div");
    cs.className = "mzseg";
    sm.appendChild(cs);
    const cst = SETTINGS.crateStyle !== "box" ? "object" : "box";
    for (const [v, t, tip] of [
      ["box", "📦 Crate boxes", "Weapon crates as boxes in the map's style"],
      [
        "object",
        "🎁 Themed crates",
        "Weapon crates as something from the map (a bubble, a tyre, a lantern...), the weapon's symbol on a badge",
      ],
    ]) {
      const b = document.createElement("button");
      b.className = "small" + (cst === v ? "" : " grey");
      b.textContent = t;
      b.title = tip;
      b.onclick = () => {
        SETTINGS.crateStyle = v;
        saveSettings();
        try {
          mapApplyNow(true);
        } catch {}
        renderMazeTab();
      };
      cs.appendChild(b);
    }
    mzl("🧪 Dimitriums and coins (experimental):");
    const gm = document.createElement("div");
    gm.className = "mzseg";
    sm.appendChild(gm);
    const gms = ["same", "gems", "second", "own"].includes(SETTINGS.themeGems) ? SETTINGS.themeGems : "off";
    for (const [v, t, tip] of [
      ["off", "Off", "The game's green dimitriums and gold coins"],
      ["same", "💎 Same colour", "Dimitriums and coins in the map's colour"],
      ["gems", "💎 Dimitriums only", "Dimitriums in the map's colour, coins stay gold"],
      ["second", "💎 Two colours", "Dimitriums in the map's colour, coins in a second colour that goes with it"],
      ["own", "🎨 My colours", "Dimitriums and coins in colours you pick, on every map"],
    ]) {
      const b = document.createElement("button");
      b.className = "small" + (gms === v ? "" : " grey");
      b.textContent = t;
      b.title = tip;
      b.onclick = () => {
        SETTINGS.themeGems = v;
        if (v === "own") {
          SETTINGS.gemColour = SETTINGS.gemColour || "0x3ddc5a";
          SETTINGS.coinColour = SETTINGS.coinColour || "0xffd400";
        }
        saveSettings();
        try {
          mapApplyNow(true);
        } catch {}
        renderMazeTab();
      };
      gm.appendChild(b);
    }
    if (gms === "own") {
      const pickers = document.createElement("div");
      pickers.className = "mzpaint";
      sm.appendChild(pickers);
      const applyPreview = populatePickupPreview(sm);
      let roundTimer = 0;
      for (const [setting, label] of [
        ["gemColour", "Dimitriums"],
        ["coinColour", "Coins"],
      ]) {
        const row = document.createElement("label");
        row.textContent = label + " ";
        const picker = document.createElement("input");
        picker.type = "color";
        picker.className = "bulcol";
        picker.title = label + " in any colour";
        picker.value = "#" + SETTINGS[setting].slice(2);
        picker.oninput = () => {
          SETTINGS[setting] = "0x" + picker.value.slice(1);
          applyPreview();
          clearTimeout(roundTimer);
          roundTimer = setTimeout(() => {
            applyPreview(true);
            saveSettings();
            try {
              mapApplyNow(true);
            } catch {}
          }, 250); // (the round once you pause, as its whole picture sheet is made again)
        };
        row.appendChild(picker);
        pickers.appendChild(row);
      }
    }
    const mt = tiles(sm),
      pick = mode === "fixed",
      inPool = (k) => !Array.isArray(SETTINGS.mapPool) || !SETTINGS.mapPool.length || SETTINGS.mapPool.includes(k);
    for (const k of mapsFavsFirst()) {
      const on = pick ? SETTINGS.mapFixed === k : inPool(k),
        fav = (SETTINGS.mapFavs || []).includes(k),
        tileFor = [on, fav, pick, mapT(k).shade, SETTINGS.crateStyle].join("|"),
        kept = mapTiles[k];
      if (kept && kept.tileFor === tileFor) {
        mt.appendChild(kept.b);
        continue;
      } // (kept from the last time the tab was drawn, so only the tiles whose state changed are made again)
      // the star in the corner adds the map to your favourites (★ maps come first); the rest of the tile picks it
      const icon = document.createElement("span"),
        star = document.createElement("span");
      icon.style.cssText = "position:relative;display:block";
      star.textContent = fav ? "★" : "☆";
      star.title = fav ? "Remove from favourites" : "Add to favourites (★ maps come first)";
      star.style.cssText =
        "position:absolute;top:-5px;left:-3px;padding:0 2px;cursor:pointer;font:bold 16px Arial;text-shadow:0 0 2px #000,0 0 2px #000;color:" +
        (fav ? "#ffd54a" : "rgba(255,255,255,.75)");
      star.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleMapFav(k);
        renderMazeTab();
      };
      icon.append(mapThumb(k), star);
      if (pick && on) {
        const dark = mapT(k).shade === "dark",
          shade = document.createElement("span");
        shade.textContent = dark ? "🌙" : "☀";
        shade.title = dark ? "Dark version: click for the light one" : "Light version: click for the dark one";
        shade.style.cssText =
          "position:absolute;top:1px;right:1px;width:18px;height:18px;line-height:18px;text-align:center;cursor:pointer;font:12px Arial;border-radius:50%;box-shadow:0 0 0 2px #fff;background:" +
          (dark ? "#1b2140" : "#ffd54a");
        shade.onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          SETTINGS.mapShade = dark ? "light" : "dark";
          saveSettings();
          try {
            mapApplyNow(true);
          } catch {}
          renderMazeTab();
        };
        icon.appendChild(shade);
      } // (the map you picked: switch it between light and dark right there)
      const b = tile(
        mt,
        icon,
        MAP_THEMES[k].name,
        on,
        pick ? "Use " + MAP_THEMES[k].name : on ? "In the mix - click to leave out" : "Left out - click to add",
        () => {
          if (pick) {
            SETTINGS.mapFixed = k;
          } else {
            const poolThemes = mapThemeList().filter(inPool),
              nx = on ? poolThemes.filter((x) => x !== k) : [...new Set([...poolThemes, k])];
            if (!nx.length) {
              return toast("Keep at least one map", true);
            }
            SETTINGS.mapPool = nx;
          }
          saveSettings();
          try {
            mapApplyNow();
          } catch {}
          renderMazeTab();
        },
      );
      mapTiles[k] = { tileFor, b };
    }
    if (!pick) {
      const n = document.createElement("small");
      n.className = "mzsub";
      n.textContent = "Lit maps are in the mix";
      sm.appendChild(n);
    }
  }
  // the colour dots, any colour and the Color Lab paints for a bullet choice (Your bullets, and Everyone's bullets > Custom)
  const populateBulletColours = (section, current, set) => {
    const cols = tiles(section);
    cols.classList.add("mzdots");
    for (const v of BULLET_COLS) {
      const b = tile(cols, bulletIcon(v, 20), "", current === v, colourName(v), () => set(v));
      b.classList.add("dot");
    }
    const cc = document.createElement("input");
    cc.type = "color";
    cc.className = "bulcol";
    cc.title = "Any colour";
    cc.value = current && !isPat(current) && current !== "turret" ? "#" + current.slice(2) : "#ffd400";
    cc.onchange = () => set("0x" + cc.value.slice(1));
    cols.appendChild(cc);
    const pr = document.createElement("div");
    pr.className = "mzpaint";
    const ps = document.createElement("select");
    const o0 = document.createElement("option");
    o0.value = "";
    o0.textContent = "A Color Lab paint…";
    ps.appendChild(o0);
    for (const k of Object.keys(GX_PAINT)
      .filter((paintKey) => paintKey.startsWith("pt-") && onlineUsable(paintKey))
      .sort((a, b) => GX_PAINT[a].name.localeCompare(GX_PAINT[b].name))) {
      const o = document.createElement("option");
      o.value = "p:" + k;
      o.textContent = GX_PAINT[k].name;
      ps.appendChild(o);
    }
    ps.value = isPat(current) ? current : "";
    ps.onchange = () => {
      if (ps.value) {
        getCustomArt(patId(ps.value)).then(() => renderMazeTab());
        set(ps.value);
      }
    };
    if (isPat(current)) {
      pr.appendChild(bulletIcon(current, 22));
    }
    pr.appendChild(ps);
    section.appendChild(pr);
  };
  // bullets
  const sb = sec("Everyone's bullets", "", "bullets"),
    bt = tiles(sb),
    bm = bulletMode(),
    mapB =
      ((MAP_THEMES[SETTINGS.mapFixed] && mapT(SETTINGS.mapFixed)) || mapT("deepsea")).bullet || mapT("deepsea").bullet;
  tile(
    bt,
    bulletIcon("normal"),
    "Normal",
    bm === "normal",
    "Plain bullets: the game's black, or white on a dark map so they stay easy to see",
    () => {
      SETTINGS.bulletMode = "normal";
      saveSettings();
      reapply();
      renderMazeTab();
    },
  );
  tile(bt, bulletIcon(mapB), "Map's", bm === "map", "Each map theme's own bullets (normal on the game's map)", () => {
    SETTINGS.bulletMode = "map";
    saveSettings();
    reapply();
    renderMazeTab();
  });
  tile(bt, bulletIcon("turret"), "Turrets", bm === "turret", "Each tank's bullets in its turret paint", () => {
    SETTINGS.bulletMode = "turret";
    saveSettings();
    reapply();
    renderMazeTab();
  });
  tile(
    bt,
    bulletIcon(SETTINGS.everyBullet || "0xffd400"),
    "Custom",
    bm === "custom",
    "Everyone's bullets in a colour or paint you pick, on your screen only",
    () => {
      SETTINGS.bulletMode = "custom";
      SETTINGS.everyBullet = SETTINGS.everyBullet || "0xffd400";
      saveSettings();
      reapply();
      renderMazeTab();
    },
  );
  if (bm === "custom") {
    populateBulletColours(sb, SETTINGS.everyBullet, (v) => {
      SETTINGS.everyBullet = v;
      saveSettings();
      renderMazeTab();
    });
    const w = document.createElement("div");
    w.className = "hint";
    w.style.cssText = "margin:4px 0 0;font-size:11px;opacity:.9";
    w.textContent =
      "Only on your screen. On a map whose floor is close to this colour, Color Lab adds an edge so you can still see them.";
    sb.appendChild(w);
  }
  {
    const bp = document.createElement("div");
    bp.className = "setrow";
    bp.innerHTML =
      '<span class="tog' +
      (bm !== "normal" ? " on" : "") +
      "\"></span><span><span>Themed bullets on maps</span><small>Off = plain bullets on every map: the game's black, or white on a dark map so they never disappear. Your own bullet choice below isn't affected</small></span>";
    bp.onclick = () => {
      SETTINGS.bulletMode = bm === "normal" ? "map" : "normal";
      saveSettings();
      reapply();
      renderMazeTab();
    };
    sb.appendChild(bp);
  }
  {
    const tb = document.createElement("div");
    tb.className = "setrow";
    tb.innerHTML =
      '<span class="tog' +
      (SETTINGS.theirBullets !== false ? " on" : "") +
      "\"></span><span><span>Other players' custom bullets</span><small>Off = bullets other Color Lab players chose for themselves are hidden, and theirs look like everyone else's. Your own still show to them</small></span>";
    tb.onclick = () => {
      SETTINGS.theirBullets = SETTINGS.theirBullets === false;
      saveSettings();
      tb.children[0].classList.toggle("on", SETTINGS.theirBullets);
    };
    sb.appendChild(tb);
  }
  const sy = sec(
      "Your bullets",
      "Shows on every map, over everyone else's. Other Color Lab users see them too",
      "bullets",
    ),
    yt = tiles(sy),
    my = SETTINGS.myBullet || null,
    setMy = (v) => {
      SETTINGS.myBullet = v;
      saveSettings();
      renderMazeTab();
      try {
        shareMyLooks();
      } catch {}
    }; // (other Color Lab users see them too)
  tile(yt, bulletIcon("normal"), "Same", !my, "Like everyone else's", () => setMy(null));
  tile(
    yt,
    bulletIcon((getOverride(loggedInIds()[0] || "") && getOverride(loggedInIds()[0]).turret) || "turret"),
    "Turret",
    my === "turret",
    "Your turret paint",
    () => setMy("turret"),
  );
  populateBulletColours(sy, my, setMy);
  {
    const wt = bulletWarn(my);
    if (wt) {
      const w = document.createElement("div");
      w.className = "hint";
      w.style.cssText = "margin:4px 0 0;font-size:11px;opacity:.9";
      w.textContent = wt;
      sy.appendChild(w);
    }
  }
}
