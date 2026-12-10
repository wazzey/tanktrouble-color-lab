import {
  applyLabView,
  labAdmin,
  labAlertNew,
  labAlertSeen,
  labDraw,
  labLoadAdmin,
  labOpen,
  labThreads,
} from "./lab.js";
import { releaseBox } from "./achievements.js";
import { GX_ACC, GX_PAINT } from "../content/colours.js";
import { CAN_FADE, CUSTOM_ART, CUSTOM_ICONS, SIDE_ART, SIDE_PARTS } from "../content/custom-boxes.js";
import { loadImg } from "../content/images.js";
import { MAZE_TILE } from "../content/maze-patterns.js";
import { CUSTOM_BOXES, getCustomArt } from "./custom-box-art.js";
import { shareCall, srvOn } from "./look-sharing.js";
import { SETTINGS } from "./storage.js";
import { D } from "./team-badges.js";
import { esc } from "./trophy-counting.js";

// ---------- The owner's admin, inside TankTrouble (DEV build only) ----------
// A box of its own under the Color Lab box, and a full-screen Admin window with the web admin page's tools in tabs. It works
// for a copy the server trusts as the owner's (OWNER_COPY and "Make it yours"), with that copy's key instead of the admin token.
const WEB_ADMIN = "https://ttcl-share.wazzey.workers.dev/admin";
let admData = null,
  admTab = "overview",
  admMsg = "",
  admFind = "",
  admSure = ""; // (the button waiting for a second click to confirm)

const ownerCall = (act, adm) => shareCall({ op: "owner", act, adm }).catch(() => null);
async function readSummary() {
  const r = await ownerCall("summary");
  admData = r && r.ok && r.data && !r.data.error ? r.data : { error: (r && r.data && r.data.error) || "no answer" };
}
async function applyAction(adm, done) {
  const r = await ownerCall("action", adm);
  admMsg = r && r.ok && r.data && r.data.ok ? done : "Not done: " + ((r && r.data && r.data.error) || "no answer");
  await readSummary();
  populateAdmin();
}

// ---- the box under the Color Lab box ----
function populateBox() {
  const host = document.getElementById("secondaryContent"),
    after = document.getElementById("ttclOnline");
  let box = document.getElementById("ttclAdmBox");
  if (!host || !after || !SETTINGS.on || !labAdmin) {
    if (box) {
      box.remove();
    }
    return;
  }
  if (!box || box.previousSibling !== after) {
    if (box) {
      box.remove();
    }
    box = document.createElement("div");
    box.id = "ttclAdmBox";
    box.className = "snippet";
    after.after(box);
    box.onclick = (e) => {
      const k = e.target.closest("[data-k]");
      if (k) {
        applyBoxClick(k.dataset.k);
      }
    };
  }
  const open = (labThreads || []).filter((t) => t.unread).length,
    badge = (n) =>
      n
        ? '<span style="position:absolute;top:-4px;left:50%;margin-left:5px;font:bold 10px Arial;line-height:13px;background:#e33;color:#fff;border-radius:7px;padding:0 4px">' +
          n +
          "</span>"
        : "";
  const h =
    '<div class="content" style="padding:5px 6px 7px"><div class="header" style="margin-bottom:4px">🔧 Admin</div>' +
    '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(32px,1fr));gap:4px 2px;font:15px Arial;text-align:center">' +
    [
      ["adm", "🔧", "Admin"],
      ["inbox", "📨" + badge(open), "Inbox"],
      ["alerts", "⚠️" + badge(labAlertNew), "Alerts"],
      ["cf", "☁️", "Cloud"],
      ["dc", "💬", "Discord"],
    ]
      .map(
        ([k, t, label]) =>
          '<span data-k="' +
          k +
          '" title="' +
          label +
          '" style="position:relative;min-width:0;cursor:pointer;display:flex;flex-direction:column;align-items:center;line-height:1.1"><span style="white-space:nowrap">' +
          t +
          '</span><span style="font:9px Arial;opacity:.85;margin-top:2px">' +
          label +
          "</span></span>",
      )
      .join("") +
    "</div></div>";
  if (box.__h !== h) {
    box.__h = h;
    box.innerHTML = h;
  }
}
function applyBoxClick(k) {
  if (k === "adm") {
    return adminOpen();
  }
  if (k === "cf") {
    return window.open("https://dash.cloudflare.com/", "_blank", "noopener");
  }
  if (k === "dc") {
    return window.open("https://discord.com/channels/@me", "_blank", "noopener");
  }
  labOpen();
  applyLabView(k);
  if (k === "alerts") {
    labAlertSeen();
  }
  labDraw();
  labLoadAdmin()
    .then(() => labDraw())
    .catch(() => {});
}

