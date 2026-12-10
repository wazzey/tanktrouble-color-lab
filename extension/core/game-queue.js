import { GAME_STATE } from "./garage.js";
import { loggedInIds } from "./game-socket.js";
import { isShown } from "./maze-tab.js";
import { gmTag, readOnlinePids, staffOf } from "./online.js";
import { SETTINGS, saveSettings } from "./storage.js";
import { esc } from "./trophy-counting.js";

// ---------- Who's in your online game ----------
// One of the boxes on the right while you're in an online game: how many are playing, the queue in the game's own
// order (1st, 2nd...) and who's spectating, read from the game state the server sends (type 26). It sits in the column
// with the game's own boxes, so it never covers the game, another box or the ads. The same lists give [1st] / [Spec]
// tags after names in the game's chat
let gameState = null,
  cogOpen = false,
  chatBody = null,
  tickSoon = false;
const chatWatch = new MutationObserver((changes) => {
  for (const change of changes) {
    for (const node of change.addedNodes) {
      if (node.classList && node.classList.contains("chatMessage")) {
        applyChatTags(node);
      }
    }
  }
});

export function noteGameState(state) {
  gameState = state && Array.isArray(state.playerStates) ? state : null;
  if (!tickSoon) {
    tickSoon = true;
    requestAnimationFrame(() => {
      tickSoon = false;
      try {
        applyQueueTick();
      } catch {}
    });
  } // (shown the frame the game state arrives, not on the next second's tick; a burst of states draws once)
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

function applyQueueTick() {
  const inGame = GAME_STATE && GAME_STATE.game && GAME_STATE.game.state && GAME_STATE.game.state.current === "Game";
  if (!inGame) {
    gameState = null;
  } // (left the game: the next game sends its own)
  populateQueue();
  const body = document.querySelector("#chat .body");
  if (body && body !== chatBody) {
    chatWatch.disconnect();
    chatWatch.observe(body, { childList: true });
    chatBody = body;
  } // (only new lines are looked at, never the whole chat)
}

// who's playing, the queue in the game's order and who's watching, or null outside an online game
function readLists() {
  if (!gameState) {
    return null;
  }
  const states = gameState.playerStates;
  return {
    playing: states.filter((p) => !p.queued),
    queued: states.filter((p) => p.queued).sort((a, b) => a.enqueueTime - b.enqueueTime),
    watching: Array.isArray(gameState.spectatorIds) ? gameState.spectatorIds : [],
  };
}

function populateQueue() {
  const host = document.getElementById("tertiaryContent");
  let box = document.getElementById("ttclQueue");
  if (!SETTINGS.on || !isShown("queue") || !gameState || !host) {
    if (box) {
      box.remove();
    }
    return;
  }
  if (!box) {
    box = document.createElement("div");
    box.id = "ttclQueue";
    box.className = "snippet";
    box.style.cssText = "text-align:left;padding:4px 5px 5px;box-sizing:border-box;font:12px Arial";
    const section = (k, label) =>
      '<div data-k="' +
      k +
      '" style="margin-top:4px;border-top:1px solid rgba(103,146,166,.35);padding-top:3px">' +
      '<div style="font:12px TankTrouble,Arial;color:rgb(66,93,106);margin-bottom:1px">' +
      label +
      "</div><div></div></div>";
    box.innerHTML =
      '<div data-k="head"></div><div data-k="opts"></div>' +
      '<div data-k="list" style="overflow-y:auto;scrollbar-width:thin;scrollbar-color:rgba(103,146,166,.6) transparent">' +
      section("queued", "In queue") +
      section("watching", "Spectating") +
      "</div>" +
      "<style>#ttclQueue span[data-pid]:hover{text-decoration:underline;filter:brightness(1.2)}" +
      "#ttclQueue tank-icon canvas{height:22px;width:auto;vertical-align:middle;pointer-events:auto;cursor:pointer}</style>"; // (the hover shows which name the click will open)
    box.__rows = new Map();
    box.onmouseover = applyProfileWarm;
    box.onmouseenter = () => {
      const lists = readLists();
      if (lists) {
        applyWarmList([...lists.queued.map((p) => String(p.playerId)), ...lists.watching.map(String)]);
      }
    }; // (the profile cards are made ready when the pointer comes to the box, never in the background during a round)
    box.onclick = (e) => {
      if (e.target.closest("[data-k=cog]")) {
        cogOpen = !cogOpen;
        populateQueue();
        return;
      }
      const option = e.target.closest("[data-opt]");
      if (option) {
        applyQueueOption(option.dataset.opt);
        return;
      }
      if (e.target.closest("[data-k=tog]")) {
        SETTINGS.queueShut = !SETTINGS.queueShut;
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
  const lab = document.getElementById("ttclLabSnippet") || document.getElementById("messagesSnippet");
  if (box.parentNode !== host || (lab && box.previousSibling !== lab)) {
    host.insertBefore(box, lab ? lab.nextSibling : null);
  } // (straight under Message Color Lab)
  const shut = SETTINGS.queueShut === true,
    pictures = !isShown("qplain"),
    { playing, queued, watching } = readLists();
  const head =
    '<div data-k="tog" title="Show or hide the players" style="position:relative;cursor:pointer;user-select:none;text-align:center;padding:1px 14px 0">' +
    '<span style="font:14px TankTrouble,Arial;color:rgb(66,93,106)">Queue <span style="display:inline-block;width:0;height:0;border-top:4px solid transparent;border-bottom:4px solid transparent;border-left:6px solid currentColor;margin-left:2px;vertical-align:1px;transform:rotate(' +
    (shut ? 0 : 90) +
    'deg)"></span></span>' +
    '<span data-k="cog" title="Queue box settings" style="position:absolute;right:-2px;top:0;padding:0 2px;font:13px Arial;cursor:pointer;opacity:' +
    (cogOpen ? 1 : 0.55) +
    '">⚙</span>' +
    '<div style="font:bold 10px Arial;color:rgb(66,93,106)">' +
    playing.length +
    "/" +
    (gameState.maxActivePlayerCount || playing.length) +
    " playing · " +
    queued.length +
    " waiting · " +
    watching.length +
    " watching</div></div>";
  if (box.__head !== head) {
    box.__head = head;
    box.querySelector("[data-k=head]").innerHTML = head;
  }
  let opts = "";
  if (cogOpen) {
    const option = (key, label, on) =>
      '<div data-opt="' +
      key +
      '" style="display:flex;justify-content:space-between;padding:2px 0;cursor:pointer;font:11px Arial">' +
      label +
      "<b>" +
      on +
      "</b></div>";
    opts =
      '<div style="margin-top:4px;border-top:1px solid rgba(103,146,166,.35);padding-top:2px">' +
      option("pictures", "Tank pictures", pictures ? "On" : "Off") +
      option("tags", "Tags in chat", isShown("qtags") ? "On" : "Off") +
      "</div>";
  } // (click a line to change it; the same choices are in Color Lab's Settings)
  if (box.__opts !== opts) {
    box.__opts = opts;
    box.querySelector("[data-k=opts]").innerHTML = opts;
  }
  const list = box.querySelector("[data-k=list]");
  list.style.display = shut ? "none" : "";
  if (shut) {
    return;
  }
  const mine = new Set(loggedInIds().map(String)),
    onLab = readOnlinePids();
  populateRows(
    box,
    "queued",
    queued.map((p, i) => [String(p.playerId), readOrdinal(i + 1)]),
    mine,
    onLab,
    pictures,
  );
  populateRows(
    box,
    "watching",
    watching.map((pid) => [String(pid), ""]),
    mine,
    onLab,
    pictures,
  );
  const listed = new Set([...queued.map((p) => String(p.playerId)), ...watching.map(String)]);
  for (const [id, row] of box.__rows) {
    if (!listed.has(id)) {
      row.remove();
      box.__rows.delete(id);
    }
  } // (someone who left the game)
  const fit = innerHeight - (list.getBoundingClientRect().top + scrollY) - 12;
  list.style.maxHeight = Math.max(120, Math.min(fit, (pictures ? 26 : 18) * 14)) + "px"; // (down to the bottom of the window, about a dozen players at most, then it scrolls)
}

// One list's rows, kept from one update to the next: a row only changes the part that changed and keeps its tank
// picture, so each picture is drawn once (rebuilding the list redrew every tank in one frame, a stutter mid-round)
function populateRows(box, k, rows, mine, onLab, pictures) {
  const section = box.querySelector("[data-k=" + k + "]"),
    holder = section.lastChild;
  section.style.display = rows.length ? "" : "none";
  let at = holder.firstChild;
  for (const [id, tag] of rows) {
    let row = box.__rows.get(id);
    if (row && row.__pictures !== pictures) {
      if (row === at) {
        at = at.nextSibling;
      }
      row.remove();
      row = null;
    } // (tank pictures turned on or off)
    if (!row) {
      row = document.createElement("div");
      row.style.cssText = "display:flex;align-items:center;gap:3px;padding:1px 0";
      row.innerHTML =
        '<span style="display:none;flex:none;min-width:22px;font:bold 10px Arial;color:rgb(66,93,106)"></span>' +
        (pictures ? '<tank-icon data-pid="' + esc(id) + '" data-player-id="' + esc(id) + '"></tank-icon>' : "") +
        '<span data-pid="' +
        esc(id) +
        '" style="cursor:pointer;min-width:0;flex:0 1 auto;font:12px TankTrouble,Arial;line-height:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;' +
        "color:#fff;text-shadow:-1px -1px 0 #000,1px -1px 0 #000,-1px 1px 0 #000,1px 1px 0 #000,0 0 2px #000" +
        '"></span><span></span>';
      row.__pictures = pictures;
      box.__rows.set(id, row);
    }
    const tagEl = row.firstChild,
      nameEl = row.querySelector("span[data-pid]"),
      e = staffOf(id),
      name = (e && e[1]) || "Player " + id,
      after =
        (mine.has(id) ? '<span style="flex:none;font:bold 9px Arial;color:#2f7fd6">YOU</span>' : "") +
        (onLab.has(id) && !mine.has(id)
          ? ' <span title="On Color Lab" style="font:bold 8px Arial;vertical-align:2px;margin-left:2px;padding:0 2px;border-radius:3px;color:#fff;text-shadow:none;background:#14a88a">CL</span>'
          : "") +
        gmTag(id);
    if (tagEl.textContent !== tag) {
      tagEl.textContent = tag;
      tagEl.style.display = tag ? "" : "none";
    }
    if (nameEl.textContent !== name) {
      nameEl.textContent = name;
      nameEl.title = name + ": click to see their tank";
    }
    if (row.__after !== after) {
      row.__after = after;
      row.lastChild.outerHTML = "<span>" + after + "</span>";
    }
    if (row === at) {
      at = at.nextSibling;
    } else {
      holder.insertBefore(row, at);
    } // (a tank picture moved in the page is not drawn again)
  }
}

function applyQueueOption(key) {
  const k = key === "pictures" ? "qplain" : "qtags";
  SETTINGS.hide = Object.assign({}, SETTINGS.hide, { [k]: isShown(k) });
  saveSettings();
  populateQueue();
}

// [1st] (place in the queue) or [Spec] (spectating) after each name in a new chat line, as the player is then
function applyChatTags(line) {
  const lists = readLists();
  if (!SETTINGS.on || !isShown("qtags") || !lists) {
    return;
  }
  for (const name of line.querySelectorAll(".username[data-player-id]")) {
    const id = name.getAttribute("data-player-id"),
      place = lists.queued.findIndex((p) => String(p.playerId) === id);
    let tag = "",
      colour = "rgb(192,122,0)";
    if (place >= 0) {
      tag = "[" + readOrdinal(place + 1) + "]";
    } else if (lists.watching.some((pid) => String(pid) === id)) {
      tag = "[Spec]";
      colour = "rgb(106,90,205)";
    }
    if (tag) {
      const mark = document.createElement("span");
      mark.textContent = tag;
      mark.style.cssText =
        "font:bold 12px Arial;margin:0 3px;color:" + colour + ";text-shadow:0 0 3px #fff,0 0 3px #fff";
      name.after(mark);
    }
  }
}

// A player's profile card, the game's own: opened through an invisible clickable tank picture of theirs at the name,
// the way the game's tank pictures open it. The picture is made when the pointer comes over the name, at the card's own
// size, so the tank's pictures are already loaded when the card opens (a player who isn't in the game otherwise makes
// the card stutter as it loads them). Each one is kept, and it's placed below the game's top bar so a name along the
// top opens the card beside it instead of off the top of the screen
const profileIcons = new Map();
function readProfileIcon(id) {
  let icon = profileIcons.get(id);
  if (icon) {
    return icon;
  }
  if (profileIcons.size >= 12) {
    const [oldest, old] = profileIcons.entries().next().value;
    old.remove();
    profileIcons.delete(oldest);
  }
  icon = document.createElement("tank-icon");
  icon.setAttribute("interactive", "");
  icon.setAttribute("size", "large");
  icon.setAttribute("data-player-id", id);
  icon.style.cssText = "position:fixed;left:0;top:0;opacity:0;pointer-events:none";
  document.body.appendChild(icon);
  const picture = icon.querySelector("canvas");
  if (picture) {
    picture.style.cssText = "display:block;width:1px;height:1px";
  } // (the game opens the card beside the picture, so a full-size one would put it well away from the name)
  profileIcons.set(id, icon);
  return icon;
}

function applyProfileWarm(e) {
  const name = e.target.closest("[data-pid]");
  if (name) {
    readProfileIcon(name.dataset.pid);
  }
}

// Everyone listed in the queue box is made ready one at a time between frames once the pointer comes to the box, so
// even a name clicked straight away opens smoothly
let warmQueue = [],
  warming = false;
function applyWarmList(ids) {
  warmQueue = ids.filter((id) => !profileIcons.has(id)).slice(0, 12);
  if (warmQueue.length && !warming) {
    warming = true;
    applyWarmNext();
  }
}

function applyWarmNext() {
  const id = warmQueue.shift();
  if (id === undefined) {
    warming = false;
    return;
  }
  readProfileIcon(id);
  setTimeout(() => requestIdleCallback(applyWarmNext, { timeout: 2000 }), 400);
}

// a click while that player's card is already open, or straight after the last one, is ignored: opening the card
// again redraws and re-animates it, which is what made fast clicking stutter
let lastProfile = { id: "", at: 0 };
function applyProfile(name) {
  const id = name.dataset.pid,
    card = document.getElementById("tankinfo");
  if (Date.now() - lastProfile.at < 400 || (lastProfile.id === id && card && card.offsetParent !== null)) {
    return;
  }
  lastProfile = { id, at: Date.now() };
  const at = name.getBoundingClientRect(),
    icon = readProfileIcon(id);
  icon.style.left = Math.round(at.right) + "px";
  icon.style.top = Math.round(Math.max(at.top - 10, 190)) + "px";
  const picture = icon.querySelector("canvas");
  if (picture) {
    picture.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
    applyProfileOnScreen(40);
  }
}

// The game places its card beside the tank picture, which can leave it past the window's edge for a box at the edge of
// the page, so for the next frames (the card can open a moment later) it's pulled back inside the window
function applyProfileOnScreen(frames) {
  const card = document.getElementById("tankinfo");
  if (card && card.offsetParent !== null) {
    const page = document.documentElement,
      left = parseFloat(card.style.left),
      top = parseFloat(card.style.top),
      wide = card.offsetWidth,
      tall = card.offsetHeight;
    if (!isNaN(left) && !isNaN(top)) {
      const inLeft = Math.max(scrollX + 8, Math.min(scrollX + page.clientWidth - wide - 8, left)),
        inTop = Math.max(scrollY + 8, Math.min(scrollY + page.clientHeight - tall - 8, top));
      if (inLeft !== left || inTop !== top) {
        card.style.left = inLeft + "px";
        card.style.top = inTop + "px";
      }
    }
  }
  if (frames > 1) {
    requestAnimationFrame(() => applyProfileOnScreen(frames - 1));
  }
}

export function startGameQueue() {
  setInterval(() => {
    try {
      applyQueueTick();
    } catch {}
  }, 1000);
}
