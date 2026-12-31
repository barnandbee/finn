// The rules of the game: no drawing or sound in here, so a script can play it too (see tools/game_check.js).
(() => {
  "use strict";
  const T = 16;
  const SOLID = new Set(["#", "?", "H", "S", "U", "B"]);

  const MOVES = {
    land: { run: 2.1, accel: 0.16, air: 0.13, stop: 0.2, jump: 5.35, hold: 0.22, fall: 0.42, max: 5.2 },
    moon: { run: 1.8, accel: 0.11, air: 0.09, stop: 0.12, jump: 4.1, hold: 0.105, fall: 0.2, max: 3.1 },
    swim: { run: 1.75, accel: 0.1, air: 0.1, stop: 0.05, jump: 1.95, hold: 0.06, fall: 0.075, max: 1.5 },
  };

  // Size of each creature's touchable box, and how it behaves
  const FOES = {
    minion: { w: 14, h: 15, walks: 0.55, stomp: true },
    crab: { w: 18, h: 12, walks: 0.7, turns: true, stomp: true },
    bee: { w: 14, h: 11, flies: true, stomp: true },
    gull: { w: 18, h: 11, flies: true, stomp: true },
    puffer: { w: 15, h: 14, flies: true },
    jelly: { w: 14, h: 18, bobs: true },
    urchin: { w: 13, h: 12 },
  };

  function start(level, from) {
    const S = {
      level, t: 0, w: level.w, h: level.h, map: level.map.slice(), mode: level.mode, foes: [], items: [], movers: [], shots: [], events: [],
      pancakes: 0, count: 0, pearls: [false, false, false], total: 0, over: null, check: null, boss: null, tries: 0,
    };
    for (const o of level.things) {
      const x = o.x * T, y = o.y * T;
      if (o.k in FOES) {
        const f = FOES[o.k];
        S.foes.push({ k: o.k, x: x + (T - f.w) / 2, y: y + T - f.h, x0: x + (T - f.w) / 2, y0: y + T - f.h, dir: o.dir || -1, vy: 0, r: (o.r || 3) * T, p: o.p || 0, live: true, out: 0 });
      } else if (o.k === "mover") S.movers.push({ x, y, x0: x, y0: y, w: 48, h: 11, dx: (o.dx || 0) * T, dy: (o.dy || 0) * T, s: o.s || 200, p: o.p || 0, mx: 0, my: 0 });
      else if (o.k === "drop") S.movers.push({ x, y, x0: x, y0: y, w: 48, h: 11, drop: true, timer: 0, vy: 0, mx: 0, my: 0 });
      else S.items.push({ k: o.k, x, y, n: o.n, on: false, got: false });
    }
    S.total = S.items.filter((i) => i.k === "pancake").length + [...S.map].filter((c) => c === "?").length;
    if (level.boss) S.boss = { x: level.boss.x * T, y: level.boss.y * T, w: 26, h: 40, vx: 0, vy: 0, dir: -1, hp: level.boss.hp, state: "wait", timer: 60, hurt: 0, drop: 240, sub: level.boss.drops[0] * T, to: 0 };
    S.p = { x: level.start.x * T, y: level.start.y * T, w: 13, h: 25, vx: 0, vy: 0, dir: 1, ground: false, coyote: 0, buffer: 0, hearts: 3, sausages: 0, hurt: 0, throwing: 0, ride: -1, held: false, thrown: false, air: 0 };
    S.p.y += T - S.p.h;
    S.check = { x: S.p.x, y: S.p.y };
    if (from) Object.assign(S, from);
    return S;
  }

  const at = (S, tx, ty) => (tx < 0 || tx >= S.w ? "#" : ty < 0 ? (S.level.roof ? "#" : ".") : ty >= S.h ? "." : S.map[ty * S.w + tx]);
  const hit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  const say = (S, name, x, y, extra) => S.events.push({ name, x, y, extra });

  function blocked(S, x, y, w, h) {
    for (let ty = Math.floor(y / T); ty <= Math.floor((y + h - 0.01) / T); ty++)
      for (let tx = Math.floor(x / T); tx <= Math.floor((x + w - 0.01) / T); tx++) if (SOLID.has(at(S, tx, ty))) return true;
    return false;
  }

  // Move a box one axis at a time. Returns which sides touched something.
  function slide(S, o, dx, dy, shelves) {
    const r = { x: 0, up: false, down: false };
    if (dx) {
      if (!blocked(S, o.x + dx, o.y, o.w, o.h)) o.x += dx;
      else {
        r.x = Math.sign(dx);
        o.x = dx > 0 ? Math.floor((o.x + o.w + dx - 0.01) / T) * T - o.w : (Math.floor((o.x + dx) / T) + 1) * T;
      }
    }
    if (dy) {
      const foot = o.y + o.h;
      if (dy > 0 && shelves) {
        const ty = Math.floor((foot + dy - 0.01) / T);
        if (foot <= ty * T + 0.01)
          for (let tx = Math.floor(o.x / T); tx <= Math.floor((o.x + o.w - 0.01) / T); tx++)
            if (at(S, tx, ty) === "=") { o.y = ty * T - o.h; r.down = true; return r; }
      }
      if (!blocked(S, o.x, o.y + dy, o.w, o.h)) o.y += dy;
      else if (dy > 0) { o.y = Math.floor((foot + dy - 0.01) / T) * T - o.h; r.down = true; }
      else { o.y = (Math.floor((o.y + dy) / T) + 1) * T; r.up = true; }
    }
    return r;
  }

  function bump(S, p) {
    const ty = Math.floor((p.y - 1) / T), mid = p.x + p.w / 2;
    let best = -1, gap = 99;
    for (let tx = Math.floor(p.x / T); tx <= Math.floor((p.x + p.w - 0.01) / T); tx++)
      if ("?HSB".includes(at(S, tx, ty)) && Math.abs(tx * T + 8 - mid) < gap) { gap = Math.abs(tx * T + 8 - mid); best = tx; }
    if (best < 0) return say(S, "bonk", mid, p.y);
    const c = at(S, best, ty), x = best * T, y = ty * T, i = ty * S.w + best;
    if (c === "B") { S.map[i] = "."; say(S, "smash", x + 8, y + 8); }
    else {
      S.map[i] = "U"; say(S, "open", x, y);
      if (c === "?") { pancake(S, x + 8, y - 8); say(S, "pop", x, y - 16); }
      else S.items.push({ k: c === "H" ? "honey" : "sausages", x, y: y - T, got: false, on: false, up: 12 });
    }
    for (const f of S.foes) if (f.live && Math.abs(f.x + 7 - x - 8) < 15 && Math.abs(f.y + (FOES[f.k].h) - y) < 5) knock(S, f, 1);
  }

  function pancake(S, x, y) {
    S.pancakes++; S.count++; say(S, "pancake", x, y);
    if (S.count >= 20) { S.count = 0; if (S.p.hearts < 3) { S.p.hearts++; say(S, "heart", x, y); } else { S.p.sausages = Math.min(9, S.p.sausages + 1); say(S, "sausages", x, y); } }
  }

  function knock(S, f, dir) { f.live = false; f.out = 1; f.vx = dir * 1.2; f.vy = -3; say(S, "knock", f.x + 7, f.y + 6, f.k); }

  function hurt(S, from) {
    const p = S.p;
    if (p.hurt || S.over) return;
    p.hearts--; p.hurt = 100; p.vy = S.mode === "swim" ? -1 : -2.8; p.vx = from > p.x + p.w / 2 ? -2 : 2; p.air = 14;
    say(S, "hurt", p.x + 6, p.y + 8);
    if (p.hearts <= 0) lose(S);
  }
  function lose(S) {
    if (S.over) return;
    S.over = "lost"; S.tries++; say(S, "lost", S.p.x, S.p.y);
  }
  // Back to the last lantern with full hearts. Pancakes and pearls are kept.
  function again(S) {
    const p = S.p;
    Object.assign(p, { x: S.check.x, y: S.check.y, vx: 0, vy: 0, hearts: 3, hurt: 60, ride: -1, air: 0, dir: 1 });
    S.over = null; S.shots = [];
    for (const f of S.foes) if (!f.live || Math.abs(f.x0 - p.x) < 80) { if (Math.abs(f.x0 - p.x) >= 40) Object.assign(f, { live: true, out: 0, x: f.x0, y: f.y0, vy: 0 }); }
    for (const m of S.movers) if (m.drop) Object.assign(m, { x: m.x0, y: m.y0, timer: 0, vy: 0 });
    if (S.boss && S.shut) { S.shut = false; gate(S, "."); S.items = S.items.filter((i) => !i.fall); }
    if (S.boss) { Object.assign(S.boss, { x: S.level.boss.x * T, y: S.level.boss.y * T, vx: 0, vy: 0, state: "wait", timer: 60, hurt: 0, drop: 60, next: null, dir: -1 }); }
  }

  function step(S, k) {
    S.events.length = 0;
    S.t++;
    if (S.over) return S;
    const p = S.p, M = MOVES[S.mode], swim = S.mode === "swim";

    // Platforms first, so Finn rides along with them
    S.movers.forEach((m, i) => {
      const ox = m.x, oy = m.y;
      if (m.drop) {
        if (p.ride === i && !m.timer) { m.timer = 1; say(S, "creak", m.x + 24, m.y); }
        if (m.timer) m.timer++;
        if (m.timer > 32) { m.vy = Math.min(4, m.vy + 0.15); m.y += m.vy; }
        if (m.timer > 200) Object.assign(m, { x: m.x0, y: m.y0, timer: 0, vy: 0 });
      } else {
        const a = (1 - Math.cos(((S.t + m.p) / m.s) * Math.PI * 2)) / 2;
        m.x = m.x0 + m.dx * a; m.y = m.y0 + m.dy * a;
      }
      m.mx = m.x - ox; m.my = m.y - oy;
      if (p.ride === i) {
        if (Math.abs(m.my) > 40) p.ride = -1;
        else { slide(S, p, m.mx, 0); if (!blocked(S, p.x, m.y - p.h, p.w, p.h)) p.y = m.y - p.h; }
      }
    });

    // Walking and jumping
    const want = (k.right ? 1 : 0) - (k.left ? 1 : 0), rate = p.ground ? M.accel : M.air;
    if (p.air > 0) p.air--;
    else if (want) { p.dir = want; const v = want * M.run; p.vx += Math.max(-rate * (p.vx * want < 0 ? 2 : 1), Math.min(rate * (p.vx * want < 0 ? 2 : 1), v - p.vx)); }
    else p.vx = Math.abs(p.vx) <= M.stop ? 0 : p.vx - Math.sign(p.vx) * M.stop * (p.ground || swim ? 1 : 0.5);
    const pressed = k.jump && !p.held; p.held = !!k.jump;
    p.buffer = pressed ? 7 : Math.max(0, p.buffer - 1);
    p.coyote = p.ground ? 7 : Math.max(0, p.coyote - 1);
    if (p.buffer && (p.coyote || swim)) {
      p.vy = -M.jump; p.buffer = p.coyote = 0; p.ground = false; p.ride = -1; p.rise = true; say(S, swim ? "stroke" : "jump", p.x + 6, p.y + p.h);
    }
    if (p.vy >= 0) p.rise = false;
    p.vy = Math.min(M.max, p.vy + (p.vy < 0 && (k.jump || !p.rise) ? M.hold : M.fall));
    if (swim && k.down) p.vy = Math.min(2, p.vy + 0.12);

    const hitX = slide(S, p, p.vx, 0); if (hitX.x) p.vx = 0;
    const foot = p.y + p.h, was = p.ground, fallV = p.vy;
    p.ground = false; p.ride = -1;
    // Land on a moving platform
    if (p.vy >= 0) S.movers.forEach((m, i) => {
      if (!p.ground && p.x + p.w > m.x + 1 && p.x < m.x + m.w - 1 && foot <= m.y - Math.min(0, m.my) + 2.5 && foot + p.vy >= m.y - 1 - Math.max(0, m.my) && !blocked(S, p.x, m.y - p.h, p.w, p.h)) {
        p.y = m.y - p.h; p.vy = 0; p.ground = true; p.ride = i;
      }
    });
    if (!p.ground) {
      const v = slide(S, p, 0, p.vy, !k.down);
      if (v.down) { p.ground = true; p.vy = 0; }
      if (v.up) { p.vy = swim ? 0.2 : 0.5; bump(S, p); }
    }
    if (p.ground && !was && fallV > 2.5) say(S, "land", p.x + 6, p.y + p.h);
    if (swim && p.y < 6) { p.y = 6; p.vy = Math.max(0, p.vy); }
    if (p.hurt) p.hurt--;
    if (p.throwing) p.throwing--;
    if (p.y > S.h * T + 20) { p.hearts = 0; lose(S); return S; }

    // Spikes
    const inset = { x: p.x + 2, y: p.y + 4, w: p.w - 4, h: p.h - 4 };
    for (let ty = Math.floor(inset.y / T); ty <= Math.floor((p.y + p.h) / T); ty++)
      for (let tx = Math.floor(inset.x / T); tx <= Math.floor((inset.x + inset.w) / T); tx++)
        if (at(S, tx, ty) === "^" && hit(inset, { x: tx * T + 2, y: ty * T + 7, w: 12, h: 9 })) hurt(S, tx * T + 8);

    // Tossing breakfast snags
    if (k.toss && !p.thrown && p.sausages > 0 && !p.throwing) {
      p.sausages--; p.throwing = 16; S.shots.push({ x: p.x + (p.dir > 0 ? 8 : -8), y: p.y + 4, w: 11, h: 8, vx: p.dir * 3.4 + p.vx * 0.4, vy: swim ? -0.6 : -2, t: 0 }); say(S, "toss", p.x, p.y);
    } else if (k.toss && !p.thrown && !p.sausages) say(S, "empty", p.x, p.y);
    p.thrown = !!k.toss;
    for (const s of S.shots) {
      s.t++; s.x += s.vx; s.y += s.vy; s.vy += S.mode === "land" ? 0.17 : 0.06;
      if (blocked(S, s.x, s.y, s.w, s.h)) { s.gone = true; say(S, "splat", s.x + 5, s.y + 4); }
      for (const f of S.foes) if (!s.gone && f.live && hit(s, box(f))) { s.gone = true; knock(S, f, Math.sign(s.vx)); say(S, "yum", f.x + 7, f.y); }
      if (s.t > 150) s.gone = true;
    }

    things(S, p); foes(S, p);
    if (S.boss) boss(S, p);
    S.shots = S.shots.filter((s) => !s.gone);
    return S;
  }

  const box = (f) => ({ x: f.x, y: f.y, w: FOES[f.k].w, h: FOES[f.k].h });

  function things(S, p) {
    for (const i of S.items) {
      if (i.up) { i.up--; continue; }
      if (i.got) continue;
      if (i.fall) { i.vy = Math.min(1.2, i.vy + 0.04); if (!blocked(S, i.x + 2, i.y + i.vy, 12, 15)) i.y += i.vy; }
      const size = i.k === "flag" ? { x: i.x + 2, y: i.y - 400, w: 12, h: 420 } : i.k === "lantern" ? { x: i.x, y: i.y - 40, w: 16, h: 60 } : i.k === "spring" ? { x: i.x - 2, y: i.y + 4, w: 20, h: 12 } : { x: i.x + 1, y: i.y + 1, w: 14, h: 14 };
      if (!hit(p, size)) continue;
      const cx = i.x + 8, cy = i.y + 8;
      if (i.k === "pancake") { i.got = true; pancake(S, cx, cy); }
      else if (i.k === "pearl") { i.got = true; S.pearls[i.n] = true; say(S, "pearl", cx, cy); }
      else if (i.k === "honey") { i.got = true; p.hearts = Math.min(3, p.hearts + 1); say(S, "heart", cx, cy); }
      else if (i.k === "sausages") { i.got = true; p.sausages = Math.min(9, p.sausages + 3); say(S, "sausages", cx, cy); }
      else if (i.k === "snag") { i.got = true; p.sausages = Math.min(9, p.sausages + 1); say(S, "sausages", cx, cy); }
      else if (i.k === "lantern") { if (!i.on) { i.on = true; S.check = { x: i.x + 1, y: i.y + T - p.h }; p.hearts = 3; say(S, "lantern", cx, i.y - 10); } }
      else if (i.k === "spring") { if (p.vy > 0.5 || (p.ground && p.y + p.h <= i.y + T)) { p.vy = S.mode === "land" ? -8 : -5.6; p.rise = false; p.ground = false; p.ride = -1; p.y = Math.min(p.y, i.y + 4 - p.h); i.t = S.t; say(S, "spring", cx, i.y); } }
      else if (i.k === "flag") { S.over = "won"; say(S, "won", cx, p.y); }
    }
  }

  function foes(S, p) {
    for (const f of S.foes) {
      const F = FOES[f.k];
      if (!f.live) { if (f.out) { f.out++; f.x += f.vx; f.vy += 0.2; f.y += f.vy; if (f.out > 90) f.out = 0; } continue; }
      if (Math.abs(f.x - p.x) > 420) continue; // asleep until Finn is near
      if (F.walks) {
        f.vy = Math.min(4, f.vy + (S.mode === "land" ? 0.3 : 0.12));
        const o = { x: f.x, y: f.y, w: F.w, h: F.h };
        const down = slide(S, o, 0, f.vy, true).down; if (down) f.vy = 0;
        if (down) {
          const nx = f.dir > 0 ? o.x + F.w + 1 : o.x - 1, below = at(S, Math.floor(nx / T), Math.floor((o.y + F.h + 2) / T));
          if (F.turns && !SOLID.has(below) && below !== "=") f.dir *= -1;
          else if (slide(S, o, f.dir * F.walks, 0).x) f.dir *= -1;
        }
        f.x = o.x; f.y = o.y;
        if (f.y > S.h * T + 40) f.live = false;
      } else if (F.flies) {
        const a = (S.t + f.p) / 90, x = f.x0 + Math.sin(a) * f.r; f.dir = Math.cos(a) > 0 ? 1 : -1; f.x = x; f.y = f.y0 + Math.sin(a * 3) * (f.k === "puffer" ? 3 : 7);
      } else if (F.bobs) f.y = f.y0 + Math.sin((S.t + f.p) / 55) * f.r;
      const b = box(f);
      if (S.over || !hit({ x: p.x + 1, y: p.y + 2, w: p.w - 2, h: p.h - 2 }, b)) continue;
      if (F.stomp && p.vy > 0.1 && p.y + p.h - b.y < 10 + Math.max(0, p.vy)) {
        p.vy = p.held ? -MOVES[S.mode].jump * 0.95 : -MOVES[S.mode].jump * 0.6; p.rise = false; p.coyote = 0;
        f.live = false; f.out = f.k === "minion" ? 0 : 1; f.vx = 0; f.vy = 0; f.flat = S.t; say(S, "stomp", b.x + b.w / 2, b.y, f.k);
      } else hurt(S, b.x + b.w / 2);
    }
  }

  // The way back closes while Finn faces Flynn
  function gate(S, c) { const x = S.level.arena.x; for (let y = 0; y < S.level.boss.gate; y++) S.map[y * S.w + x] = c; }

  // Mr. Flynn: dodge his charge, toss him a snag, then bounce on his head while he is busy eating.
  function boss(S, p) {
    const b = S.boss, L = S.level.boss, face = () => { b.dir = p.x + 6 < b.x + b.w / 2 ? -1 : 1; };
    if (b.state === "beaten") { b.timer++; if (b.timer === 90) say(S, "rage", b.x, b.y); if (b.timer > 100) { b.y -= 1.6; b.x += 0.7; } if (b.timer > 260 && !S.over) { S.over = "won"; say(S, "won", p.x, p.y); } return; }
    if (p.x > L.wake * T && !S.shut) { S.shut = true; gate(S, "#"); say(S, "gate", S.level.arena.x * T, 0); }
    b.vy = Math.min(3, b.vy + 0.13);
    const speed = 1 + (L.hp - b.hp) * 0.22;
    if (b.hurt) b.hurt--;
    if (p.x < L.wake * T && b.state === "wait") { b.timer = 60; }
    else if (b.state === "wait") { b.vx = 0; face(); if (--b.timer <= 0) { b.state = "walk"; b.timer = 80; } }
    else if (b.state === "walk") { face(); b.vx = b.dir * 0.7 * speed; if (--b.timer <= 0) { b.state = b.next === "leap" ? "leap" : "ready"; b.next = b.next === "leap" ? "dash" : "leap"; b.timer = 45; b.vx = 0; if (b.state === "leap") { face(); b.vy = -3.7; b.vx = Math.max(-1.9, Math.min(1.9, (p.x - b.x) / 62)); say(S, "leap", b.x, b.y); } else say(S, "grr", b.x + 12, b.y); } }
    else if (b.state === "ready") { b.vx = 0; if (--b.timer <= 0) { face(); b.state = "dash"; b.timer = 75; } }
    else if (b.state === "dash") { b.vx = b.dir * 2.1 * speed; if (--b.timer <= 0) { b.state = "wait"; b.timer = 45; } }
    else if (b.state === "eat") { b.vx = 0; if (--b.timer <= 0) { b.state = "walk"; b.timer = 40; } }
    else if (b.state === "hurt") { b.vx *= 0.92; if (--b.timer <= 0) { b.state = "walk"; b.timer = 60; } }
    const r = slide(S, b, b.vx, 0); if (r.x && b.state === "dash") { b.state = "wait"; b.timer = 70; say(S, "crash", b.x + (b.dir > 0 ? 26 : 0), b.y + 20); }
    if (slide(S, b, 0, b.vy, false).down) { if (b.state === "leap" && b.vy > 0) { b.state = "wait"; b.timer = 40; say(S, "crash", b.x + 13, b.y + 38); } b.vy = 0; }

    for (const s of S.shots) if (!s.gone && hit(s, b) && !["eat", "hurt"].includes(b.state)) { s.gone = true; b.state = "eat"; b.timer = 210; b.vx = 0; say(S, "eat", b.x + 13, b.y + 10); }
    // The Duchess keeps him supplied from her submarine
    const to = L.drops[b.to % L.drops.length] * T; b.sub += Math.max(-1.5, Math.min(1.5, to - b.sub));
    if (S.shut && --b.drop <= 0 && b.sub === to) {
      b.drop = 180; b.to++;
      if (p.hearts === 1 && !S.items.some((i) => i.k === "honey" && i.fall && !i.got)) { S.items.push({ k: "honey", x: to + 24, y: 7 * T, vy: 0, fall: true, got: false }); say(S, "supply", to + 24, 7 * T); }
      if (S.items.filter((i) => i.k === "snag" && !i.got).length < 3 && p.sausages < 3) { S.items.push({ k: "snag", x: to, y: 7 * T, vy: 0, fall: true, got: false }); say(S, "supply", to, 7 * T); }
    }
    if (S.over || !hit({ x: p.x + 1, y: p.y + 2, w: p.w - 2, h: p.h - 2 }, b)) return;
    if (p.vy > 0.1 && p.y + p.h - b.y < 14 && b.state !== "hurt") {
      p.vy = -4; p.rise = false; p.vx = p.x + 6 < b.x + 13 ? -2 : 2; p.air = 12;
      if (b.state === "eat") {
        b.hp--; b.state = "hurt"; b.timer = 50; b.hurt = 50; say(S, "bosshit", b.x + 13, b.y);
        if (b.hp <= 0) { b.state = "beaten"; b.timer = 0; b.vx = 0; say(S, "beaten", b.x + 13, b.y); }
      } else say(S, "bonk", b.x + 13, b.y);
    } else if (b.state !== "eat" && b.state !== "hurt") hurt(S, b.x + 13);
  }

  globalThis.GAME = { T, FOES, SOLID, start, step, again, at, blocked };
})();