// ---- the Admin window ----
export function adminOpen() {
  let L = D("ttclAdm");
  if (!L) {
    L = document.createElement("div");
    L.id = "ttclAdm";
    document.body.appendChild(L);
    L.addEventListener("click", applyClick);
    L.addEventListener("input", (e) => {
      if (e.target.id === "admFind") {
        admFind = e.target.value.trim().toLowerCase();
        applyFind();
      }
    });
    ["keydown", "keyup", "keypress"].forEach((t) =>
      L.addEventListener(t, (e) => {
        if (e.key === "Escape") {
          adminClose();
        }
        e.stopPropagation();
      }),
    ); // (typing here never reaches the game)
  }
  admMsg = "Loading…";
  populateAdmin();
  readSummary().then(() => {
    admMsg = "";
    populateAdmin();
  });
}
function adminClose() {
  const L = D("ttclAdm");
  if (L) {
    L.remove();
  }
}
const TABS = [
  ["overview", "📊 Overview"],
  ["players", "👥 Players"],
  ["beta", "🧪 Beta"],
  ["moderation", "🛡 Moderation"],
  ["announce", "📢 Announce"],
];
function populateAdmin() {
  const L = D("ttclAdm");
  if (!L) {
    return;
  }
  const keep = {};
  for (const id of ["bcT", "bcB", "bcL", "bcLT", "bcH", "ann", "betaName"]) {
    if (D(id)) {
      keep[id] = D(id).value;
    }
  } // (what's being typed survives a refresh)
  let h =
    "<style>" +
    ADM_CSS +
    '</style><div class="top"><b class="ttl">🔧 Color Lab admin</b><span class="tabs">' +
    TABS.map(
      ([k, t]) => '<button data-tab="' + k + '"' + (admTab === k ? ' class="on"' : "") + ">" + t + "</button>",
    ).join("") +
    '</span><span class="right"><button data-a="inbox">📨 Inbox</button><button data-a="alerts">⚠️ Alerts</button><button data-a="refresh">↻</button><button data-a="web" title="The full admin page on the web">🌐</button><button data-a="close">✕</button></span></div>' +
    (admMsg ? '<div class="note">' + esc(admMsg) + "</div>" : "") +
    '<div class="body">';
  const d = admData;
  if (!d) {
    h += '<p class="dim">Loading…</p>';
  } else if (d.error) {
    h +=
      '<p class="bad">' +
      esc(d.error) +
      '</p><p class="dim">This copy needs to be trusted as yours on the web admin page (Make it yours), and its id listed in OWNER_COPY.</p>';
  } else {
    h += {
      overview: getOverview,
      players: getPlayers,
      beta: getBeta,
      moderation: getModeration,
      announce: getAnnounce,
    }[admTab](d);
  }
  L.innerHTML = h + "</div>";
  for (const id in keep) {
    if (D(id)) {
      D(id).value = keep[id];
    }
  }
  applyFind();
}
function applyFind() {
  const L = D("ttclAdm");
  if (!L) {
    return;
  }
  for (const tr of L.querySelectorAll("table.find tr")) {
    if (!tr.querySelector("th")) {
      tr.style.display = !admFind || tr.textContent.toLowerCase().includes(admFind) ? "" : "none";
    }
  }
}

// ---- tabs ----
const when = (t) => (t ? new Date(t).toLocaleString() : "");
const ago = (t) => {
  const m = Math.round((Date.now() - t) / 60000);
  return m < 1
    ? "just now"
    : m < 60
      ? m + " min ago"
      : m < 1440
        ? Math.round(m / 60) + " h ago"
        : Math.round(m / 1440) + " days ago";
};
const btn = (adm, label, red) =>
  "<button data-act='" +
  esc(JSON.stringify(adm)) +
  "'" +
  (red ? ' class="red"' : "") +
  ">" +
  (admSure === JSON.stringify(adm) ? "Sure? Click again" : label) +
  "</button>";
const table = (heads, rows, empty, find) =>
  rows.length
    ? '<div class="wrap"><table' +
      (find ? ' class="find"' : "") +
      "><tr>" +
      heads.map((x) => "<th>" + x + "</th>").join("") +
      "</tr>" +
      rows.map((r) => "<tr>" + r.map((c) => "<td>" + c + "</td>").join("") + "</tr>").join("") +
      "</table></div>"
    : '<p class="dim">' + empty + "</p>";
