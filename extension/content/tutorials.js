// ---------- tutorial, What's new and help ----------
// New installs get the tutorial (garage or panel, then the other one if they want). People who already had Color Lab
// only get "What's new" for the things added since the version they last saw. Progress is saved (tt_tutorial), and
// the backup copy keeps it through a reinstall. The ? buttons in the panel and the garage replay any of it.
export const TUT_VER = 29,
  TUT_LABEL = "v1.5.9";
export const WHATS_NEW = [
  // [version, emoji, text] - version 1: the first v2.6 notes, version 2: added since
  [
    29,
    "🎨",
    "<b>Your own dimitrium and coin colours</b> (experimental): pick any colour for each with My colours in the Maze tab, and it's used on every Color Lab map",
  ],
  [
    29,
    "💎",
    "<b>Grabbing themed dimitriums and coins</b>: they now keep the map's colours, glow and sparkles as they fly to your tank, instead of turning back to green or gold",
  ],
  [
    29,
    "🔧",
    "<b>Fixes</b>: the Dimitrium Bone achievement counts dimitriums again, not coins, and a coin or dimitrium you grab always shows something, even when it can't fly to your tank, and Stadium's white dimitrium shows its shape",
  ],
  [
    28,
    "💎",
    "<b>Themed dimitriums and coins</b> (experimental): in the Maze tab, dimitriums and their glow can take on each map's colour, with coins in the same colour, left gold, or in a second colour picked to go with each map",
  ],
  [
    28,
    "⚡",
    "<b>Smoother games</b>: Color Lab now does far less work during rounds, so games stutter much less, round changes and picking a map mid-round no longer freeze the game, and it uses less memory the longer you play",
  ],
  [
    28,
    "💾",
    "<b>Saving</b>: game pattern paints save from the panel, the Save button no longer gets stuck on Saving..., Save switches a tank that's off back on, and a slow start can no longer lose your saved looks",
  ],
  [
    28,
    "🔧",
    "<b>Fixes</b>: importing a backup keeps the progress you've earned since, your Clutch and Casino runs stay as they are on this computer, Random in View: Real keeps parts you can't get back instead of warning, and Undo keeps a new look's name",
  ],
  [
    27,
    "🗺",
    "<b>Custom mazes</b>: player-made mazes now keep their creator's colours and the game's own bullets. Turn on \"Theme custom mazes\" (⚙ menu or the Maze tab) to have your Color Lab map cover them fully too",
  ],
  [
    27,
    "🎨",
    "<b>Map colours</b>: since TankTrouble's update, Color Lab maps looked darker than they should on normal mazes, and Standard turned white on Christmas mazes. Every map now shows in its real colours on every maze",
  ],
  [
    27,
    "🔫",
    "<b>Lasers</b>: a laser or aim line that blends into the floor is now shifted just enough lighter or darker to be seen, with no outline, and every other one shows in its owner's colour exactly. Bullet and mine edges now go by the floor as it really looks, custom mazes' tile colours included",
  ],
  [
    27,
    "📨",
    "<b>Messages</b>: messages sent as one of your accounts now show in your Messages box. They always reached the Color Lab team, they just didn't show for you",
  ],
  [
    26,
    "↶",
    "<b>Undo</b> (garage): take back your last changes, up to 30 for each tank, in View: Color Lab or Real. A Random counts as one step, and Real never takes off a paint or item you can't get back",
  ],
  [
    26,
    "🧪",
    "<b>Items still being tested</b>: when another player wears one, it now shows on their tank as it is instead of in plain colours",
  ],
  [
    26,
    "⚡",
    "<b>Look sharing</b>: if you change your look over and over, your newest look keeps reaching other players, just spaced out a little more each time, instead of pausing for up to a minute",
  ],
  [
    26,
    "🔧",
    "<b>Fixes</b>: deleting a saved look keeps the one you're wearing, a garage that can't load now closes properly instead of getting stuck, choosing Share connects straight away, quick changes in View: Real go through in order, and crash reports only come from Color Lab itself",
  ],
  [
    25,
    "🎉",
    "<b>Party</b>: now its own button next to 🎲 Random, easy to spot and showing when it's on. Your logged-in tanks get a new random look every round",
  ],
  [
    25,
    "☄️",
    "<b>Celestial Cannon</b> (Heaven box): remade as a casing over the whole barrel, from the turret to the muzzle, so it fits like the game's own items",
  ],
  [
    25,
    "🎯",
    "<b>Easier to see</b>: bullets, mines, homing missiles, aim lines and lasers get a thin edge only where their colour would be hard to see on the floor. Their colour never changes",
  ],
  [
    25,
    "⚙",
    "<b>Settings and the Maze tab</b>: each part opens on its own page with a Back button, and achievements are grouped with how many you've earned",
  ],
  [
    25,
    "🔧",
    "<b>Fixes</b>: the garage loads a tank again instead of freezing on Loading, the random item buttons say what they do, and in the queue box, players on Color Lab who show themselves online get a CL tag",
  ],
  [
    24,
    "🔧",
    "<b>Hotfix</b>: player names no longer flicker to their player number in the online list and the queue box. Small fixes behind the scenes too",
  ],
  [
    24,
    "👥",
    "<b>Queue box</b>: now one of the boxes on the right, under Message Color Lab, so it never covers the game or the ads. A compact header with the counts, tank pictures next to the names, a ⚙ to turn the pictures and chat tags on or off, and profile cards that open smoothly",
  ],
  [
    24,
    "💬",
    "<b>Chat tags</b>: in online games, [1st], [2nd]... or [Spec] after a player's name when they chat. Turn them off in the queue box's ⚙",
  ],
  [24, "🚪", "<b>Garage</b>: always opens on the folders (Original / Custom) instead of the last folder you were in"],
  [
    23,
    "👥",
    "<b>Queue box</b>: in online games, see who's queuing (1st, 2nd...) and who's spectating, beside the game. Click a name for their profile, or turn it off in ⚙ Settings",
  ],
  [
    22,
    "⚡",
    "<b>Lighter and faster</b>: switches, tabs and the ⚙ settings box open without the game stuttering, the garage no longer freezes as it finishes loading, and a Color Lab map and Laika's repainted dog are made before the round, so it starts without a hitch",
  ],
  [
    22,
    "✕",
    "<b>Take off</b> (garage): lists the items your tank is wearing, each with its own button to take it off. Item effects stays for switching versions",
  ],
  [
    22,
    "🛞",
    "<b>Backer Treads in a round</b>: the blocks move with your treads, and the Shadow, Cosmic and other style versions, Glass and Transparent show too",
  ],
  [
    22,
    "📦",
    "<b>Treads</b> (garage): a new Boxes tab with the Backer box's colours, its rainbow and the style boxes' versions",
  ],
  [
    22,
    "🖼",
    "<b>Box pictures</b>: the coloured Aviators and Moustaches show whole on the shelf, and items that sit round the turret (Headphones, Hoodie Hoods, Agent Shades...) show on a tank instead of in pieces. Items made from the game's own art (Beta Box, Hazmat suits, style boxes) now show front-on like the game's boxes, painted in their box's colours",
  ],
  [
    22,
    "🚧",
    "<b>Beta Box folder</b> (Custom): the Beta box in Shadow, Cosmic, Heavenly, Hacker, Holo, Opal Holo and Cursed, with Beta B&W",
  ],
  [
    22,
    "🧪",
    "<b>Hazmat suits</b>: the Shadow and Cosmic Hazmat now come with their hose, there are Heavenly, Hacker, Holo, Opal Holo and Cursed suits, and Item effects switches the game's hazmat hood and hose between all of them",
  ],
  [22, "🚜", "<b>Garage popups</b> close when the garage does"],
  [21, "🫧", "<b>Glass box</b>: see-through Transparent and Glass paints, plus Blue, Green, Pink and Smoke Glass"],
  [
    21,
    "✨",
    "<b>Item effects</b> (garage): switch the item you're wearing to Glass, Transparent or its other versions, and back to the original",
  ],
  [
    21,
    "💚",
    "<b>Backer items</b>: the Backer Treads, Eye Mask, Skull and K in 9 colours and a rainbow (new <b>Backer</b> box), and in 38 Color Lab paints (in each paint's own box)",
  ],
  [
    21,
    "🛞",
    "<b>Treads</b> (garage): the Backer Treads in one colour or two-tone, from TankTrouble's paints (Onyx, Gold, the camos...), Color Lab's paints or any colour, and they show on your treads in a round",
  ],
  [
    21,
    "🌙",
    "<b>Light or dark</b> (Maze tab): the map you picked has its own button to switch it between light and dark",
  ],
  [
    21,
    "💥",
    "<b>Frag bombs</b>: show on themed weapon crates, and take your bullet colour when coloured bullets are on",
  ],
  [
    21,
    "🪶",
    "<b>Lite mode</b> (⚙ Settings > Show on the page): hide Color Lab's boxes in the lobby and its part of the game's settings box, one by one or all at once",
  ],
  [20, "🧊", "<b>No more freezes</b>: the game no longer freezes when a mine is placed on some maps"],
  [20, "💣", "<b>Mines and missiles</b>: in their owner's turret colour, lightened just enough to see on dark maps"],
  [20, "⭐", "<b>TTOC star signs</b>: a Stars version of every TTOC sign, plus Galaxy Sparkles and Two-Tone"],
  [20, "📰", "<b>News posts</b>: readable again with page themes on"],
  [20, "🔄", "<b>Faster updates</b>: a new version applies as soon as you close TankTrouble"],
  [
    1,
    "🚜",
    "<b>Garage</b>: 🎲 random look, ⏻ on / off and ? help next to Real / Color Lab · <b>Color Lab</b> never saves to your account (use <b>Real</b> for real changes)",
  ],
  [1, "🔍", "<b>Find in garage</b> scrolls through everything, grouped by box; ☆ stars favourites"],
  [1, "📦", "<b>New boxes</b>: Heaven, Racing, Graffiti, Sakura and Eyewear"],
  [1, "🎭", "<b>Masks</b>: Jester, Demon and Phantom (Shadow), Hacker (Code Rain), Oni, Kitsune and Samurai (Sakura)"],
  [1, "🧩", "<b>Pattern in-maze</b>: pattern paints can show in the maze too"],
  [
    1,
    "⚙",
    "<b>Settings</b>: hide buttons you don't use, your race number, backups (⬇ Export / ⬆ Import), and the ? help with this tutorial",
  ],
  [
    2,
    "📦",
    "<b>10 more boxes</b>: Deep Sea, Sweet Shop, Arcade, Safari, Steampunk, Kingdom, Wild West, Tropical, Mech and Casino - new paints, hats, back items and auras",
  ],
  [
    2,
    "🚜",
    "<b>Garage</b>: buttons change only the tank that's open · 🎲 rolls straight away (⚙ sets what) · scroll boxes and items with the <b>mouse wheel</b> · Real changes now show for other players straight away",
  ],
  [
    2,
    "⚡",
    "<b>Faster</b>: the garage opens straight away and pictures load from your browser, so no more stutter or Halloween paint while loading",
  ],
  [
    2,
    "🎨",
    "<b>Paints</b> now look right on tank pictures, with their own side views, and spray cans show more of each design",
  ],
  [
    2,
    "🏁",
    "<b>Cartoon masks and helmets</b>, race helmets with the visor up, race numbers on a chain, and Sakura Petal Pile / Drift",
  ],
  [2, "🔎", "<b>Swatches</b> has a search box and an All / Color Lab / Game menu, like Find in garage"],
  [
    2,
    "🗺",
    "<b>Map themes</b> (new 🗺 Maze tab): 14 maps (Deep Sea, Arcade, Sweet Shop, Racing, Sakura, Safari, Steampunk, Kingdom, Wild West, Tropical, Mech, Casino, Graffiti and Standard), each in ☀ light or 🌙 dark, with crate boxes or 🎁 themed crates (the weapon always shown) - one map, random each round or take turns (only on your screen)",
  ],
  [
    2,
    "🪶",
    "<b>Lighter</b>: switch off Color Lab boxes you don't use (⚙ Settings), boxes only load when you open them, and pictures are files read from your PC",
  ],
  [
    2,
    "🔫",
    "<b>Bullet skins</b>: every tank's bullets in its turret colours, your own bullet skin on any map, and mines in their owner's turret pattern",
  ],
  [
    3,
    "🏆",
    "<b>38 hidden achievements</b> (new 🏆 tab): lifetime ones up to 100,000 kills, moments in a round (3 kills with one laser, Boomerang, Bodyguard...) and silly ones (Night Owl, Twinsies, Map Tourist). Each unlocks its own item in the <b>Hall of Fame</b> box; ones you haven't earned stay ???",
  ],
  [
    3,
    "🥷",
    "<b>Shinobi box</b>: ninja hood, straw kasa, crossed katanas, war fan, clan banner, shuriken plate, smoke-bomb aura and 5 old-Japan paints",
  ],
  [
    3,
    "🕴",
    "<b>Agent box</b>: silk ties in 4 colours, barcode decals (turret, barrel, front - plain or hazard yellow), agent shades, earpiece, briefcase, sniper rifle, laser-grid aura and 14 suit paints",
  ],
  [3, "🗺", "<b>2 more maps</b>: Shinobi and Agent (light and dark), with their own themed crates"],
  [
    3,
    "🐕",
    "<b>Laika dresses for the map</b>: on a Color Lab map she wears its paints and hat (🗺 Maze tab), and 🧪 her robot dog can be repainted too (experimental) - hand-painted for all 15 themes (sheriff hat, crown, cap, headband and shades included). Pick one look for her or let her follow the map",
  ],
  [
    4,
    "🗺",
    "<b>75 maps</b> (🗺 Maze tab): 61 new ones, from Arctic, Volcano and Jungle to Code Rain, Heaven and Galaxy, plus 29 spy-themed trips round the world (Paris, Marrakesh, Bangkok, Hokkaido, Dubai, Berlin, the Alps and more). <b>Random</b> shuffles them so you don't see the same map twice in a row, and 🎲 <b>Mix</b> picks light or dark each round",
  ],
  [
    4,
    "🔫",
    "<b>Every map has its own bullets</b> (casino chips, gold, beach balls...) and the multi-coloured ones spin, flipping on every bounce. Switch <b>Themed bullets</b> off for plain ones that stay easy to see on dark maps",
  ],
  [
    4,
    "🐕",
    "<b>Laika has her own colours on every map</b> and changes between rounds, so you never see her switch. Her glowing eye matches the map too (green on Code Rain)",
  ],
  [
    4,
    "🎁",
    "<b>Themed crates</b> on every map, aim lines and lasers that stay visible on dark floors, and floor decorations that can't be mistaken for bullets",
  ],
  [
    4,
    "📦",
    "<b>Garage folders</b>: Original (the game's boxes) and Custom, sorted by genre (Achievements, Fantasy, Sci-Fi & Tech, Street & Style, Fun & Games, Nature) with a ← Back button. Every box has its own picture",
  ],
  [
    4,
    "🕶",
    "<b>Redrawn items</b>: the whole Eyewear box, the Graffiti bandanas and the Safari hat and binoculars now sit properly on the tank, plus 2 new square Sakura glasses. Items that didn't fit (spiked mine, katanas, spectral ghost) are refitted and the Racing exhaust is redrawn",
  ],
  [
    4,
    "🏆",
    "<b>The hardest achievements now give a paint too</b>, and there are 3 new hard ones: Six-Bounce Wonder, Ace and Iron Wall",
  ],
  [
    5,
    "📦",
    "<b>2 new boxes</b>: <b>Cursed Seal</b> (talismans, prayer beads, a sealed blade, a watching eye, a violet flame aura and 5 dark paints) and <b>Streetwear</b> (headphones, beanies, hanging sneakers, a gold chain, a boombox, a hoodie hood and 5 street paints)",
  ],
  [
    5,
    "🖌",
    "<b>Over 60 items redrawn</b> to sit properly on the tank: the Achievements and Galaxy rewards and the items in Deep Sea, Sweet Shop, Arcade, Safari, Steampunk, Kingdom, Wild West, Tropical, Mech, Casino, Shadow and Code Rain",
  ],
  [
    5,
    "🎨",
    "<b>Colour versions</b> of hats, banners, visors, surfboards and more, plus 15 beanies and 10 pairs of sneakers",
  ],
  [
    5,
    "🔧",
    "Your look now shows straight after logging in, and earning several achievements at once shows one message instead of a pile of pop-ups",
  ],
  [
    6,
    "🔧",
    "<b>Fixed</b>: a patterned tank could turn plain white in the maze after a few rounds (mines, missiles and bullet skins too)",
  ],
  [6, "🚀", "<b>Fixed</b>: homing missiles turn to face where they fly again, and yours now carry your turret pattern"],
  [
    7,
    "🔗",
    "<b>Look sharing</b>: Color Lab users now see each other's looks, in the lobby, the garage and the maze. When someone saves a new look it pops in straight away",
  ],
  [
    7,
    "🔫",
    "Your bullets (🗺 Maze > <b>Your bullets</b>) are shared too, so Color Lab users see the bullets you picked",
  ],
  [
    7,
    "👤",
    "Click a tank with a Color Lab look: its profile has a <b>Real / Color Lab</b> switch, so you can see its real look too",
  ],
  [
    7,
    "🎨",
    "<b>Page themes</b> (🗺 Maze tab): the TankTrouble page, buttons and lobby in a map's colours. Match the map, keep one, or get a new one every day, plus 🎃 Halloween, 🎄 Christmas and 🐣 Easter",
  ],
  [7, "🔔", "Color Lab now tells you when a new version is out, with what's new and how to update"],
  [
    7,
    "⚙",
    "Only your tank's player ID and look are shared. <b>Share my look</b> and <b>See other players' looks</b> can be switched off in ⚙ Settings > Look sharing",
  ],
  [
    8,
    "🎨",
    "<b>Page themes</b> now cover every page: the header tabs, forum, news and shop, with the game's buttons, popups and the add-tank ➕ in the same colours. Every theme's writing is checked so it stays easy to read",
  ],
  [
    8,
    "🌙",
    "Forum <b>Dark</b> keeps the page theme and only darkens the threads and replies, and what you type in the forum is readable in every mode",
  ],
  [8, "💣", "Mine shrapnel, and mines from black or white turrets, now show up on dark maps"],
  [
    8,
    "🛡",
    "<b>Look sharing</b> is protected: a copy of Color Lab can only share a few new tanks a day, so nobody can paint other players' tanks",
  ],
  [
    9,
    "🛡",
    "<b>Prove your tank is yours</b>: looks are only shared for tanks their owner has proven, so nobody can put a fake look on someone else. Color Lab asks once; it takes about a second per tank",
  ],
  [
    10,
    "📨",
    "<b>Feedback &amp; reports</b> (⚙ Settings): send the Color Lab team a message, with a screenshot if you like. Replies show up right there, and you get a heads-up when one arrives. A tank's profile has ✉ Tell us too",
  ],
  [
    9,
    "⚑",
    "<b>Report</b>: a look someone shared can be reported from the tank's profile, next to the Real / Color Lab switch",
  ],
  [
    11,
    "🟢",
    "<b>Who's online</b>: a Color Lab box in the lobby shows how many Color Lab players are online. Names show unless you turn off <b>Show me as online</b> (and <b>Show which server I'm on</b>) in ⚙ Settings > Look sharing. Anyone who turns it off only counts as hidden",
  ],
  [
    11,
    "💬",
    "<b>Message Color Lab</b>: a box on the right, laid out like the game's message laboratory. Write to the Color Lab team, add up to 3 screenshots and read the replies",
  ],
  [
    11,
    "⚙",
    "<b>Color Lab in the game's settings box</b> (top right): on / off, sharing, going offline, your page theme, map, Laika and bullets picked from pictures, plus the version, update notes and a check for updates",
  ],
  [
    11,
    "🔌",
    "<b>Go offline</b>: one switch stops Color Lab contacting its server at all, so nothing is shared and the online list is off, until you switch it back on",
  ],
  [
    11,
    "🔄",
    "<b>Refresh my tanks</b> (⚙ Settings) now redraws just the tanks logged in on this browser and checks they're shared. Shift-click for every custom tank",
  ],
  [11, "🔧", "Look sharing: a tank is proven once, and the reason now shows if sharing is blocked"],
  [
    11,
    "👁",
    "<b>Easier to see on every map</b>: mines, homing missiles, lasers and aim lines whose colour is too close to the floor (like a black turret on a dark map) get a colour that stands out, and bullets get an edge where they would blend in. Picking a bullet colour that's hard to see shows a warning",
  ],
  [
    11,
    "⚡",
    "Faster page loading, bigger arrows on sections you can open and close, labels on the map options and tab names in the panel",
  ],
  [
    13,
    "💾",
    "<b>Looks</b>: the 💾 Looks button in the garage switches between your saved looks in one click, and <b>+ New look</b> starts another",
  ],
  [
    13,
    "✅",
    "<b>Saving</b> is clearer: Save shows <b>✓ Saved</b> until you change something, and the same look can't be saved twice as a preset",
  ],
  [13, "🌙", "<b>Dark</b> page theme for the site, forum, news and shop"],
  [13, "🏆", "<b>Achievements</b> aren't secret any more: every name and goal shows, and some goals are fairer"],
  [
    13,
    "🟢",
    "<b>Online list</b>: shows who's idle and whether they're in the lobby, a queue or a game. Away or idle for 15+ minutes counts as offline",
  ],
  [13, "🕶", "<b>Incognito windows</b>: Color Lab still works there, but stays offline"],
  [13, "🔧", "<b>Fixed</b>: the Streetwear sneakers, boombox and hood are easy to see in the garage"],
  [12, "📢", "<b>Announcements</b>: news from the Color Lab team now pops up the moment it's sent"],
  [
    12,
    "🔧",
    "The update pop-up's notes are easier to read, and its download button only ever leads to Color Lab's own GitHub page",
  ],
  [12, "🔧", "<b>Fixed</b>: spaces can be typed in the Message Color Lab box again"],
  [
    14,
    "🏆",
    "<b>Achievement pop-ups</b> can be switched off in ⚙ Settings > Achievements. Achievements still unlock and show as new in the 🏆 tab",
  ],
  [
    14,
    "🟢",
    "<b>Online list</b>: a local game against Laika now shows as the lobby, and an account playing on two copies shows once",
  ],
  [14, "🏅", "<b>Fairer Hall of Fame</b>: only online rounds count, as intended"],
  [
    14,
    "🔓",
    "<b>Open source</b>: Color Lab and its server are on GitHub for anyone to read, with a clearer privacy policy",
  ],
  [
    15,
    "☁",
    "<b>Backup</b>: your saved looks and achievements are kept for your account, so they come back on any computer you log in on. ⚙ Settings > Backup",
  ],
  [
    15,
    "🔑",
    "<b>Your account's own key</b>: Color Lab now uses one key for each account, made on your computer from your account's details. If the account has messaged the TankTrouble laboratory, a new browser picks up your looks and messages by itself, with no proving",
  ],
  [
    15,
    "📨",
    "<b>Messages</b> follow the account you send them as, on any computer. With two accounts logged in, pick which one sends",
  ],
  [
    15,
    "👮",
    "<b>Staff tags</b>: TankTrouble moderators and developers have a GM or DEV tag next to their name in the Color Lab box, and 👮 lists any in games on your server",
  ],
  [
    15,
    "🟢",
    "<b>Color Lab box</b>: see how long someone has been idle, and when players who show themselves were last on in the past day",
  ],
  [15, "📋", "<b>Copy my support ID</b> in ⚙ Settings > Look sharing helps the Color Lab team find your copy"],
  [
    16,
    "🔒",
    "<b>Your choice first</b>: nothing about you goes to Color Lab's server until you pick <b>Share</b> or <b>Keep it local</b>. The privacy policy is in ⚙ Settings",
  ],
  [16, "🔌", "<b>Logging out</b> of a tank shows you as offline straight away"],
  [
    16,
    "🛡",
    "<b>Safer messages and proofs</b>: someone else's message can no longer show up as yours, and blocking your proof is much harder",
  ],
  [16, "🏷", "<b>Badges</b> sit neatly under names on the forum, and your own tank in the garage no longer wears one"],
  [
    17,
    "🖤",
    "<b>Beta B&W box</b>: the Beta box in black and white, with black sticking plasters, in the Fun & Games folder",
  ],
  [
    17,
    "⚡",
    "<b>Performance mode</b> (⚙ menu or 🗺 Maze tab): fewer map effects in a round, with plain crates and bullets. <b>On + game's maps</b> also switches to the game's own maps",
  ],
  [
    17,
    "🧹",
    "<b>Plain maps</b> (⚙ menu or 🗺 Maze tab): map floors and walls in their colours only, with no cracks, patterns or decorations",
  ],
  [
    17,
    "🚀",
    "<b>Smoother</b>: the ⚙ menu opens and closes smoothly, and Settings and the colour panel open without a stall",
  ],
  [17, "🧱", "<b>Clearer corners</b>: no more rivet dots where walls meet, so ricochets are easier to read"],
  [17, "🗺", "<b>Lobby maze</b> no longer flashes white before your page theme comes back"],
  [17, "🏆", "<b>Color Lab achievements</b> show in your tank's achievements again"],
  [
    17,
    "🧢",
    "<b>Cleaner item pictures</b>: items in every box show on their own like the game's, with no bits of the tank",
  ],
  [
    17,
    "🎨",
    "<b>Textured paints in the maze</b>: the game's pattern paints (Onyx, Gold, Rainbow, the camos and more) keep their texture on your tank in a round, with art from Textured Tanks by Kamarov",
  ],
  [
    17,
    "🖌",
    "<b>Matte colours</b>: a pattern paint shown as one colour (like in Performance mode) takes its matte can from the box, e.g. hot pink for Rainbow",
  ],
  [
    17,
    "🔍",
    "<b>Find in garage</b>: the game's pattern paints now go on your Color Lab look, not your real tank, and show their pictures and names (e.g. Onyx and Onyx matte)",
  ],
  [
    17,
    "🔁",
    "<b>Color Lab view</b>: the garage's All is now called Color Lab, and your tank's card keeps its Real / Color Lab switch",
  ],
  [18, "⭐", "<b>Favourite maps</b>: click the ☆ on a map (🗺 Maze tab or ⚙ menu) to ★ it, and starred maps come first"],
  [
    18,
    "💥",
    "<b>Other players' custom bullets</b> can be switched off (🗺 Maze tab > Everyone's bullets). Yours still show to them",
  ],
  [
    18,
    "🎨",
    "<b>Hex box in the garage</b>: under 🔍 Find in garage, type any colour or click the circle to pick one, then T, B or Tr",
  ],
  [
    18,
    "⚙",
    "<b>Game's settings box</b>: everyone's bullets, other players' bullets, any colour or paint for your bullets, and Patterns in maze",
  ],
  [
    18,
    "❓",
    "<b>? help on every tab</b>: Maze, Awards and Settings have their own, and ▶ Tutorial tours just that tab",
  ],
  [18, "🦴", "<b>Fixed</b>: a stray blue bone no longer shows in a corner of the map"],
  [18, "🔤", "<b>Fixed</b>: long map names in the 🗺 Maze tab wrap instead of being cut off"],
  [18, "🪟", "<b>Fixed</b>: the game's writing no longer shows through the panel"],
  [18, "🔢", "<b>Fixed</b>: the version shows in the ⚙ box when Color Lab is offline, and in Settings > About"],
  [18, "⬇", "<b>Please update</b> now opens the Chrome Web Store"],
  [
    19,
    "🏳",
    "<b>Teams</b> (🏳 Teams in the game's ⚙ box, or the 💾 Saved tab): make a team and share its code, or 📨 invite players by name (players on Color Lab right now are suggested as you type), up to 4 tanks. When teammates play together they wear the team's colour, on the whole tank or just the turret, each in a shade they pick. The owner can ⏸ pause the team without losing it, and every change shows for everyone at once",
  ],
  [19, "🎨", "<b>No two teams alike</b>: a team whose colour is already taken in that game wears its backup colour"],
  [
    19,
    "🕶",
    "<b>Eyewear box</b>: Ski Goggles in black, blue and red with softer reflections, the Cyber Visor in black, red, gold and rainbow, the game's Silver Aviators in six colours, its classic Eye Mask with red, blue, green or purple eyes or in white, and Night-Vision Goggles and 3D Glasses that sit properly on the tank",
  ],
  [
    19,
    "👨",
    "<b>Moustaches</b> (🕶 Eyewear box): the Rainbow box's moustache in black, ginger, blonde, grey and rainbow",
  ],
  [
    19,
    "🎩",
    "<b>Hats fit better</b>: the Nightcap, Astronaut Helmet, Straw Hats and Cowboy Hats sit on the dome like they're worn",
  ],
  [
    19,
    "🚀",
    "<b>Missiles and mines</b> keep their turret's colour on every map, only a shade lighter or darker when it would blend into the floor",
  ],
  [
    19,
    "🛡",
    "<b>Rare things are safe</b>: Color Lab never takes a paint or item off your real tank if your garage can't give it back, whether from 🎲, Find in garage, the garage itself or proving your tank",
  ],
  [
    19,
    "🎖",
    "<b>TTOC boxes</b> (🎖 TTOC folder): every TTOC 18 to 26 Sign in 13 themes, from Frozen and Inferno to Sakura and Desert, each with its own falling particles",
  ],
  [
    19,
    "🎨",
    "<b>New colours</b> for the Boomerang, Candy Cane, Lucky Dice, Heater Shield, Clan Banner, Crossed Katanas, Safari Hat and Hoodie Hood",
  ],
  [
    19,
    "🟢",
    "<b>Online list</b>: players who switch Color Lab off, remove it or close their browser show as offline within seconds, and leave the list after a day instead of a week",
  ],
  [
    19,
    "🔄",
    "<b>Your looks everywhere</b>: a tank logged in on another copy of Color Lab shows its owner's latest shared look",
  ],
  [19, "🧹", "<b>Fixed</b>: team colours no longer stay on tanks in the lobby after a game"],
  [
    17,
    "✨",
    "<b>Cleaner maps</b>: light smoke on dark maps, no specks round the maze and no lines between floor tiles",
  ],
];
// What a brand-new user sees (instead of every older version's notes): what Color Lab has, in short
export const V1_OVERVIEW = [
  [
    0,
    "🎨",
    "<b>Colour panel</b> (<kbd>Alt+C</kbd>): paint any tank's turret, base and treads with any colour or pattern paint, try on any item, and save looks with presets",
  ],
  [
    0,
    "🏠",
    "<b>Garage</b>: <b>Color Lab</b> shows every paint and item plus Color Lab's boxes in folders; <b>Real</b> is your normal garage. Your Color Lab look never changes your real one: only Color Lab users see it",
  ],
  [
    0,
    "🎨",
    "<b>Page themes</b> (🗺 Maze tab): the TankTrouble page, its buttons and the lobby in a map's colours, or a new theme every day",
  ],
  [
    0,
    "🔗",
    "<b>Look sharing</b>: other Color Lab users see your look, and you see theirs, live. Click a tank for its <b>Real / Color Lab</b> switch. Turn it off in ⚙ Settings",
  ],
  [
    0,
    "📦",
    "<b>Over 25 Color Lab boxes</b> of paints and items, including the new <b>Cursed Seal</b> and <b>Streetwear</b> boxes",
  ],
  [0, "🗺", "<b>75 map themes</b> (🗺 tab) with matching bullets and crates, and Laika dressed for the map"],
  [
    0,
    "🟢",
    "<b>Who's online</b>: see how many Color Lab players are online. Names show unless you turn it off (⚙ Settings > Look sharing)",
  ],
  [0, "💬", "<b>Message Color Lab</b>: write to the team from a box on the right of the lobby"],
  [0, "🏆", "<b>Hidden achievements</b> (🏆 tab) that unlock extra items and paints"],
  [0, "💾", "<b>Backups</b>: Settings > Export keeps a copy of all your looks"],
];
const TUT_CSS = `#ttcl-tut{position:fixed;inset:0;z-index:2147483600;pointer-events:none;font:13px/1.45 Arial,sans-serif;color:#fff}
#ttcl-tut .spot{position:fixed;border:3px solid #427fff;border-radius:10px;box-shadow:0 0 0 9999px rgba(0,0,0,.55),0 0 0 2px #fff,0 0 22px #427fff;transition:all .25s;pointer-events:none}
#ttcl-tut .dim{position:fixed;inset:0;background:rgba(0,0,0,.55);pointer-events:auto}
#ttcl-tut .card{position:fixed;width:320px;max-width:calc(100vw - 24px);box-sizing:border-box;background:rgba(0,0,0,.92);border:3px solid #427fff;border-radius:12px;overflow:hidden;box-shadow:0 18px 50px rgba(0,0,0,.6);pointer-events:auto;transition:top .25s,left .25s}
#ttcl-tut .card{max-height:calc(100vh - 24px);overflow-y:auto!important;overscroll-behavior:contain}
#ttcl-tut .card>*:not(h3){margin-left:14px;margin-right:14px}
#ttcl-tut h3{margin:0 0 10px;padding:7px 14px 6px;font:normal 20px TankTrouble,Arial,sans-serif;color:#fff;background:linear-gradient(#427fff,#0014ab);text-shadow:0 2px 0 rgba(0,0,0,.35)}
#ttcl-tut p{margin-top:0;margin-bottom:8px}#ttcl-tut ul{margin-top:0;margin-bottom:8px;padding:0;list-style:none}#ttcl-tut li{display:flex;gap:8px;margin:5px 0}#ttcl-tut .md li{display:list-item;margin:3px 0}#ttcl-tut .md b{display:inline}
#ttcl-tut b{color:#9db8ff}
#ttcl-tut kbd{display:inline-block;font:bold 11px Arial;color:#fff;background:#2a2f3d;border:1px solid #4a5268;border-bottom-width:2px;border-radius:4px;padding:0 5px}
#ttcl-tut .btns{display:flex;gap:7px;flex-wrap:wrap;justify-content:flex-end;margin-top:8px;margin-bottom:12px}
#ttcl-tut button{font:15px TankTrouble,Arial,sans-serif;line-height:28px;border:none;border-radius:5px;padding:0 12px;cursor:pointer;color:#fff;background:linear-gradient(#427fff,#0014ab);box-shadow:0 3px 4px rgba(0,0,0,.5)}
#ttcl-tut button:hover{filter:brightness(1.12)}#ttcl-tut button:active{box-shadow:0 1px 4px rgba(0,0,0,.5);transform:translateY(2px)}
#ttcl-tut button.alt{background:linear-gradient(#8a8a8a,#3a3a3a)}#ttcl-tut button.go{background:linear-gradient(#3ddc4a,#0d7a1a)}
#ttcl-tut button.big{flex:1 1 100%;padding:7px 12px;font-size:17px;line-height:20px;text-align:left}
#ttcl-tut button.big small{font:12px Arial,sans-serif;color:#dfe6ff}
#ttcl-tut .n{position:absolute;right:12px;top:10px;margin:0!important;font:13px TankTrouble,Arial,sans-serif;color:#dfe6ff}`;
export function tutLayer() {
  let L = document.getElementById("ttcl-tut");
  if (L) {
    L.remove();
  }
  L = document.createElement("div");
  L.id = "ttcl-tut";
  L.innerHTML = "<style>" + TUT_CSS + "</style>";
  document.body.appendChild(L);
  L.addEventListener("keydown", (e) => e.stopPropagation(), true);
  return L;
}
export function tutCard(L, html, buttons, dim) {
  // a card in the middle of the screen
  if (dim) {
    const d = document.createElement("div");
    d.className = "dim";
    L.appendChild(d);
  }
  const c = document.createElement("div");
  c.className = "card";
  c.innerHTML = html;
  L.appendChild(c);
  const bs = document.createElement("div");
  bs.className = "btns";
  c.appendChild(bs);
  for (const [txt, cls, fn] of buttons) {
    const b = document.createElement("button");
    b.className = cls || "";
    b.innerHTML = txt;
    b.onclick = () => fn();
    bs.appendChild(b);
  }
  c.style.left = Math.max(12, (innerWidth - c.offsetWidth) / 2) + "px";
  c.style.top = Math.max(12, (innerHeight - c.offsetHeight) / 2) + "px";
  return c;
}
