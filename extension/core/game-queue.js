import { GAME_STATE } from "./garage.js";
import { loggedInIds } from "./game-socket.js";
import { isShown } from "./maze-tab.js";
import { gmTag, staffOf } from "./online.js";
import { SETTINGS, saveSettings } from "./storage.js";
import { esc } from "./trophy-counting.js";

// ---------- Who's in your online game ----------
// A box beside the game while you're in an online game: how many are playing, the queue in the game's own order
// (1st, 2nd...) and who's spectating, read from the game state the server sends (type 26)
let gameState = null,
  drag = null;

export function noteGameState(state) {
  gameState = state && Array.isArray(state.playerStates) ? state : null;
}

// the game's own wording: 1st, 2nd, 3rd, 4th... 11th, 12th, 13th
function readOrdinal(n) {
  const tens = n % 100,
    ones = n % 10;
  if (tens >= 11 && tens <= 13) {
    return n + "th";
  }
  return n + (ones === 1 ? "st" : ones === 2 ? "nd" : ones === 3 ? "rd" : "th");
}

function populateQueue() {
  const inGame = GAME_STATE && GAME_STATE.game && GAME_STATE.game.state && GAME_STATE.game.state.current === "Game",
    canvas = document.querySelector("#game canvas");
  if (!inGame) {
    gameState = null;
  } // (left the game: the next game sends its own)
  let box = document.getElementById("ttclQueue");
  if (!SETTINGS.on || !isShown("queue") || !gameState || !canvas) {
    if (box) {
      box.remove();
    }
    return;
  }
  if (!box) {
    box = document.createElement("div");
    box.id = "ttclQueue";
    box.style.cssText =
      "position:fixed;z-index:50;width:240px;box-sizing:border-box;transform-origin:0 0;border-radius:5px;border:1px solid rgba(103,146,166,.47);box-shadow:0 0 12px rgba(103,146,166,.25);background:linear-gradient(rgb(239,247,251),rgb(210,229,238));color:rgb(24,22,26);font:14px Arial;padding:6px 10px 9px;pointer-events:none";
    document.body.appendChild(box);
    box.onmousedown = (e) => {
      const sizing = e.target.closest("[data-k=size]");
      if (e.button !== 0 || e.target.closest("[data-k=lock]") || !(sizing || e.target.closest("[data-k=tog]"))) {
        return;
      }
      const at = box.getBoundingClientRect();
      drag = {
        sx: e.clientX,
        sy: e.clientY,
        ox: at.left,
        oy: at.top,
        scale: SETTINGS.queueScale || 1,
        sizing,
        moved: false,
      };
      e.preventDefault();
    }; // (unlocked, dragging the header moves it and the corner resizes it; a click without moving opens or closes it)
    box.onclick = (e) => {
      if (e.target.closest("[data-k=lock]")) {
        SETTINGS.queueUnlocked = !SETTINGS.queueUnlocked;
        saveSettings();
        populateQueue();
        return;
      }
      const name = e.target.closest("[data-pid]");
      if (name) {
        applyProfile(name);
      }
    };
  }
  box.style.transform = "scale(" + (SETTINGS.queueScale || 1) + ")";
  // where you put it (kept on screen), otherwise the empty space right of the page (the advert's space) when there's room,
  // otherwise under the right-hand column
  const column = document.getElementById("tertiaryContent"),
    at = (column || canvas).getBoundingClientRect();
  const shown = box.getBoundingClientRect();
  if (SETTINGS.queuePos) {
    box.style.left = Math.round(Math.max(0, Math.min(innerWidth - shown.width, SETTINGS.queuePos.x))) + "px";
    box.style.top = Math.round(Math.max(0, Math.min(innerHeight - shown.height, SETTINGS.queuePos.y))) + "px";
  } else if (innerWidth - at.right >= shown.width + 24) {
    box.style.left = Math.round(at.right + 12) + "px";
    box.style.top = Math.round(at.top) + "px";
  } else {
    box.style.left = Math.round(innerWidth - shown.width - 10) + "px";
    box.style.top = Math.round(at.bottom + 10) + "px";
  }
  const mine = new Set(loggedInIds().map(String)),
    shut = SETTINGS.queueShut === true,
    states = gameState.playerStates,
    playing = states.filter((p) => !p.queued),
    queued = states.filter((p) => p.queued).sort((a, b) => a.enqueueTime - b.enqueueTime),
    watching = Array.isArray(gameState.spectatorIds) ? gameState.spectatorIds : [];
  const OUT = "color:#fff;text-shadow:-1px -1px 0 #000,1px -1px 0 #000,-1px 1px 0 #000,1px 1px 0 #000,0 0 3px #000";
  const row = (pid, tag) => {
    const id = String(pid),
      e = staffOf(id),
      name = (e && e[1]) || "Player " + id;
    return (
      '<div style="display:flex;align-items:center;gap:5px;padding:1px 0">' +
      (tag
        ? '<span style="flex:none;min-width:30px;font:13px TankTrouble,Arial;color:rgb(66,93,106)">' + tag + "</span>"
        : "") +
      '<span data-pid="' +
      esc(id) +
      '" title="Open ' +
      esc(name) +
      '\'s profile" style="cursor:pointer;min-width:0;flex:0 1 auto;font:13px TankTrouble,Arial;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;' +
      OUT +
      '">' +
      esc(name) +
      "</span>" +
      (mine.has(id) ? '<span style="flex:none;font:bold 11px Arial;color:#2f7fd6">YOU</span>' : "") +
      gmTag(id) +
      "</div>"
    );
  };
  const section = (label, rows) =>
    '<div style="margin-top:6px;border-top:1px solid rgba(103,146,166,.35);padding-top:4px">' +
    '<div style="font:14px TankTrouble,Arial;color:rgb(66,93,106);margin-bottom:2px">' +
    label +
    "</div>" +
    '<div data-k="list" style="max-height:180px;overflow-y:auto;pointer-events:auto;padding-right:3px;scrollbar-width:thin;scrollbar-color:rgba(103,146,166,.6) transparent">' +
    rows +
    "</div></div>"; // (a full game's lists scroll instead of growing past the screen)
  const count = (n, label) =>
    '<div style="flex:1;text-align:center"><div style="font:20px TankTrouble,Arial;' +
    OUT +
    '">' +
    n +
    '</div><div style="font:bold 10px Arial;color:rgb(66,93,106)">' +
    label +
    "</div></div>";
  const unlocked = SETTINGS.queueUnlocked === true;
  let h =
    '<div data-k="tog" style="position:relative;pointer-events:auto;cursor:' +
    (unlocked ? "move" : "pointer") +
    ';user-select:none;font:17px TankTrouble,Arial;color:rgb(66,93,106);text-align:center;padding:2px 0 4px" title="' +
    (unlocked ? "Drag to move, click to show or hide the players" : "Show or hide the players") +
    '"><span data-k="lock" title="' +
    (unlocked
      ? "Unlocked: drag the box, then click to lock it there"
      : "Locked in place: click to unlock and move it") +
    '" style="position:absolute;left:0;top:3px;font:14px Arial;cursor:pointer;opacity:' +
    (unlocked ? 1 : 0.6) +
    '">' +
    (unlocked ? "🔓" : "🔒") +
    '</span>Queue <span style="display:inline-block;width:0;height:0;border-top:5px solid transparent;border-bottom:5px solid transparent;border-left:8px solid currentColor;margin-left:3px;vertical-align:1px;transform:rotate(' +
    (shut ? 0 : 90) +
    'deg)"></span></div>' +
    '<div style="display:flex">' +
    count(playing.length + "/" + (gameState.maxActivePlayerCount || playing.length), "PLAYING") +
    count(queued.length, "IN QUEUE") +
    count(watching.length, "WATCHING") +
    "</div>";
  if (!shut) {
    if (queued.length) {
      h += section("In queue", queued.map((p, i) => row(p.playerId, readOrdinal(i + 1))).join(""));
    }
    if (watching.length) {
      h += section("Spectating", watching.map((pid) => row(pid, "")).join(""));
    }
    if (gameState.inactiveConnectionCount) {
      h +=
        '<div style="font:11px Arial;color:rgb(66,93,106);margin-top:5px" title="The game counts as full at 10">' +
        gameState.inactiveConnectionCount +
        " inactive connections</div>";
    }
  }
  if (unlocked) {
    h +=
      '<span data-k="size" title="Drag to make it bigger or smaller" style="position:absolute;right:1px;bottom:0;pointer-events:auto;cursor:nwse-resize;font:12px Arial;color:rgb(66,93,106);user-select:none">◢</span>';
  }
  if (box.__h !== h) {
    const scrolled = [...box.querySelectorAll("[data-k=list]")].map((list) => list.scrollTop);
    box.__h = h;
    box.innerHTML = h;
    box.querySelectorAll("[data-k=list]").forEach((list, i) => {
      list.scrollTop = scrolled[i] || 0;
    }); // (a list keeps its place when someone joins or leaves)
  }
}

