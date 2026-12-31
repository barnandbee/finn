#!/usr/bin/env node
// Plays every level by itself to prove it can be finished, and that every golden pearl can be reached.
// Run: node tools/game_check.js [level number]
"use strict";
const path = require("path"), dir = path.join(__dirname, "../docs/game/");
require(dir + "engine.js"); require(dir + "levels.js");
const { start, step, T } = GAME;

const KEYS = [{ right: 1 }, { right: 1, jump: 1 }, { left: 1 }, { left: 1, jump: 1 }, {}, { jump: 1 }];
const clone = (S) => ({
  ...S, map: S.map, events: [], p: { ...S.p }, foes: S.foes.map((f) => ({ ...f })), items: S.items.map((i) => ({ ...i })), movers: S.movers.map((m) => ({ ...m })),
  shots: S.shots.map((s) => ({ ...s })), pearls: S.pearls.slice(), check: { ...S.check }, boss: S.boss && { ...S.boss },
});

// Best-first search from one state to a goal. The bot never throws and must not get hurt.
function search(S0, goal, score, limit = 60000) {
  const open = [], seen = new Set(), swim = S0.mode === "swim";
  const push = (n) => { let i = open.length; open.push(n); while (i) { const j = (i - 1) >> 1; if (open[j].f <= n.f) break; open[i] = open[j]; i = j; } open[i] = n; };
  const pop = () => { const r = open[0], n = open.pop(); if (open.length) { let i = 0; for (;;) { let j = 2 * i + 1; if (j >= open.length) break; if (j + 1 < open.length && open[j + 1].f < open[j].f) j++; if (open[j].f >= n.f) break; open[i] = open[j]; i = j; } open[i] = n; } return r; };
  push({ S: S0, f: score(S0), g: 0 });
  let far = 0;
  for (let n = 0; open.length && n < limit; n++) {
    const cur = pop();
    for (const key of KEYS) {
      const S = clone(cur.S); S.map = cur.S.map.slice();
      let done = false;
      for (let i = 0; i < 8 && !done; i++) { step(S, swim && key.jump ? { ...key, jump: i < 4 } : key); if (S.p.hearts < cur.S.p.hearts || S.over === "lost") break; done = goal(S); }
      if (done) return { S, n, g: cur.g + 1 };
      if (S.over || S.p.hearts < cur.S.p.hearts) continue;
      const p = S.p, id = [p.x >> 3, p.y >> 3, Math.round(p.vy), Math.round(p.vx), p.ground, p.held, S.movers.length ? (S.t >> 4) % 16 : 0].join();
      if (seen.has(id)) continue;
      seen.add(id); far = Math.max(far, p.x);
      push({ S, g: cur.g + 1, f: score(S) + (cur.g + 1) * 3 });
    }
  }
  return { fail: true, far: Math.round(far / T) };
}

function fight(S, L, f) {
  const p = S.p, b = S.boss, dx = b.x + 13 - (p.x + 6), k = {};
  const go = (x) => { if (x > p.x + 9) k.right = 1; else if (x < p.x + 3) k.left = 1; };
  if (!S.shut) { k.right = 1; return k; }
  if (b.state === "eat") { go(b.x + 13); k.jump = p.ground ? !p.held && Math.abs(dx) < 60 : p.vy < 0; }
  else if (Math.abs(dx) < 90 && b.state !== "hurt") { k[p.x < (L.arena.x + 14) * T ? "right" : "left"] = 1; k.jump = p.ground ? !p.held && Math.abs(dx) < 80 : p.vy < 0; }
  else if (p.sausages) { k[dx > 0 ? "right" : "left"] = 1; k.toss = p.dir === Math.sign(dx) && f % 20 < 5; }
  else {
    const it = S.items.filter((i) => !i.got && ["snag", "sausages"].includes(i.k) && i.x > L.arena.x * T).sort((m, n) => Math.abs(m.x - p.x) - Math.abs(n.x - p.x))[0];
    if (it) { go(it.x + 8); if (it.y < p.y - 20 && Math.abs(it.x - p.x) < 40) k.jump = p.ground ? !p.held : true; }
  }
  return k;
}

let bad = 0;
const only = +process.argv[2];
LEVELS.forEach((L, i) => {
  if (only && only !== i + 1) return;
  const t0 = Date.now(), log = (ok, text) => { if (!ok) bad++; console.log(`${ok ? "ok  " : "FAIL"} ${i + 1} ${L.name}: ${text}`); };
  let S = start(L); S.p.hearts = 3;
  const stops = [...L.things.filter((o) => o.k === "lantern").map((o) => o.x), L.boss ? L.boss.wake : L.things.find((o) => o.k === "flag").x];
  const pearls = L.things.filter((o) => o.k === "pearl");
  if (pearls.length !== 3) log(false, `${pearls.length} pearls`);
  let from = 0;
  for (const x of stops) {
    for (const o of pearls.filter((o) => o.x >= from && o.x < x)) {
      const r = search(clone(S), (Q) => Q.pearls[o.n], (Q) => Math.abs(Q.p.x - o.x * T) + Math.abs(Q.p.y - o.y * T));
      log(!r.fail, `pearl ${o.n + 1} at column ${o.x} ${r.fail ? "NOT reached, got to column " + r.far : "reached"}`);
    }
    const r = search(S, (Q) => (L.boss || x !== stops[stops.length - 1] ? Q.p.x >= x * T && Q.p.ground : Q.over === "won"), (Q) => (x * T - Q.p.x) * 1.2);
    log(!r.fail, `column ${from} to ${x} ${r.fail ? "BLOCKED, got to column " + r.far : "clear"}`);
    if (r.fail) return;
    S = r.S; S.p.hearts = 3; from = x;
  }
  if (L.boss) { // a simple player: fetch a snag, toss it at Flynn, bounce on him while he eats. Many fights, each timed differently.
    const S1 = S, times = [], lostAll = []; let won = 0; const N = 40;
    for (let r = 0; r < N; r++) {
      S = clone(S1); S.map = S1.map.slice(); let lost = 0, f = 0;
      for (let w = 0; w < r * 7; w++) step(S, {});
      for (; f < 60 * 240 && S.over !== "won"; f++) { step(S, fight(S, L, f)); if (S.over === "lost") { lost++; GAME.again(S); } }
      if (S.over === "won") won++; times.push(Math.round(f / 60)); lostAll.push(lost);
    }
    times.sort((m, n) => m - n);
    log(won === N, `Flynn beaten in ${won} of ${N} fights, ${times[0]} to ${times[N - 1]}s, middle ${times[N >> 1]}s, ${lostAll.filter(Boolean).length} fights needed a restart`);
  }
  console.log(`     about ${Math.round(S.t / 60)}s of play, ${S.total} pancakes, checked in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
});
process.exit(bad ? 1 : 0);