const tile = (n, label) => '<div class="tile"><b>' + esc(n) + "</b><span>" + label + "</span></div>";
const live = (p) => Date.now() - p.last < 7 * 60000;
function getStatus(p) {
  if (!live(p)) {
    return '<span class="dim">⚪ offline</span>';
  }
  const where = p.wh === "game" ? " · 🎮 game" : p.wh === "queue" ? " · ⏳ queue" : p.wh === "lobby" ? " · lobby" : "";
  return (
    (p.inv ? "👻 " : "") +
    (p.away ? "🔵 away" : p.idle ? "🟡 idle" : '<span class="ok">🟢 online</span>') +
    '<span class="dim">' +
    where +
    "</span>"
  );
}
function getOverview(d) {
  const st = d.stats || {},
    pr = d.presence || [],
    onl = pr.filter(live);
  const open = (labThreads || []).filter((t) => t.unread).length;
  return (
    '<h3>Right now</h3><div class="tiles">' +
    tile(onl.length, "copies online") +
    tile(onl.filter((p) => p.wh === "game").length, "in a game") +
    tile(onl.filter((p) => p.idle || p.away).length, "idle or away") +
    tile(open, "unread messages") +
    tile(labAlertNew, "new alerts") +
    tile((d.muted || []).filter((m) => m.n >= 3).length, "stopped from messaging") +
    '</div><h3>Usage</h3><div class="tiles">' +
    tile(st.copiesDay, "copies used today") +
    tile(st.copiesWeek, "copies this week") +
    tile(st.newDay + " / " + st.newWeek, "new copies today / week") +
    tile(st.looksDay + " / " + st.looksWeek, "looks saved today / week") +
    tile(st.proven + " (+" + st.provenWeek + ")", "proven tanks (new this week)") +
    tile(st.msgsWeek, "messages this week") +
    tile(st.reportsWeek, "reports this week") +
    tile(st.banned, "bans") +
    "</div><h3>Latest events</h3>" +
    table(
      ["When", "What", ""],
      (d.events || [])
        .slice(0, 40)
        .map((e) => ['<span class="dim">' + ago(e.at) + "</span>", esc(e.kind), esc(e.detail)]),
      "Nothing yet.",
    ) +
    "<p>" +
    btn({ op: "testlog" }, "Send a test to #logs") +
    "</p>"
  );
}
function getPlayers(d) {
  const pr = d.presence || [],
    trusted = d.trusted || [];
  const own = (p) =>
    trusted.includes(p.kh)
      ? '<span class="ok">yours</span> ' + btn({ op: "untrust", hash: p.kh }, "Untrust")
      : btn({ op: "trust", hash: p.kh }, "Make it yours");
  const beta = d.beta || [];
  const row = (p) => [
    "<code>" +
      esc(p.kh.slice(0, 10)) +
      "</code>" +
      (p.mine ? ' <span class="dim">(yours)</span>' : "") +
      (beta.includes(p.kh) ? ' <b style="color:#c9a0ff">🧪 BETA</b>' : ""),
    "v" + esc(p.ver),
    p.nowAs
      ? live(p)
        ? "<b>" + esc(p.nowAs) + "</b>"
        : '<span class="dim">' + esc(p.nowAs) + "</span>"
      : '<span class="dim">-</span>',
    esc(p.who || p.seenAs || ""),
    getStatus(p) + (p.srv ? ' <span class="dim">' + esc(p.srv) + "</span>" : ""),
    '<span class="dim">' + ago(p.last) + "</span>",
    own(p) +
      (beta.includes(p.kh)
        ? btn({ op: "unbeta", hash: p.kh }, "Take beta away", true)
        : btn({ op: "beta", hash: p.kh }, "🧪 Give beta")) +
      btn({ op: "ban", hash: p.kh }, "Ban", true),
  ];
  const users = (d.users141 && d.users141.list) || [];
  return (
    '<input id="admFind" placeholder="Find a name, player ID or copy…" value="' +
    esc(admFind) +
    '"><h3>Online now (' +
    pr.filter(live).length +
    ")</h3>" +
    table(
      ["Copy", "Version", "Playing as", "Accounts", "Status", "Seen", ""],
      pr.filter(live).map(row),
      "Nobody online.",
      true,
    ) +
    "<h3>Seen in the last 30 days</h3>" +
    table(
      ["Copy", "Version", "Last playing as", "Accounts", "Status", "Seen", ""],
      pr.filter((p) => !live(p)).map(row),
      "None.",
      true,
    ) +
    "<h3>Accounts (" +
    users.length +
    ")</h3>" +
    table(
      ["Name", "Player ID", "Version", "First seen", "Last seen"],
      users.map((u) => [
        u.name
          ? esc(u.name) + (u.guest ? ' <span class="dim">(guest)</span>' : "")
          : '<span class="dim">unknown</span>',
        "<code>" + esc(u.pid) + "</code>",
        esc(u.ver || "?"),
        '<span class="dim">' + when(u.first) + "</span>",
        '<span class="dim">' + ago(u.last) + "</span>",
      ]),
      "None yet.",
      true,
    )
  );
}
// Boxes that aren't out yet (built in DEV, or switched on from here): off, for beta copies, or for everyone
// Beta testing on a tab of its own: who has beta, and the boxes not out yet (sending one online, switching it on)
function getBeta(d) {
  const beta = d.beta || [],
    copies = (d.presence || []).filter((p) => p.mine || beta.includes(p.kh));
  return (
    "<h3>🧪 Beta copies (" +
    beta.length +
    ')</h3><p class="dim">Copies with beta access, and yours. Any other copy can be given beta on the Players tab.</p>' +
    table(
      ["Copy", "Playing as", ""],
      copies.map((p) => [
        "<code>" + esc(p.kh.slice(0, 10)) + "</code>" + (p.mine ? ' <span class="dim">(yours)</span>' : ""),
        esc(p.nowAs || p.who || "-"),
        beta.includes(p.kh)
          ? btn({ op: "unbeta", hash: p.kh }, "Take beta away", true)
          : btn({ op: "beta", hash: p.kh }, "🧪 Give beta"),
      ]),
      "None.",
    ) +
    getBetaCandidates(d) +
    "<h3>🧪 Beta players (" +
    (d.betaPlayers || []).length +
    ')</h3><p class="dim">Their copies get beta access once they prove their account on one, and keep it. Beta is only given while a copy is online. Removing a player takes it from the copies that got it through them.</p>' +
    '<p><input id="betaName" placeholder="TankTrouble name or player ID"> <button data-a="betaadd">Add to beta</button></p>' +
    table(
      ["Name", "Player ID", "Beta copies", "Added", ""],
      (d.betaPlayers || []).map((r) => [
        r.name ? esc(r.name) : '<span class="dim">unknown</span>',
        "<code>" + esc(r.pid) + "</code>",
        esc(r.copies),
        '<span class="dim">' + when(r.at) + "</span>",
        btn({ op: "betadel", pid: r.pid }, "Remove", true),
      ]),
      "Nobody yet.",
    ) +
    getBoxStates(d)
  );
}
// copies that can get beta: on 1.5.3 or newer (older ones can't receive a box sent online), not given it yet, online first
function getBetaCandidates(d) {
  const beta = d.beta || [];
  const copies = (d.presence || [])
    .filter((p) => {
      const [major, minor, patch] = String(p.ver || "")
        .split(".")
        .map(Number);
      return (
        !p.mine && !beta.includes(p.kh) && (major > 1 || (major === 1 && (minor > 5 || (minor === 5 && patch >= 3))))
      );
    })
    .sort((a, b) => live(b) - live(a) || b.last - a.last);
  return (
    "<h3>🧪 Can get beta (" +
    copies.length +
    ")</h3><p class=\"dim\">Copies already on Color Lab 1.5.3 or newer that don't have beta yet, online ones first. Older copies can't get the Pre-release box until they update.</p>" +
    table(
      ["Copy", "Playing as", "Status", "Last seen", ""],
      copies.map((p) => [
        "<code>" + esc(p.kh.slice(0, 10)) + '</code> <span class="dim">v' + esc(p.ver) + "</span>",
        esc(p.nowAs || p.who || p.seenAs || "-"),
        getStatus(p),
        '<span class="dim">' + ago(p.last) + "</span>",
        btn({ op: "beta", hash: p.kh }, "🧪 Give beta"),
      ]),
      "None on 1.5.3 yet.",
    )
  );
}
function getBoxStates(d) {
  const states = {},
    sent = {};
  for (const r of d.boxStates || []) {
    states[r.box] = r.state;
  }
  for (const r of d.onlineBoxes || []) {
    sent[r.box] = r;
  }
  const boxes = CUSTOM_BOXES.filter((b) => !b.trophies && !b.inside && (!releaseBox(b.id) || states[b.id]));
  return (
    "<h3>📦 Boxes not out yet (" +
    boxes.length +
    ')</h3><p class="dim">Boxes in this version of Color Lab that players can\'t see. 🧪 Beta shows one to beta copies only (they keep it offline), ✅ Everyone shows it to all players, Off hides it again. No update needed: copies pick it up within a minute.</p>' +
    table(
      ["Box", "Shown to", ""],
      boxes.map((b) => [
        esc(b.name) + ' <span class="dim">' + esc(b.id) + "</span>",
        states[b.id] === "live"
          ? '<span class="ok">✅ everyone</span>'
          : states[b.id] === "beta"
            ? '<b style="color:#c9a0ff">🧪 beta copies</b>'
            : '<span class="dim">nobody (only you, in DEV)</span>',
        (b.id === "testing" ? getSendButton(b.id, sent[b.id]) : "") +
          (states[b.id] === "beta" ? "" : btn({ op: "boxstate", box: b.id, state: "beta" }, "🧪 Beta")) +
          (states[b.id] === "live" ? "" : btn({ op: "boxstate", box: b.id, state: "live" }, "✅ Everyone")) +
          (states[b.id] ? btn({ op: "boxstate", box: b.id, state: "off" }, "Off", true) : ""),
      ]),
      "Every box is out.",
    )
  );
}
// ⬆ Send: shown before the box is first sent, and again only when it has changed since (or the last send stopped part way)
function getSendButton(id, sent) {
  const button = (label) => '<button data-a="send:' + esc(id) + '">' + label + "</button>";
  if (!sent) {
    return button("⬆ Send to beta");
  }
  let info = {};
  try {
    info = JSON.parse(sent.info || "{}") || {};
  } catch {}
  const status = '<span class="dim">sent ' + when(sent.at) + ", " + sent.items + " items</span> ";
  if (boxSigs[id] === undefined) {
    boxSigs[id] = null;
    readBoxSig(id).catch(() => (boxSigs[id] = ""));
  }
  if (boxSigs[id] === null) {
    return status + '<span class="dim">checking for changes…</span>';
  }
  return boxSigs[id] && boxSigs[id] === info.sig && sent.items + sent.pics === info.count
    ? status + '<span class="ok">✅ up to date</span>'
    : status + button("⬆ Send new items");
}
function getModeration(d) {
  const nm = (r) =>
    r.name ? esc(r.name) + (r.guest ? ' <span class="dim">(guest)</span>' : "") : "<code>" + esc(r.pid) + "</code>";
  return (
    '<h3>Offensive messages today</h3><p class="dim">Refused for swearing or slurs. After 3 a copy can\'t message until tomorrow; nothing else about it changes.</p>' +
    table(
      ["Copy", "Tries", "Its tanks", "Last", ""],
      (d.muted || []).map((m) => [
        "<code>" + esc(m.hash.slice(0, 10)) + "</code>",
        m.n + (m.n >= 3 ? ' <span class="bad">stopped</span>' : ""),
        esc(m.who || "none"),
        '<span class="dim">' + ago(m.at) + "</span>",
        btn({ op: "unmute", hash: m.hash }, "Let them message again"),
      ]),
      "None today.",
    ) +
    '<h3>On hold</h3><p class="dim">Stopped by the server for going after other players\' tanks: cut off until you release or ban them.</p>' +
    table(
      ["Copy", "Why", "Its tanks", "When", ""],
      (d.held || []).map((x) => [
        "<code>" + esc(x.grp.slice(0, 10)) + "</code>",
        esc(x.why),
        esc(x.who || "none"),
        '<span class="dim">' + ago(x.at) + "</span>",
        btn({ op: "release", hash: x.grp }, "Release") + btn({ op: "banheld", hash: x.grp }, "Ban", true),
      ]),
      "Nobody on hold.",
    ) +
    "<h3>Reported looks (7 days)</h3>" +
    table(
      ["Tank", "People", "Reported by", "Last", ""],
      (d.reports || []).map((r) => [
        nm(r),
        r.people,
        esc(r.by || ""),
        '<span class="dim">' + ago(r.last) + "</span>",
        btn({ op: "clearreports", pid: r.pid }, "Dismiss") + btn({ op: "ban", pid: r.pid }, "Ban sharer", true),
      ]),
      "No reports.",
    ) +
    "<h3>Hidden after reports</h3>" +
    table(
      ["Tank", "Copy", "When", ""],
      (d.hidden || []).map((r) => [
        "<code>" + esc(r.pid) + "</code>",
        "<code>" + esc(r.keyhash.slice(0, 10)) + "</code>",
        '<span class="dim">' + ago(r.at) + "</span>",
        btn({ op: "unhide", pid: r.pid }, "Allow again") + btn({ op: "ban", hash: r.keyhash }, "Ban sharer", true),
      ]),
      "Nothing hidden.",
    ) +
    '<h3>Latest shared looks</h3><input id="admFind" placeholder="Find a name, player ID or copy…" value="' +
    esc(admFind) +
    '">' +
    table(
      ["Tank", "Copy", "Proven", "Updated", ""],
      (d.looks || []).map((l) => [
        nm(l) + ' <span class="dim">' + esc(l.pid) + "</span>",
        "<code>" + esc(l.keyhash.slice(0, 10)) + "</code>",
        l.verified ? "yes" : "",
        '<span class="dim">' + ago(l.updated) + "</span>",
        btn({ op: "delete", pid: l.pid }, "Delete") +
          (l.verified ? btn({ op: "unverify", pid: l.pid }, "Unprove") : "") +
          btn({ op: "ban", pid: l.pid }, "Ban sharer", true),
      ]),
      "None.",
      true,
    ) +
    "<h3>Banned (" +
    (d.banned || []).length +
    ")</h3>" +
    table(
      ["When", "Type", "Accounts on it", "Code", ""],
      (d.banned || []).map((b) => [
        '<span class="dim">' + (b.at ? ago(b.at) : "earlier") + "</span>",
        esc(b.kind || ""),
        esc(b.who || ""),
        "<code>" + esc(b.hash.slice(0, 10)) + "</code>",
        btn({ op: "unban", hash: b.hash }, "Unban"),
      ]),
      "Nobody banned.",
    )
  );
}
function getAnnounce(d) {
  const b = d.bcast || {};
  return (
    '<h3>📢 Send an announcement</h3><p class="dim">Pops up for every Color Lab player (v1.4.1+) straight away, and players who open TankTrouble later still get it. A blank line starts a new paragraph, - starts a bullet point, **stars** make bold.</p>' +
    '<label>Title<input id="bcT" maxlength="120" value="' +
    esc(b.title || "") +
    '"></label><label>Message<textarea id="bcB" rows="6" maxlength="3000">' +
    esc(b.body || "") +
    '</textarea></label><div class="two"><label>Button link (your GitHub, tanktrouble.com or Discord)<input id="bcL" value="' +
    esc(b.link || "") +
    '"></label><label>Button text<input id="bcLT" maxlength="40" value="' +
    esc(b.ltext || "") +
    '"></label></div><label>Keep showing it for <select id="bcH">' +
    [
      ["1", "1 hour"],
      ["6", "6 hours"],
      ["24", "1 day"],
      ["72", "3 days"],
      ["168", "1 week"],
      ["0", "until I stop it"],
    ]
      .map(([v, t]) => '<option value="' + v + '"' + (v === "24" ? " selected" : "") + ">" + t + "</option>")
      .join("") +
    '</select></label><label class="chk"><input type="checkbox" id="bcZip"> Only copies installed from GitHub (for update reminders)</label><p>' +
    '<button data-a="bcast" class="big">' +
    (admSure === "bcast" ? "Sure? Click again to send to everyone" : "📢 Send to everyone") +
    '</button> <button data-a="bcstop" class="red">' +
    (admSure === "bcstop" ? "Sure? Click again" : "Stop showing it") +
    '</button></p><p class="dim">' +
    (d.bcast
      ? "Showing now: <b>" +
        esc(b.title || "(no title)") +
        "</b>, sent " +
        ago(b.at) +
        (b.until ? ", until " + when(b.until) : ", until you stop it")
      : "Nothing is showing right now.") +
    '</p><h3>Message for players still on v1.3</h3><p class="dim">Shown in their Please update pop-up.</p><textarea id="ann" rows="3">' +
    esc(d.announce ? d.announce.text : "") +
    '</textarea><p><button data-a="annsave">Save message</button> <button data-a="annclear" class="red">Clear</button></p>' +
    '<h3>Forum</h3><p class="dim">New releases are posted on the forum by themselves; this is for one published before.</p><p>' +
    btn({ op: "relpost" }, "Post the newest release on the forum") +
    "</p>"
  );
}