// A player's profile card, the game's own: opened through an invisible clickable tank picture of theirs at the name,
// the way the game's tank pictures open it
function applyProfile(name) {
  const at = name.getBoundingClientRect(),
    icon = document.createElement("tank-icon");
  icon.setAttribute("interactive", "");
  icon.setAttribute("data-player-id", name.dataset.pid);
  icon.style.cssText =
    "position:fixed;opacity:0;pointer-events:none;left:" +
    Math.round(at.left) +
    "px;top:" +
    Math.round(at.top - 10) +
    "px";
  document.body.appendChild(icon);
  const picture = icon.querySelector("canvas");
  if (picture) {
    picture.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
  }
  setTimeout(() => icon.remove(), 1000);
}

export function startGameQueue() {
  window.addEventListener("mousemove", (e) => {
    if (!drag) {
      return;
    }
    const dx = e.clientX - drag.sx,
      dy = e.clientY - drag.sy;
    if (Math.abs(dx) + Math.abs(dy) > 3) {
      drag.moved = true;
    } // (a press that moves is never a click, locked or not)
    if (drag.moved && SETTINGS.queueUnlocked === true) {
      if (drag.sizing) {
        SETTINGS.queueScale = Math.round(Math.max(0.7, Math.min(1.6, drag.scale + (dx + dy) / 480)) * 100) / 100;
      } else {
        SETTINGS.queuePos = { x: drag.ox + dx, y: drag.oy + dy };
      }
      populateQueue();
    }
  });
  window.addEventListener("mouseup", () => {
    if (!drag) {
      return;
    }
    if (!drag.moved && !drag.sizing) {
      SETTINGS.queueShut = !SETTINGS.queueShut;
    }
    drag = null;
    saveSettings();
    populateQueue();
  });
  setInterval(() => {
    try {
      populateQueue();
    } catch {}
  }, 1000);
}
