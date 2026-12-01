import { GX_ACC } from "../content/colours.js";
import { PUBLIC_BOXES } from "../content/laika-trophies.js";
import { EXT_BOXPIC } from "../content/registries.js";
import { getCustomArt } from "./custom-box-art.js";
import { loggedInIds, refreshSoon } from "./game-socket.js";
import { garageLocal } from "./garage.js";
import { SHARED, shareCall, shareMyLooks, srvOn } from "./look-sharing.js";
import { toast } from "./panel.js";
import { whenStorage } from "./storage.js";

// ---------- Community items: players' own accessories the Color Lab team approved, in the garage's Community box ----------
// They come from the server (picture and placement), so new ones appear without an update
export const COMMUNITY_PICS = {};
EXT_BOXPIC.community = {
  ramp: [
    [0, [4, 24, 24]],
    [0.35, [10, 90, 86]],
    [0.65, [32, 184, 168]],
    [0.88, [150, 236, 224]],
    [1, [255, 255, 255]],
  ],
  overlay() {},
};
// Beta Testing: Community items being tested, for beta copies only (the server only sends them to those)
EXT_BOXPIC.betatest = {
  ramp: [
    [0, [18, 6, 30]],
    [0.35, [70, 28, 120]],
    [0.65, [138, 79, 214]],
    [0.88, [214, 186, 255]],
    [1, [255, 255, 255]],
  ],
  overlay() {},
};

export function startCommunity() {
  // a beta copy's test items, saved on this computer, show straight away and offline
  try {
    applyItems(JSON.parse(localStorage.getItem("ttclBetaItems") || "[]"));
  } catch {}
  whenStorage().then(() => setTimeout(applyCommunityItems, 3000));
  setInterval(applyCommunityItems, 300000); // (new test items reach beta copies within a few minutes)
}

async function applyCommunityItems() {
  if (!srvOn()) {
    return;
  }
  const r = await shareCall({ op: "community" }).catch(() => null);
  if (!(r && r.ok && r.data)) {
    return;
  } // (the server didn't answer: a beta copy keeps the test items it saved)
  const items = r.data.items || [],
    testing = items.filter((it) => it.beta === true);
  for (const key of Object.keys(GX_ACC)) {
    if (GX_ACC[key].box === "betatest" && !testing.some((it) => it.key === key)) {
      delete GX_ACC[key];
      delete COMMUNITY_PICS[key];
    }
  } // (released to everyone, removed, or this copy's beta access taken away)
  applyItems(items);
  try {
    if (testing.length) {
      localStorage.setItem("ttclBetaItems", JSON.stringify(testing));
    } else {
      localStorage.removeItem("ttclBetaItems");
    }
  } catch {}
}

function applyItems(items) {
  for (const it of items) {
    if (!/^cm-\d+$/.test(String(it.key)) || !it.pic || !it.place) {
      continue;
    }
    GX_ACC[it.key] = {
      slot: it.slot,
      name: it.name + (it.credit ? " (by " + it.credit + ")" : ""),
      box: it.beta === true ? "betatest" : "community",
    };
    COMMUNITY_PICS[it.key] = { pic: it.pic, place: it.place };
  }
  for (const box of ["community", "betatest"]) {
    if (Object.values(GX_ACC).some((acc) => acc.box === box)) {
      PUBLIC_BOXES.add(box);
    } else {
      PUBLIC_BOXES.delete(box);
    }
  } // (a box shows once there's something in it)
}

// A Community item someone else is wearing that this copy hasn't got (a beta tester's item being tested): fetched on its
// own and drawn on their tank, but never put in this copy's garage
const seenAsked = new Set();
export function readSeenItem(key) {
  if (seenAsked.has(key) || !srvOn()) {
    return;
  }
  seenAsked.add(key);
  shareCall({ op: "cmitem", name: key })
    .then((r) => {
      const it = r && r.ok && r.data;
      if (!it || it.key !== key || !it.pic || !it.place || GX_ACC[key]) {
        return null;
      }
      GX_ACC[key] = { slot: it.slot, name: it.name, box: "betaseen" };
      COMMUNITY_PICS[key] = { pic: it.pic, place: it.place };
      return getCustomArt(key);
    })
    .then((art) => {
      if (!art) {
        return;
      }
      const ids = Object.keys(SHARED).filter((id) => {
        const look = SHARED[id] && SHARED[id].look;
        return look && look.acc && Object.values(look.acc).some((v) => String(v) === "ttcl:" + key);
      });
      if (ids.length) {
        refreshSoon(ids);
      }
    })
    .catch(() => {});
}

// an approved request's reply: the item's picture and a button to wear it (once it's in the Community box)
export function readCommunityReply(item) {
  const key = "cm-" + Number(item),
    pic = COMMUNITY_PICS[key] && String(COMMUNITY_PICS[key].pic);
  if (!item || !pic || !/^(data:image\/|https:)/.test(pic)) {
    return item
      ? '<div style="margin-top:4px;opacity:.8">It will be in the Community box within a few minutes.</div>'
      : "";
  }
  return (
    '<div style="margin-top:6px"><img src="' +
    pic.replace(/"/g, "&quot;") +
    '" alt="" style="display:block;max-width:120px;max-height:90px;margin-bottom:4px"><button class="small" data-k="wear" data-id="' +
    key +
    '">🎩 Wear it</button></div>'
  );
}

// put a Community item on your first logged-in tank's Color Lab look
export function applyCommunityWear(key) {
  const pid = loggedInIds(false)[0],
    acc = GX_ACC[key];
  if (!pid || !acc) {
    toast(pid ? "That item isn't in the Community box yet, try again in a few minutes" : "Log in to wear it", true);
    return;
  }
  garageLocal(
    pid,
    (p) => {
      p.acc = Object.assign({}, p.acc, { [acc.slot]: "ttcl:" + key });
    },
    true,
  );
  shareMyLooks(true);
  toast("🎩 Wearing " + acc.name);
}

// a picture placed on a 640 × 384 layer, the same as every accessory is drawn on a tank: its centre, size and turn
export function drawItemArt(img, place) {
  const c = document.createElement("canvas");
  c.width = 640;
  c.height = 384;
  const g = c.getContext("2d");
  g.imageSmoothingQuality = "high";
  g.translate(place.x, place.y);
  g.rotate((place.turn * Math.PI) / 180);
  g.scale(place.size, place.size);
  g.drawImage(img, -img.width / 2, -img.height / 2);
  return c;
}