// ---- clicks ----
async function applyClick(e) {
  const L = D("ttclAdm");
  if (e.target === L) {
    return adminClose();
  }
  const tab = e.target.closest("[data-tab]");
  if (tab) {
    admTab = tab.dataset.tab;
    admSure = "";
    admMsg = "";
    return populateAdmin();
  }
  const act = e.target.closest("[data-act]");
  if (act) {
    const key = act.dataset.act,
      adm = JSON.parse(key);
    if (adm.op !== "testlog" && admSure !== key) {
      admSure = key;
      setTimeout(() => {
        if (admSure === key) {
          admSure = "";
          populateAdmin();
        }
      }, 4000);
      return populateAdmin();
    } // (two clicks for anything that changes something)
    admSure = "";
    act.disabled = true;
    return applyAction(adm, adm.op + " done");
  }
  const a = e.target.closest("[data-a]");
  if (!a) {
    return;
  }
  const k = a.dataset.a;
  if (k === "close") {
    return adminClose();
  }
  if (k === "web") {
    return window.open(WEB_ADMIN, "_blank", "noopener");
  }
  if (k === "refresh") {
    admMsg = "Loading…";
    populateAdmin();
    await readSummary();
    admMsg = "";
    return populateAdmin();
  }
  if (k === "inbox" || k === "alerts") {
    adminClose();
    return applyBoxClick(k);
  }
  if (k.startsWith("send:")) {
    admMsg = "Sending…";
    populateAdmin();
    admMsg = await sendOnlineBox(k.slice(5));
    await readSummary();
    return populateAdmin();
  }
  if ((k === "bcast" || k === "bcstop") && admSure !== k) {
    if (k === "bcast" && !D("bcB").value.trim()) {
      admMsg = "Write a message first";
      return populateAdmin();
    }
    admSure = k;
    return populateAdmin();
  }
  admSure = "";
  if (k === "bcast" || k === "bcstop") {
    return applyAction(
      {
        op: "bcast",
        zipOnly: D("bcZip").checked,
        title: D("bcT").value,
        body: k === "bcstop" ? "" : D("bcB").value,
        link: D("bcL").value.trim(),
        ltext: D("bcLT").value,
        hours: D("bcH").value,
      },
      k === "bcstop" ? "Stopped showing it" : "📢 Sent to everyone",
    );
  }
  if (k === "betaadd") {
    const v = D("betaName").value.trim();
    if (!v) {
      admMsg = "Type a name or player ID first";
      return populateAdmin();
    }
    return applyAction(
      /^\d{1,12}$/.test(v) ? { op: "betaadd", pid: v } : { op: "betaadd", name: v },
      v + " added to beta",
    );
  }
  if (k === "annsave" || k === "annclear") {
    return applyAction(
      { op: "announce", text: k === "annclear" ? "" : D("ann").value },
      k === "annclear" ? "Message cleared" : "Message saved",
    );
  }
}

