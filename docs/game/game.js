(() => {
  "use strict";
  const { T, FOES, SOLID, start, step, again, at } = GAME;
  const $ = (s) => document.querySelector(s), screen = $("#screen"), g = screen.getContext("2d"), panel = $("#panel"), live = $("#live");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pick = (a) => a[Math.floor(Math.random() * a.length)], rnd = (a, b) => a + Math.random() * (b - a);

  const STORY = [
    ["letter", "A royal letter sealed in wax arrived for Mr. Finn,\nA rather fancy envelope with velvet tucked within.", "Bump the letter blocks from below. Bounce on Mr. Flynn’s moustached boxes."],
    ["beach", "By Koonya Beach, beneath the waves, a legend is asleep,\nThe Great Mysterious Sea Sausage, hidden in the deep!", "Some planks fall when you stand on them, so keep moving."],
    ["dive", "So Finn put on a diving suit and plunged into the blue,\nWhile sparkling schools of silver fish around his flippers flew.", "Tap jump again and again to swim up. Puffers, jellyfish and urchins sting!"],
    ["caves", "He followed Finn through coral reefs and caverns glowing bright,\nUntil they reached the ocean floor, and saw a wondrous sight.", "Finn’s boots make him float. Hold jump to go higher."],
    ["snatch", "Before he could protect the beast, mean Flynn swam bursting through,\nTo snatch the precious, ancient prize and steal the glory, too.", "Toss Flynn a breakfast snag, then bounce on his head while he’s eating."],
  ];
  const ENDING = [
    ["toss", "But Finn tossed out a breakfast snag he’d brought from up on land,\nWhich Flynn caught most triumphantly with a greedy, grabbing hand!"],
    ["show", "“We cannot touch this little beast,” Finn whispered on the sand,\n“For eco-conservation, we must stick to snags on land!”"],
    ["scream", "Flynn shook his fists into the wind and screamed: BOFFINGTONNnnnn!"],
    ["feast", "The End?"],
  ];

  // ---------------------------------------------------------------- saved things
  const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage blocked */ } } };
  const save = store.get("finn-game", { pearls: {}, best: {}, done: 0, sfx: true });
  let musicOn = true; try { musicOn = localStorage.getItem("music") !== "off"; } catch { /* storage blocked */ }

  // ---------------------------------------------------------------- pictures
  const pics = {}, load = (name) => new Promise((ok) => { const i = new Image(); i.onload = i.onerror = () => ok(); i.src = name + ".png"; pics[name] = i; });
  const spr = (name, x, y, flip, squash) => {
    const a = ATLAS[name]; if (!a) return;
    x = Math.round(x); y = Math.round(y);
    if (flip || squash) {
      g.save(); g.translate(x + a[2] / 2, y + a[3]); g.scale(flip ? -1 : 1, squash || 1); g.drawImage(pics.art, a[0], a[1], a[2], a[3], -a[2] / 2, -a[3], a[2], a[3]); g.restore();
    } else g.drawImage(pics.art, a[0], a[1], a[2], a[3], x, y, a[2], a[3]);
  };

  // ---------------------------------------------------------------- sound
  let ac = null;
  const wake = () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== "running") ac.resume(); } catch { /* no sound */ } };
  function tone(f0, f1, len, type = "square", vol = 0.06, wait = 0) {
    if (!ac || !save.sfx) return;
    const t = ac.currentTime + wait, o = ac.createOscillator(), v = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len);
    v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.0005, t + len); o.connect(v).connect(ac.destination); o.start(t); o.stop(t + len + 0.02);
  }
  let hiss = null;
  function noise(len, vol = 0.08, freq = 1200, wait = 0) {
    if (!ac || !save.sfx) return;
    if (!hiss) { hiss = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = hiss.getChannelData(0); let h = 0; for (let i = 0; i < d.length; i++) { if (i % 4 === 0) h = Math.random() * 2 - 1; d[i] = h; } }
    const t = ac.currentTime + wait, s = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain();
    s.buffer = hiss; f.type = "lowpass"; f.frequency.value = freq; v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(0.0005, t + len); s.connect(f).connect(v).connect(ac.destination); s.start(t); s.stop(t + len);
  }
  const tune = (notes, gap, type, vol) => notes.forEach((n, i) => n && tone(n, n, gap * 1.6, type, vol, i * gap));
  const SOUND = {
    jump: () => tone(260, 620, 0.16), stroke: () => { tone(180, 340, 0.14, "sine", 0.12); noise(0.1, 0.03, 700); }, land: () => noise(0.05, 0.04, 500),
    pancake: () => { tone(988, 988, 0.06, "square", 0.04); tone(1319, 1319, 0.2, "square", 0.04, 0.06); }, pearl: () => tune([784, 988, 1175, 1568, 1976], 0.07, "triangle", 0.12),
    heart: () => tune([523, 659, 784, 1047], 0.06), sausages: () => tune([392, 523, 659], 0.07), open: () => { tone(330, 440, 0.08); noise(0.05, 0.05, 900); }, bonk: () => tone(150, 90, 0.08, "square", 0.05),
    smash: () => { noise(0.2, 0.12, 1800); tone(180, 60, 0.15); }, stomp: () => { tone(420, 90, 0.14, "square", 0.07); }, knock: () => tone(500, 120, 0.2, "triangle", 0.12), yum: () => tune([220, 262], 0.08, "sawtooth", 0.04),
    hurt: () => { tone(400, 110, 0.35, "sawtooth", 0.06); }, lost: () => tune([494, 440, 392, 330, 262], 0.11, "triangle", 0.13), toss: () => tone(700, 300, 0.12, "triangle", 0.1), empty: () => tone(130, 110, 0.05, "square", 0.02), splat: () => noise(0.08, 0.06, 600),
    lantern: () => tune([659, 784, 1047], 0.09, "triangle", 0.12), spring: () => tone(200, 900, 0.25, "square", 0.05), creak: () => tone(110, 80, 0.12, "sawtooth", 0.04), won: () => tune([523, 659, 784, 1047, 0, 784, 1047, 1319], 0.1, "square", 0.05),
    grr: () => tone(120, 70, 0.4, "sawtooth", 0.07), leap: () => tone(120, 420, 0.3, "sawtooth", 0.05), crash: () => { noise(0.35, 0.16, 500); tone(90, 40, 0.3); }, eat: () => { for (let i = 0; i < 5; i++) noise(0.06, 0.07, 1400, i * 0.16); }, bosshit: () => { tone(600, 90, 0.35, "square", 0.08); noise(0.2, 0.1, 1200); },
    beaten: () => tune([392, 370, 349, 330, 311, 294, 262], 0.12, "sawtooth", 0.06), rage: () => { tone(300, 900, 0.5, "sawtooth", 0.05); tone(900, 200, 0.9, "sawtooth", 0.05, 0.5); }, gate: () => { noise(0.3, 0.12, 400); }, pick: () => tone(660, 880, 0.07),
  };

  const songs = {}; document.querySelectorAll("audio").forEach((a) => (songs[a.dataset.song] = a));
  let playing = null;
  function song(name, rate = 1) {
    playing = name && { name, rate };
    for (const [n, a] of Object.entries(songs)) {
      if (n !== name || !musicOn) { a.pause(); continue; }
      a.volume = 0.8; a.preservesPitch = rate === 1; a.playbackRate = rate;
      if (a.paused) a.play().catch(() => {});
    }
  }

  // ---------------------------------------------------------------- the screen: whole pixels only
  let VW = 384, VH = 216;
  function fit() {
    const r = $("#stage").getBoundingClientRect(), d = window.devicePixelRatio || 1, w = Math.round(r.width * d), h = Math.round(r.height * d);
    if (!w || !h) return;
    let s = Math.max(1, Math.round(h / 222));
    while (s > 1 && w / s < 250) s--;
    while (w / s > 600 || h / s > 300) s++;
    VW = Math.ceil(w / s); VH = Math.ceil(h / s);
    screen.width = VW; screen.height = VH; screen.style.width = (VW * s) / d + "px"; screen.style.height = (VH * s) / d + "px"; g.imageSmoothingEnabled = false;
    if (S) { aim(true); draw(); }
  }

  // Small crisp lettering, drawn once per phrase
  const words = new Map();
  function text(str, x, y, colour = "#fff", align = 0) {
    const key = str + colour; let c = words.get(key);
    if (!c) {
      c = document.createElement("canvas"); c.width = str.length * 8 + 2; c.height = 10; const q = c.getContext("2d", { willReadFrequently: true });
      q.font = '8px "Press Start"'; q.textBaseline = "top"; q.fillText(str, 1, 1); const im = q.getImageData(0, 0, c.width, 10), a = im.data, on = [];
      for (let i = 0; i < a.length; i += 4) on.push(a[i + 3] > 110);
      q.clearRect(0, 0, c.width, 10); q.fillStyle = "#1b1426";
      on.forEach((o, i) => { if (o) q.fillRect((i % c.width) - 1, Math.floor(i / c.width) - 1, 3, 3); }); q.fillStyle = colour; on.forEach((o, i) => { if (o) q.fillRect(i % c.width, Math.floor(i / c.width), 1, 1); });
      if (words.size > 200) words.clear(); if (document.fonts.check('8px "Press Start"')) words.set(key, c);
    }
    g.drawImage(c, Math.round(x - c.width * align), Math.round(y));
  }

  // ---------------------------------------------------------------- play state
  let S = null, n = 0, L = null, mode = "title", cam = { x: 0, y: 0 }, bits = [], shake = 0, wipe = null, clock = 0, wonAt = 0, gone = [], subX = 0, subLeft = false, bare = new Set(), scream = 0;
  const seed = (x, y) => { let h = (x * 374761393 + y * 668265263 + n * 97) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

  function aim(jump) {
    const p = S.p, W = S.w * T, H = S.h * T;
    let x = p.x + p.w / 2 - VW / 2 + p.dir * 22 + p.vx * 10, y = p.y + p.h / 2 - VH * 0.56;
    if (S.shut) { const a = L.arena; x = a.w * T < VW ? a.x * T + (a.w * T - VW) / 2 : Math.max(a.x * T, Math.min((a.x + a.w) * T - VW, x)); }
    x = Math.max(0, Math.min(W - VW, x)); y = VH > H ? H - VH : Math.max(0, Math.min(H - VH, y));
    cam.x = jump ? x : cam.x + (x - cam.x) * 0.09; cam.y = jump ? y : cam.y + (y - cam.y) * (p.ground || L.mode === "swim" ? 0.1 : Math.abs(y - cam.y) > 40 ? 0.12 : 0.03);
  }

  const puff = (x, y, k, vx = 0, vy = 0, life = 24, f = 0) => { if (bits.length < 160) bits.push({ x, y, k, vx, vy, life, t: 0, f }); };
  const REACT = {
    jump: (e) => { for (let i = -1; i < 2; i += 2) puff(e.x, e.y - 3, "puff", i * 0.6, -0.1, 16); }, stroke: (e) => { for (let i = 0; i < 4; i++) puff(e.x + rnd(-6, 6), e.y - rnd(0, 14), "bubble", rnd(-0.3, 0.3), rnd(-1, -0.4), 50); },
    land: (e) => { for (let i = -1; i < 2; i += 2) puff(e.x + i * 5, e.y - 3, "puff", i * 0.8, -0.1, 16); }, pancake: (e) => { for (let i = 0; i < 3; i++) puff(e.x + rnd(-6, 6), e.y + rnd(-6, 6), "spark", 0, -0.3, 18); },
    pop: (e) => puff(e.x, e.y, "cake", 0, -2.4, 26, 0.14), open: (e) => puff(e.x, e.y, "bump", 0, 0, 10), pearl: (e) => { for (let i = 0; i < 14; i++) puff(e.x, e.y, "spark", Math.cos(i * 0.45) * 1.7, Math.sin(i * 0.45) * 1.7, 34); },
    heart: (e) => puff(e.x - 6, e.y - 10, "heart", 0, -0.7, 40), smash: (e) => { shake = 4; for (let i = 0; i < 9; i++) puff(e.x, e.y, "wood", rnd(-2, 2), rnd(-3.5, -1), 45, 0.2); }, stomp: (e) => { for (let i = 0; i < 5; i++) puff(e.x, e.y + 4, "puff", rnd(-1.4, 1.4), rnd(-0.8, 0.2), 18); },
    knock: (e) => { for (let i = 0; i < 4; i++) puff(e.x, e.y, "spark", rnd(-1.4, 1.4), rnd(-1.4, 1.4), 20); }, yum: (e) => puff(e.x - 6, e.y - 12, "heart", 0, -0.6, 40), lantern: (e) => { for (let i = 0; i < 12; i++) puff(e.x + rnd(-8, 8), e.y - rnd(-6, 14), "spark", rnd(-0.6, 0.6), rnd(-1, 0), 36); say("Lantern lit"); },
    hurt: () => { shake = 6; }, crash: (e) => { shake = 9; for (let i = 0; i < 8; i++) puff(e.x + rnd(-14, 14), e.y, "puff", rnd(-1.6, 1.6), rnd(-1, 0), 26); }, bosshit: (e) => { shake = 8; for (let i = 0; i < 10; i++) puff(e.x, e.y, "spark", rnd(-2.4, 2.4), rnd(-2.4, 1), 30); },
    gate: () => { shake = 8; song(L.bossSong || L.song, 1.12); }, rage: () => { scream = clock; shake = 14; }, splat: (e) => { for (let i = 0; i < 4; i++) puff(e.x, e.y, "crumb", rnd(-1, 1), rnd(-1.6, 0), 24, 0.12); }, eat: (e) => { for (let i = 0; i < 6; i++) puff(e.x + rnd(-4, 8), e.y + 14, "crumb", rnd(-1, 1), rnd(-1.4, 0), 40, 0.08); },
    supply: (e) => { for (let i = 0; i < 4; i++) puff(e.x + 8 + rnd(-6, 6), e.y, "bubble", rnd(-0.3, 0.3), rnd(-0.8, -0.2), 40); }, won: () => { wonAt = clock; song(null); }, lost: () => { wipe = { t: 0, out: true, then: () => { again(S); aim(true); if (!S.shut) song(L.song); } }; },
  };

  function tick() {
    clock++;
    if (mode !== "play") return;
    if (wipe) { wipe.t++; if (wipe.t > 34) { if (wipe.out) { const f = wipe.then; wipe = { t: 0, out: false }; f && f(); } else wipe = null; } if (wipe && wipe.out) return; }
    if (S.over === "won") { if (clock - wonAt > 100) finish(); bits.forEach(move); return; }
    step(S, keysNow());
    for (const e of S.events) { SOUND[e.name]?.(); REACT[e.name]?.(e); }
    if (L.mode !== "land" && S.t % 50 === 0) for (let i = 0; i < 2; i++) puff(S.p.x + 10, S.p.y + 4, "bubble", rnd(-0.2, 0.2), rnd(-0.9, -0.5), 70);
    bits.forEach(move); bits = bits.filter((b) => b.t < b.life);
    if (shake) shake--;
    aim(false); $("#snags").textContent = S.p.sausages;
  }
  const move = (b) => { b.t++; b.x += b.vx; b.y += b.vy; b.vy += b.f; };

  // ---------------------------------------------------------------- drawing
  const DEEP = { jungle: ["#3c9cc8", "#2878a8", "#b8ecf4"], beach: ["#38b0c8", "#1f7cb0", "#e0fbff"], cave: ["#0a0618", "#06030f", "#38c8e0"], floor: ["#071a30", "#040f1e", "#2c6c88"] };
  function layer(name, speed, rise) {
    const im = pics[name]; if (!im || !im.width) return;
    const H = S.h * T, up = VH > H ? 0 : (H - VH - cam.y) * rise, y = Math.round(VH - 288 + Math.min(up, 60)), x0 = -Math.round((cam.x * speed) % 512);
    for (let x = x0 - 512; x < VW; x += 512) if (x > -512) { if (y > 0) g.drawImage(im, 0, 0, 512, 1, x, 0, 512, y); g.drawImage(im, x, y); if (y + 288 < VH) g.drawImage(im, 0, 287, 512, 1, x, y + 288, 512, VH - y - 288); }
  }

  function draw() {
    const th = L.theme, cx = Math.round(cam.x + (shake && !calm ? rnd(-shake, shake) / 3 : 0)), cy = Math.round(cam.y + (shake && !calm ? rnd(-shake, shake) / 3 : 0)), p = S.p, c = clock;
    layer(`bg-${th}0`, 0.04, 0); layer(`bg-${th}1`, 0.16, 0.12);
    if (L.mode === "swim") for (let i = 0; i < 9; i++) { const sp = 0.3 + (i % 3) * 0.12, x = ((i * 97 + c * sp - cam.x * 0.3) % (VW + 60) + VW + 60) % (VW + 60) - 30; spr(`fish${(c >> 3) + i & 1}`, x, 40 + ((i * 53) % 120) + Math.sin(c / 30 + i) * 4); }
    layer(`bg-${th}2`, 0.36, 0.3);
    g.save(); g.translate(-cx, -cy);
    const x0 = Math.max(0, Math.floor(cx / T)), x1 = Math.min(S.w - 1, Math.floor((cx + VW) / T)), y0 = Math.max(0, Math.floor(cy / T)), y1 = Math.min(S.h - 1, Math.floor((cy + VH) / T)), H = S.h * T;

    // Water (or darkness) at the bottom of every gap
    if (DEEP[th]) {
      const [a, b, w] = DEEP[th], deep = { beach: 54, jungle: 40 }[th] || 26, top = H - deep; g.fillStyle = a; g.fillRect(cx, top, VW, deep); g.fillStyle = b; g.fillRect(cx, top + 14, VW, deep); g.fillStyle = w;
      for (let x = cx - (cx % 8); x < cx + VW; x += 8) { const o = Math.round(Math.sin(x / 14 + c / 18) * 1.5); g.fillRect(x, top + o, 8, 1); if ((x / 8) % 3 === 0) g.fillRect(x + 2, top + 5 - o, 4, 1); }
    }
    scenery(x0, x1, c);

    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const t = at(S, x, y), px = x * T, py = y * T;
      if (t === "#") {
        const v = Math.floor(seed(x, y) * 3), up = at(S, x, y - 1) !== "#", lf = at(S, x - 1, y) !== "#", rt = at(S, x + 1, y) !== "#", dn = y < S.h - 1 && at(S, x, y + 1) !== "#";
        spr(`${th}_fill${v}`, px, py); if (lf) spr(`${th}_left`, px, py); if (rt) spr(`${th}_right`, px, py); if (dn) spr(`${th}_under`, px, py); if (up && y) spr(`${th}_top${x % 3}`, px, py);
      } else if (t === "=") spr(`${th}_shelf${at(S, x - 1, y) !== "=" ? 0 : at(S, x + 1, y) !== "=" ? 2 : 1}`, px, py);
      else if (t === "^") spr(`${th}_spike`, px, py + 1);
      else if (t === "B") spr("crate", px, py);
      else if (t !== ".") {
        const b = bits.find((q) => q.k === "bump" && q.x === px && q.y === py), o = b ? -Math.round(Math.sin((b.t / 10) * Math.PI) * 6) : 0;
        spr(t === "U" ? "used" : `letter${[0, 0, 0, 1, 2, 1][(c >> 3) % 6]}`, px, py + o);
      }
    }
    for (const m of S.movers) { const w = m.drop && m.timer && m.timer < 34 ? (c % 4 < 2 ? 1 : -1) : 0; spr(`${th}_mover`, m.x + w, m.y - 1); }
    for (const i of S.items) item(i, c);
    for (const f of S.foes) foe(f, c);
    if (S.boss) boss(c);
    finn(p, c);
    for (const s of S.shots) spr(`sausage${(s.t >> 2) % 4}`, s.x - 3, s.y - 4);
    for (const b of bits) {
      const f = Math.min(2, Math.floor((b.t / b.life) * 3));
      if (b.k === "puff") spr(`puff${2 - f}`, b.x - 7, b.y - 7); else if (b.k === "bubble") spr(`bubble${b.t < 20 ? 0 : b.t < 45 ? 1 : 2}`, b.x - 4 + Math.sin(b.t / 8) * 2, b.y - 4);
      else if (b.k === "spark") spr(`spark${2 - f}`, b.x - 4, b.y - 4); else if (b.k === "heart") spr("heart", b.x, b.y); else if (b.k === "cake") spr(`pancake${(b.t >> 2) % 4}`, b.x, b.y);
      else if (b.k === "wood") { g.fillStyle = b.life % 2 ? "#8a5226" : "#d99a58"; g.fillRect(Math.round(b.x), Math.round(b.y), 4, 3); } else if (b.k === "crumb") { g.fillStyle = "#b8431c"; g.fillRect(Math.round(b.x), Math.round(b.y), 2, 2); }
    }
    if (scream && clock - scream < 150) { const q = clock - scream, s = "BOFFINGTONNnnnn!".slice(0, q >> 2); text(s, S.boss.x + 13, Math.max(cy + 40, S.boss.y - 16) + (calm ? 0 : Math.sin(q) * 1.5), "#ffb35c", 0.5); }
    g.restore();
    if (L.dark) gloom(cx, cy, c);
    hud(c);
    if (wipe) iris(p.x + p.w / 2 - cx, p.y + p.h / 2 - cy, wipe.out ? 1 - wipe.t / 28 : wipe.t / 34);
  }

  function scenery(x0, x1, c) {
    const th = L.theme;
    for (const d of L.deco) {
      const gy = (d.y + 1) * T, x = d.x * T, [k, up] = d.k.split(",");
      if (x < (x0 - 10) * T || x > (x1 + 6) * T) continue;
      if (k === "cabin") spr(k, x, gy - 104);
      else if (k === "seahorse") { const y = gy - 104 + Math.sin(c / 30) * 5; g.strokeStyle = "#c8f4ff"; g.fillStyle = "rgb(200 244 255 / .16)"; g.beginPath(); g.arc(x + 8, y + 15, 23, 0, 7); g.fill(); g.stroke(); spr(`seahorse${(c >> 4) % 2}`, x - 2, y); }
      else if (up) { const s = Math.round(Math.sin(c / 40 + d.x) * 5), y = gy - up; g.strokeStyle = "#48985c"; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + s - 6, y + 23); g.moveTo(x + 8, 0); g.lineTo(x + s + 22, y + 23); g.stroke(); g.fillStyle = "#7a4722"; g.fillRect(x + s - 8, y + 22, 32, 4); spr(k, x + s - 6, y); }
      else { const a = ATLAS[k], hop = ["monkey", "jaguar", "duchess"].includes(k) && S.over === "won" ? -Math.abs(Math.round(Math.sin(c / 7) * 5)) : 0; spr(k, x + 8 - a[2] / 2, gy - a[3] + 1 + hop, ["monkey"].includes(k) ? false : k === "duchess" ? true : false); }
    }
    if (L.arena && S.shut) { const b = S.boss; if (b.sub !== subX) subLeft = b.sub < subX; subX = b.sub; spr("sub", subX - 30, 74 + Math.sin(c / 25) * 3, subLeft); }
    for (let x = x0 - 1; x <= x1 + 1; x++) for (let y = 1; y < S.h; y++) {
      if (at(S, x, y) !== "#" || at(S, x, y - 1) !== ".") continue;
      const r = seed(x, y);
      if (r < 0.3) { if (bare.has(x)) continue; const nm = `d_${th}${Math.floor(r * 10)}`, a = ATLAS[nm]; if (a) spr(nm, x * T + 8 - a[2] / 2, y * T - a[3] + 1, seed(y, x) > 0.5); }
      else if (r > 0.8 && (th === "kelp" || th === "floor")) { const len = 3 + Math.floor((r - 0.8) * 25); for (let k = 0; k < len; k++) if (!SOLID.has(at(S, x, y - 1 - k))) spr("kelpleaf", x * T + Math.sin(c / 40 + k * 0.6 + x) * k * 1.1, (y - 1 - k) * T + 1, k % 2 === 1); else break; }
    }
  }

  function item(i, c) {
    if (i.got) return;
    const y = i.y + (i.up ? i.up : 0), bob = Math.round(Math.sin(c / 14 + i.x / 20) * 1.5);
    if (i.k === "pancake") spr(`pancake${((c >> 3) + (i.x >> 4)) % 4}`, i.x, y + bob); else if (i.k === "pearl") { spr(`pearl${(c >> 3) % 3}`, i.x - 1, y - 1 + bob); if (c % 40 < 12) spr(`spark${(c % 40) >> 2}`, i.x + 8, y - 3 + bob); }
    else if (i.k === "honey") spr("honey", i.x + 1, y - 1); else if (i.k === "sausages") { spr("sausage0", i.x - 2, y - 5); spr("sausage0", i.x, y); } else if (i.k === "snag") { spr("sausage0", i.x - 1, y - 1 + bob); if (c % 30 < 12) spr(`spark${(c % 30) >> 2}`, i.x + 3, y - 4); }
    else if (i.k === "lantern") spr(i.on ? `lantern${1 + ((c >> 3) % 2)}` : "lantern0", i.x - 2, y - 21); else if (i.k === "spring") spr(i.t && S.t - i.t < 10 ? "spring1" : "spring0", i.x - 4, y - 1); else if (i.k === "flag") spr(`flag${(c >> 3) % 4}`, i.x - 2, y - 65);
  }

  function foe(f, c) {
    const F = FOES[f.k], nm = f.k === "urchin" ? "urchin" : f.k + ((c >> (f.k === "bee" ? 2 : 3)) % 2), a = ATLAS[nm];
    if (!f.live) { if (f.k === "minion" && f.flat && S.t - f.flat < 30) spr("minion_flat", f.x - 4, f.y - 6); else if (f.out) { const q = ATLAS[nm]; spr(nm, f.x + F.w / 2 - q[2] / 2, f.y - 3, f.dir < 0, -1); } return; }
    spr(nm, f.x + F.w / 2 - a[2] / 2, f.y + F.h - a[3] + (F.walks || f.k === "urchin" ? 1 : (a[3] - F.h) / 2), f.dir < 0 && f.k !== "crab");
  }

  function finn(p, c) {
    if (p.hurt && !S.over && p.hurt < 88 && c % 6 < 2) return;
    const k = L.look; let nm, x = p.x + p.w / 2 - 16, y = p.y + p.h - 36;
    if (S.over === "won") nm = `${k}_cheer`, (y -= Math.abs(Math.sin((clock - wonAt) / 9)) * 7); else if (p.hurt > 80) nm = `${k}_hurt`; else if (p.throwing) nm = `${k}_throw`;
    else if (L.mode === "swim" && !p.ground) { nm = `diver_swim${[0, 1, 2, 1][(c >> (p.vy < 0 ? 2 : 4)) % 4]}`; x = p.x + p.w / 2 - 22; y = p.y + p.h / 2 - 19; }
    else if (!p.ground) nm = `${k}_${p.vy < 0.3 ? "jump" : "fall"}`; else if (Math.abs(p.vx) > 0.25) nm = `${k}_walk${Math.floor(Math.abs(p.x) / 9) % 4}`; else nm = c % 170 < 7 ? `${k}_blink` : `${k}_idle${(c >> 5) % 2}`;
    spr(nm, x, y, p.dir < 0);
  }

  function boss(c) {
    const b = S.boss, w = Math.floor(c / 7) % 4;
    const nm = b.state === "beaten" ? `flynn_rage${(c >> 2) % 2}` : b.hurt ? "flynn_hurt" : b.state === "eat" ? `flynn_eat${(c >> 3) % 2}` : b.state === "dash" ? (c % 8 < 4 ? "flynn_dash" : "flynn_walk1") : b.state === "leap" ? "flynn_jump" : b.state === "walk" ? `flynn_walk${w}` : `flynn_idle${(c >> 4) % 2}`;
    spr(nm, b.x - 10 + (b.state === "ready" && !calm ? (c % 4 < 2 ? 1 : -1) : 0), b.y + b.h - 50, b.dir < 0);
    if (b.state === "eat") { spr("heart", b.x + 6, b.y - 24 + Math.sin(c / 8) * 2); if (b.timer < 60 && c % 10 < 5) text("!", b.x + 13, b.y - 34, "#ff6a5a", 0.5); }
    if (b.state === "ready") text("!", b.x + 13, b.y - 22, "#ff6a5a", 0.5);
  }

  const lamps = {};
  function lamp(r) { // a stepped circle of light, drawn once for each size
    if (lamps[r]) return lamps[r];
    const c = document.createElement("canvas"), q = c.getContext("2d"); c.width = c.height = r * 2;
    for (const [s, a] of [[1, 0.35], [0.8, 0.45], [0.58, 0.8]]) { q.fillStyle = `rgb(0 0 0 / ${a})`; q.beginPath(); q.arc(r, r, Math.round(r * s), 0, 7); q.fill(); }
    return (lamps[r] = c);
  }
  let shade = null;
  function gloom(cx, cy, c) {
    shade ||= document.createElement("canvas"); if (shade.width !== VW || shade.height !== VH) { shade.width = VW; shade.height = VH; }
    const q = shade.getContext("2d"); q.globalCompositeOperation = "source-over"; q.clearRect(0, 0, VW, VH); q.fillStyle = "rgb(8 4 26 / .66)"; q.fillRect(0, 0, VW, VH); q.globalCompositeOperation = "destination-out";
    const glow = (x, y, r) => { r = Math.round(r); x = Math.round(x - cx); y = Math.round(y - cy); if (x > -r && x < VW + r && y > -r && y < VH + r) q.drawImage(lamp(r), x - r, y - r); };
    glow(S.p.x + 6, S.p.y + 10, 92 + Math.sin(c / 9) * 2);
    for (const i of S.items) if (!i.got) { if (i.k === "lantern") glow(i.x + 10, i.y - 6, i.on ? 70 : 26); else if (i.k === "pearl") glow(i.x + 8, i.y + 8, 30); else if (i.k === "pancake") glow(i.x + 8, i.y + 8, 14); else if (i.k === "flag") glow(i.x + 12, i.y - 40, 60); }
    for (const f of S.foes) if (f.live) glow(f.x + 7, f.y + 8, f.k === "jelly" ? 34 : 20); for (const m of S.movers) glow(m.x + 24, m.y + 5, 34);
    const a = Math.floor(cx / T), b = a + Math.ceil(VW / T) + 1; for (let x = a; x <= b; x++) for (let y = 1; y < S.h; y++) if (at(S, x, y) === "#" && at(S, x, y - 1) === "." && seed(x, y) < 0.3 && !bare.has(x)) glow(x * T + 8, y * T - 8, 24);
    g.drawImage(shade, 0, 0);
  }

  function hud(c) {
    const p = S.p, left = 7;
    for (let i = 0; i < 3; i++) spr(i < p.hearts ? "heart" : "heart_empty", left + i * 14, 7, false, i < p.hearts && p.hearts === 1 && c % 30 < 8 ? 1.15 : 0);
    spr("pancake0", left + 48, 5); text(`${S.pancakes}`, left + 65, 9); spr("sausage0", left + 92, 3); text(`${p.sausages}`, left + 112, 9);
    for (let i = 0; i < 3; i++) if (S.pearls[i]) spr("pearl0", left + 128 + i * 15, 4); else { g.fillStyle = "#1b1426"; g.beginPath(); g.arc(left + 137 + i * 15, 13, 7, 0, 7); g.fill(); g.fillStyle = "#5c5470"; g.beginPath(); g.arc(left + 137 + i * 15, 13, 5.5, 0, 7); g.fill(); }
    if (S.shut && S.boss && S.boss.state !== "beaten") { text("MR. FLYNN", VW / 2, VH - 26, "#ffb35c", 0.5); for (let i = 0; i < L.boss.hp; i++) { g.fillStyle = "#1b1426"; g.fillRect(VW / 2 - 37 + i * 25, VH - 14, 24, 8); g.fillStyle = i < S.boss.hp ? "#f2701d" : "#4a3f58"; g.fillRect(VW / 2 - 36 + i * 25, VH - 13, 22, 6); } }
    if (S.t < 150 && mode === "play") { const y = VH * 0.22 - Math.max(0, S.t - 120) * 3; text(`LEVEL ${n + 1}`, VW / 2, y, "#ffcf5c", 0.5); text(L.name.toUpperCase(), VW / 2, y + 14, "#fff", 0.5); }
  }

  function iris(x, y, k) { const r = Math.max(0, k) ** 1.4 * Math.hypot(VW, VH); g.fillStyle = "#1b1426"; g.beginPath(); g.rect(0, 0, VW, VH); g.arc(x, y, r, 0, 7, true); g.fill(); }

  // ---------------------------------------------------------------- controls
  const held = {}, touch = {}, KEY = { ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", ArrowDown: "down", KeyS: "down", ArrowUp: "jump", KeyW: "jump", Space: "jump", KeyZ: "jump", KeyX: "toss", KeyF: "toss", KeyJ: "toss", ShiftLeft: "toss", ShiftRight: "toss" };
  let padKeys = {}, padWas = {}, quick = {}; // quick: pressed since the last step, so even the shortest tap counts
  const keysNow = () => { const k = {}; for (const n of ["left", "right", "down", "jump", "toss"]) k[n] = held[n] || touch[n] || padKeys[n] || quick[n]; quick = {}; return k; };
  addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === "Escape" || e.code === "KeyP") { if (!e.repeat) mode === "play" ? pause() : mode === "pause" && resume(); return; }
    if (mode === "play") { const k = KEY[e.code]; if (k) { if (!e.repeat) quick[k] = true; held[k] = true; e.preventDefault(); } }
    else if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.code)) { const b = [...panel.querySelectorAll("button, a")], i = b.indexOf(document.activeElement), d = /Left|Up/.test(e.code) ? -1 : 1; b[(i + d + b.length) % b.length]?.focus(); e.preventDefault(); }
  });
  addEventListener("keyup", (e) => { const k = KEY[e.code]; if (k) held[k] = false; });
  const letGo = () => { for (const k in held) held[k] = false; for (const k in touch) touch[k] = false; quick = {}; fingers.clear(); document.querySelectorAll("#pad .on").forEach((b) => b.classList.remove("on")); };

  const fingers = new Map(), pad = $("#pad"), pads = [...pad.querySelectorAll("b")];
  const under = (x, y) => { let best = null, d0 = 1e9; for (const b of pads) { const r = b.getBoundingClientRect(), d = Math.hypot(x - r.left - r.width / 2, y - r.top - r.height / 2) - r.width / 2; if (d < d0) { d0 = d; best = b; } } return d0 < 46 ? best.dataset.k : null; };
  function press() { for (const b of pads) { const on = [...fingers.values()].includes(b.dataset.k); if (on && !touch[b.dataset.k]) quick[b.dataset.k] = true; touch[b.dataset.k] = on; b.classList.toggle("on", on); } }
  addEventListener("pointerdown", (e) => { wake(); if (e.pointerType !== "mouse" && !document.body.classList.contains("touch")) { document.body.classList.add("touch"); if (mode === "play") pad.hidden = false; fit(); } if (mode !== "play" || e.pointerType === "mouse" || e.target.closest("button")) return; fingers.set(e.pointerId, under(e.clientX, e.clientY)); press(); });
  addEventListener("pointermove", (e) => { if (!fingers.has(e.pointerId)) return; const k = under(e.clientX, e.clientY), was = fingers.get(e.pointerId); if (k !== was && (!k || (["left", "right"].includes(k) && ["left", "right", null].includes(was)))) { fingers.set(e.pointerId, k); press(); } });
  for (const t of ["pointerup", "pointercancel"]) addEventListener(t, (e) => { if (fingers.delete(e.pointerId)) press(); });
  for (const t of ["touchstart", "touchmove"]) addEventListener(t, (e) => { if (mode === "play" && !e.target.closest("button")) e.preventDefault(); }, { passive: false });
  addEventListener("contextmenu", (e) => { if (mode === "play") e.preventDefault(); });

  function gamepad() {
    const q = [...(navigator.getGamepads?.() || [])].find(Boolean); if (!q) { padKeys = {}; return; }
    const b = (i) => q.buttons[i]?.pressed, k = { left: b(14) || q.axes[0] < -0.4, right: b(15) || q.axes[0] > 0.4, down: b(13) || q.axes[1] > 0.5, up: b(12), jump: b(0) || b(3), toss: b(1) || b(2), start: b(9) };
    const hit = (n) => k[n] && !padWas[n];
    if (hit("start")) mode === "play" ? pause() : mode === "pause" && resume();
    else if (mode !== "play") { const l = [...panel.querySelectorAll("button, a")], i = l.indexOf(document.activeElement); if (hit("right") || hit("down")) l[(i + 1) % l.length]?.focus(); if (hit("left") || hit("up")) l[(i - 1 + l.length) % l.length]?.focus(); if (hit("jump")) { wake(); document.activeElement?.click?.(); k.jump = true; } }
    padWas = k; padKeys = k;
  }

  // ---------------------------------------------------------------- menus
  const say = (t) => { live.textContent = t; };
  function show(kind, html, acts = {}) {
    panel.className = kind; panel.innerHTML = html; panel.scrollTop = 0; $("#pause").hidden = pad.hidden = true; letGo();
    panel.querySelectorAll("[data-a]").forEach((b) => b.addEventListener("click", () => { wake(); SOUND.pick(); acts[b.dataset.a](b); }));
    if (!document.body.classList.contains("touch")) panel.querySelector(".main")?.focus({ preventScroll: true });
  }
  const gems = (l) => "<i></i><i></i><i></i>".replace(/<i>/g, () => { const i = gems.i++ % 3; return `<i${(save.pearls[l] || [])[i] ? ' class="on"' : ""}>`; }); gems.i = 0;
  const toggles = () => `<button data-a="music">Music: ${musicOn ? "on" : "off"}</button><button data-a="sfx">Sounds: ${save.sfx ? "on" : "off"}</button>`;
  const flips = {
    music: (b) => { musicOn = !musicOn; try { localStorage.setItem("music", musicOn ? "on" : "off"); } catch { /* storage blocked */ } b.textContent = `Music: ${musicOn ? "on" : "off"}`; if (playing) song(playing.name, playing.rate); },
    sfx: (b) => { save.sfx = !save.sfx; store.set("finn-game", save); b.textContent = `Sounds: ${save.sfx ? "on" : "off"}`; },
  };
  const verse = (v) => `<p class="verse">${v.replace("\n", "<br>")}</p>`;

  function title() {
    mode = "title"; const next = Math.min(save.done, 4);
    show("solid", `<div class="card"><h1>Finn’s Sausage Quest</h1><img class="tall" src="story-cover.png" alt="The cover of the book, in pixels" width="276" height="147">
      <div class="row"><button class="main" data-a="go">${save.done ? (save.done > 4 ? "Play again" : `Level ${next + 1}`) : "Start"}</button><a class="btn" href="../">Read the book</a></div>
      <div class="levels" aria-label="Choose a level">${LEVELS.map((l, i) => `<button data-a="l${i}" aria-label="Level ${i + 1}, ${l.name}, ${(save.pearls[i] || []).filter(Boolean).length} of 3 pearls">${i + 1}<small>${gems(i)}</small></button>`).join("")}</div>
      <p class="keys">${document.body.classList.contains("touch") ? "Arrows to move, big button to jump, sausage to toss one.<span class=\"up\"> Turn your phone sideways for a bigger view.</span>" : "Arrow keys to move, Space to jump, X to toss a sausage."}</p></div>`,
      Object.fromEntries([["go", () => intro(save.done > 4 ? 0 : next)], ...LEVELS.map((l, i) => [`l${i}`, () => intro(i)])]));
    if (ac) song("adventure");
  }
  function intro(i) {
    mode = "story"; const [pic, v, tip] = STORY[i]; song(LEVELS[i].song);
    show("solid", `<div class="card"><p class="place">Level ${i + 1} · ${LEVELS[i].place}</p><h2>${LEVELS[i].name}</h2><img src="story-${pic}.png" alt="" width="276" height="120">${verse(v)}<p class="keys">${tip}</p><div class="row"><button class="main" data-a="go">Play</button><button data-a="back">Levels</button></div></div>`, { go: () => play(i), back: title });
  }
  function play(i) {
    n = i; L = LEVELS[i]; S = start(L);
    bare = new Set(); for (const d of L.deco) for (let k = -1; k < (d.k === "cabin" ? 9 : 2); k++) bare.add(d.x + k); // keep plants off friends and signs
    for (const o of L.things) if (["lantern", "flag", "spring", "pearl", "urchin"].includes(o.k)) bare.add(o.x); bits = []; shake = 0; subX = 0; scream = 0; wipe = { t: 0, out: false }; mode = "play"; panel.innerHTML = ""; panel.className = "";
    $("#pause").hidden = false; pad.hidden = !document.body.classList.contains("touch"); document.activeElement?.blur?.(); letGo(); fit(); aim(true); song(L.song); say(`Level ${i + 1}, ${L.name}`);
  }
  function pause() {
    if (mode !== "play" || S.over === "won") return;
    mode = "pause"; const was = playing; song(null); playing = was;
    show("dim", `<div class="card"><h2>Paused</h2><div class="row"><button class="main" data-a="on">Carry on</button><button data-a="re">Restart level</button><button data-a="lv">Levels</button></div><div class="row">${toggles()}</div><div class="row"><a class="btn" href="../">Back to the book</a></div></div>`,
      { on: resume, re: () => play(n), lv: title, sfx: flips.sfx, music: (b) => { const p = playing; playing = null; flips.music(b); playing = p; } });
  }
  function resume() { mode = "play"; panel.innerHTML = ""; panel.className = ""; $("#pause").hidden = false; pad.hidden = !document.body.classList.contains("touch"); document.activeElement?.blur?.(); if (playing) song(playing.name, playing.rate); }
  function finish() {
    const old = save.pearls[n] || [], secs = Math.round(S.t / 60), best = save.best[n]; save.pearls[n] = [0, 1, 2].map((i) => !!(old[i] || S.pearls[i])); save.best[n] = Math.min(best ?? 1e9, secs); save.done = Math.max(save.done, n + 1); store.set("finn-game", save);
    if (n === 4) return ending(0);
    mode = "clear"; const time = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
    show("dim", `<div class="card"><h2>${LEVELS[n].name} complete!</h2><div class="tally"><span>Pancakes</span><b>${S.pancakes} / ${S.total}</b><span>Golden pearls</span><span class="got">${[0, 1, 2].map((i) => `<i${S.pearls[i] ? ' class="on"' : ""}></i>`).join("")}</span><span>Time</span><b>${time(secs)}${best && best < secs ? ` (best ${time(best)})` : ""}</b></div><div class="row"><button class="main" data-a="go">Next level</button><button data-a="re">Play again</button><button data-a="lv">Levels</button></div></div>`, { go: () => intro(n + 1), re: () => play(n), lv: title });
    say(`Level complete. ${S.pancakes} pancakes and ${S.pearls.filter(Boolean).length} golden pearls.`);
  }
  function ending(i) {
    mode = "story"; song("adventure"); const [pic, v] = ENDING[i], last = i === ENDING.length - 1, all = Object.values(save.pearls).flat().filter(Boolean).length;
    show("solid", `<div class="card"><img src="story-${pic}.png" alt="" width="276" height="120">${last ? `<h1>${v}</h1><p>${all === 15 ? "You found all <b>15</b> golden pearls. The Duchess is most impressed!" : `You have <b>${all}</b> of <b>15</b> golden pearls. Can you find the rest?`}</p><p class="keys">From the book by Jeff Parkin</p>` : verse(v)}<div class="row"><button class="main" data-a="go">${last ? "Play again" : "Next"}</button>${last ? '<a class="btn" href="../">Read the book</a>' : ""}</div></div>`, { go: () => (last ? title() : ending(i + 1)) });
  }
  $("#pause").addEventListener("click", () => { wake(); pause(); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) { pause(); if (mode !== "pause") { const p = playing; song(null); playing = p; } } else if (mode !== "pause" && playing) song(playing.name, playing.rate); });
  addEventListener("blur", () => { letGo(); if (mode === "play") pause(); });
  addEventListener("resize", fit);

  // ---------------------------------------------------------------- the clock: 60 steps a second on any screen
  let last = 0, owed = 0;
  function frame(now) {
    requestAnimationFrame(frame); gamepad();
    let dt = Math.min(100, now - last); last = now; if (Math.abs(dt - 1000 / 60) < 2) dt = 1000 / 60;
    owed += dt; let did = 0; while (owed >= 1000 / 60 - 0.01) { owed -= 1000 / 60; tick(); did++; }
    if (did && S && mode !== "title" && mode !== "story") draw();
  }

  GAME.peek = () => ({ S, n, mode, VW, VH, cam, playing }); GAME.play = play;
  if (matchMedia("(pointer: coarse)").matches) document.body.classList.add("touch");
  const files = ["art"]; for (const l of LEVELS) for (let i = 0; i < 3; i++) files.push(`bg-${l.theme}${i}`);
  Promise.all([...files.map(load), document.fonts.load('8px "Press Start"').catch(() => {})]).then(() => {
    const a = ATLAS.sausage0; $(".snag").style.backgroundPosition = `-${a[0]}px -${a[1]}px`;
    fit(); const h = /^#level([1-5])$/.exec(location.hash); h ? intro(h[1] - 1) : title(); requestAnimationFrame((t) => { last = t; frame(t); });
  });
})();