const ADM_CSS = `#ttclAdm{position:fixed;inset:0;z-index:2147482001;background:rgba(8,10,16,.97);color:#e9edf7;font:14px/1.4 Arial,sans-serif;overflow-y:auto}
#ttclAdm .top{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 16px;background:linear-gradient(#427fff,#0014ab);box-shadow:0 3px 10px rgba(0,0,0,.5)}
#ttclAdm .ttl{font:20px TankTrouble,Arial}#ttclAdm .tabs{display:flex;gap:6px;flex-wrap:wrap}#ttclAdm .right{margin-left:auto;display:flex;gap:6px}
#ttclAdm button{cursor:pointer;background:linear-gradient(#5a5f6b,#343843);color:#fff;border:0;border-radius:6px;padding:5px 10px;font:13px Arial;margin:1px 3px 1px 0}
#ttclAdm .tabs button{background:rgba(255,255,255,.14);font-size:14px}#ttclAdm .tabs button.on{background:#fff;color:#0014ab;font-weight:bold}
#ttclAdm button.red{background:linear-gradient(#e0474f,#8f1219)}#ttclAdm button.big{font-size:15px;padding:7px 14px;background:linear-gradient(#427fff,#0014ab)}
#ttclAdm button:disabled{opacity:.5}#ttclAdm .note{padding:8px 16px;background:#1d2a44;border-bottom:1px solid #2f4a80}
#ttclAdm .body{max-width:1100px;margin:0 auto;padding:6px 16px 60px}#ttclAdm h3{font:bold 17px Arial;margin:18px 0 6px}
#ttclAdm .dim{color:#9aa3b5}#ttclAdm .ok{color:#5fd38a}#ttclAdm .bad{color:#ff7a6b}#ttclAdm code{color:#bcd0ff}
#ttclAdm .tiles{display:flex;flex-wrap:wrap;gap:8px}#ttclAdm .tile{background:#181d29;border:1px solid #2c3446;border-radius:8px;padding:8px 12px;min-width:120px}
#ttclAdm .tile b{display:block;font-size:20px}#ttclAdm .tile span{color:#9aa3b5;font-size:12px}
#ttclAdm .wrap{overflow-x:auto;border:1px solid #2c3446;border-radius:8px}#ttclAdm table{border-collapse:collapse;width:100%}
#ttclAdm th,#ttclAdm td{padding:5px 8px;border-bottom:1px solid #232a3a;text-align:left;vertical-align:top}#ttclAdm th{background:#181d29;font-weight:bold;white-space:nowrap}
#ttclAdm input,#ttclAdm textarea,#ttclAdm select{box-sizing:border-box;background:#111522;color:#eee;border:1px solid #3a4560;border-radius:6px;padding:6px 8px;font:14px Arial}
#ttclAdm #admFind{width:100%;max-width:420px;margin:8px 0 2px}#ttclAdm label{display:block;margin:8px 0}#ttclAdm label input,#ttclAdm label textarea{display:block;width:100%;margin-top:3px}
#ttclAdm label.chk input{display:inline;width:auto}#ttclAdm .two{display:flex;gap:10px}#ttclAdm .two label{flex:1}#ttclAdm textarea{width:100%}`;

export function startAdminPanel() {
  let tries = 0;
  setInterval(() => {
    try {
      populateBox();
    } catch {}
  }, 1500);
  const ask = setInterval(() => {
    if (labAdmin || !srvOn()) {
      if (labAdmin) {
        clearInterval(ask);
      }
      return;
    } // (nothing is asked until the copy is connected, so waiting costs nothing)
    if (tries++ >= 40) {
      clearInterval(ask);
      return;
    } // (the server isn't answering: the 5-minute check below tries again)
    labLoadAdmin()
      .then(() => populateBox())
      .catch(() => {});
  }, 3000);
  setInterval(
    () => {
      labLoadAdmin()
        .then(() => populateBox())
        .catch(() => {});
    },
    5 * 60 * 1000,
  ); // (unanswered messages for the box's badge)
}

// ---- sending a box online (Pre-release), for beta copies ----
// Its items and paints go as the finished pictures this copy draws: the box first (you confirm it), then the items and
// pictures a few at a time (the server takes 30 uploads a minute). Beta copies pick it up when their page loads
function canvasPng(pic) {
  if (!pic) {
    return "";
  }
  if (pic.toDataURL) {
    return pic.toDataURL("image/png");
  }
  const c = document.createElement("canvas");
  c.width = pic.naturalWidth || pic.width;
  c.height = pic.naturalHeight || pic.height;
  c.getContext("2d").drawImage(pic, 0, 0);
  return c.toDataURL("image/png");
} // (a canvas, or a picture drawn onto one)
async function readPicPng(src, width, height) {
  const img = typeof src === "string" ? await loadImg(src) : null;
  if (!img) {
    return "";
  }
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  c.getContext("2d").drawImage(img, 0, 0, width, height);
  return canvasPng(c);
}
// what sending a box uploads, and a fingerprint of it (to tell whether the box changed since it was sent)
async function readBoxParts(box) {
  const id = box.id,
    pic = await box.picFn();
  const boxPic = typeof pic === "string" ? await readPicPng(pic, 280, 280) : canvasPng(pic);
  // the boxes inside it go as groups: a copy before 1.5.4 shows all of it as the one box
  const inside = [box, ...CUSTOM_BOXES.filter((b) => b.inside === id)],
    groupOf = (b) => (b === box ? undefined : b.id.slice(id.length + 1)),
    isColour = (p) => !String(p).startsWith("p:");
  const colours = inside.flatMap((b) => (b.paints || []).filter(isColour)),
    groups = inside.slice(1).map((b) => ({ id: groupOf(b), name: b.name, colours: (b.paints || []).filter(isColour) }));
  const items = inside.flatMap((b) => Object.keys(GX_ACC).filter((key) => GX_ACC[key].box === b.id)), // (box by box, so a copy before 1.5.4 lists each set together)
    paints = inside.flatMap((b) => (b.paints || []).filter((p) => !isColour(p)).map((p) => [p.slice(2), groupOf(b)])),
    parts = [];
  for (const key of items) {
    await getCustomArt(key);
    const group = groupOf(inside.find((b) => b.id === GX_ACC[key].box));
    parts.push({
      kind: "item",
      box: id,
      item: key,
      slot: GX_ACC[key].slot,
      name: GX_ACC[key].name,
      art: canvasPng(CUSTOM_ART[key]),
      icon: canvasPng(CUSTOM_ICONS[key]) || canvasPng(CUSTOM_ART[key]),
      info: group ? { group } : undefined,
    });
  }
  for (const [key, group] of paints) {
    await getCustomArt(key);
    parts.push({
      kind: "item",
      box: id,
      item: key,
      slot: "paint",
      name: GX_PAINT[key].name,
      art: canvasPng(MAZE_TILE[key]),
      info: { avg: GX_PAINT[key].avg, can: CAN_FADE[key], group },
    });
    if (typeof SIDE_ART[key] === "string") {
      parts.push({ kind: "pic", item: key, part: "side", pic: await readPicPng(SIDE_ART[key], 400, 240) });
    }
    if (SIDE_PARTS[key]) {
      parts.push({ kind: "pic", item: key, part: "parts", pic: await readPicPng(SIDE_PARTS[key], 1600, 240) });
    }
  }
  const sig = await readSig([box.name, boxPic, colours, groups, parts]);
  for (const part of parts) {
    if (part.kind === "item") {
      part.info = { ...part.info, sig: await readSig(parts.filter((p) => p.item === part.item)) };
    }
  } // (each item with its other pictures has a fingerprint of its own too, so a send uploads only what's new or changed)
  return { boxPic, colours, groups, parts, sig };
}
async function readSig(value) {
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(value))));
  return Array.from(hash.slice(0, 8), (x) => x.toString(16).padStart(2, "0")).join("");
}
const boxSigs = {}; // box -> its fingerprint now, worked out once when the Beta tab first shows it
async function readBoxSig(id) {
  const box = CUSTOM_BOXES.find((b) => b.id === id);
  boxSigs[id] = box ? (await readBoxParts(box)).sig : "";
  if (admTab === "beta") {
    populateAdmin();
  }
}
async function sendOnlineBox(id) {
  const box = CUSTOM_BOXES.find((b) => b.id === id);
  if (!box) {
    return "Not sent: no box " + id;
  }
  const send = async (up) => {
    for (let tries = 0; tries < 4; tries++) {
      const r = await shareCall({ op: "ownerup", up }).catch(() => null);
      if (r && r.ok && r.data && r.data.ok) {
        await new Promise((done) => setTimeout(done, 1000));
        return true;
      }
      if (r && r.status !== 429) {
        admMsg = "Refused: " + ((r.data && r.data.error) || "status " + r.status);
        return false;
      }
      await new Promise((done) => setTimeout(done, r ? 20000 : 3000));
    } // (too fast for the server, or no answer while you were confirming: wait and try again)
    admMsg = "no answer from the server";
    return false;
  };
  const { boxPic, colours, groups, parts, sig } = await readBoxParts(box);
  // only the items the server doesn't have as they are now (with their other pictures)
  const onServer = {},
    sentRow = ((admData && admData.onlineBoxes) || []).find((r) => r.box === id);
  for (const pair of String((sentRow && sentRow.sigs) || "").split(",")) {
    const [key, itemSig] = pair.split(":");
    onServer[key] = itemSig;
  }
  const itemParts = parts.filter((p) => p.kind === "item"),
    changed = new Set(itemParts.filter((p) => onServer[p.item] !== p.info.sig).map((p) => p.item)),
    fresh = parts.filter((p) => changed.has(p.item));
  if (
    !(await send({
      kind: "box",
      box: id,
      name: box.name,
      pic: boxPic,
      info: { colours, groups, sig, count: parts.length },
      keep: itemParts.map((p) => p.item),
    }))
  ) {
    return "Not sent: " + admMsg;
  }
  // a few at a time: up to 16 in one upload, and about 3 MB
  let sent = 0;
  while (sent < fresh.length) {
    const list = [];
    let size = 0;
    while (sent + list.length < fresh.length && list.length < 16) {
      const next = fresh[sent + list.length],
        nextSize = (next.art || next.pic || "").length + (next.icon || "").length;
      if (list.length && size + nextSize > 3000000) {
        break;
      }
      list.push(next);
      size += nextSize;
    }
    admMsg = "Sending " + (sent + list.length) + " of " + fresh.length + "…";
    populateAdmin();
    if (!(await send({ kind: "items", list }))) {
      return "Stopped after " + sent + " of " + fresh.length + ": " + admMsg;
    }
    sent += list.length;
  }
  boxSigs[id] = sig;
  return (
    "⬆ Sent " +
    box.name +
    ": " +
    changed.size +
    " new or changed, " +
    (itemParts.length - changed.size) +
    " already there" +
    (sentRow ? "" : ". Switch it to 🧪 Beta to show it")
  );
}
