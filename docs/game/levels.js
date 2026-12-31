// The five levels. Each g(width, ground row, "things") adds a stretch of ground; each gap(width) a hole.
// A thing is  symbol column , rows-above-ground(negative)  x repeats : options   e.g. "o3,-4x5" = five pancakes.
(() => {
  "use strict";
  const KIND = { o: "pancake", P: "pearl", L: "lantern", F: "flag", T: "spring", m: "minion", c: "crab", b: "bee", w: "gull", f: "puffer", j: "jelly", u: "urchin", D: "drop", M: "mover", Z: "sausages", Y: "honey" };

  function build(meta, h, make) {
    const cols = [], things = [], deco = [], L = { ...meta, h, things, deco, start: { x: 3, y: 0 } };
    let pearl = 0;
    const put = (x, y, c) => { while (cols.length <= x) cols.push(Array(h).fill(".")); if (y >= 0 && y < h) cols[x][y] = c; };
    const spec = (x0, top, text) => {
      for (const tok of (text || "").split(/\s+/).filter(Boolean)) {
        const m = /^(.)(-?\d+)(?:,(-?\d+))?(?:x(\d+))?(?::(.*))?$/.exec(tok);
        if (!m) throw Error("Bad thing in " + meta.name + ": " + tok);
        const [, c, col, off, rep, opt] = m, n = +(rep || 1), y = top + (off === undefined ? -1 : +off);
        for (let i = 0; i < n; i++) {
          const x = x0 + +col + i;
          if ("#?HSB=^".includes(c)) put(x, y, c);
          else if (c === "@") L.start = { x, y };
          else if (c === "*") deco.push({ k: opt, x, y });
          else {
            const o = { k: KIND[c], x, y };
            if (c === "P") o.n = pearl++;
            if (c === "M") { const [dx, dy, s, p] = opt.split("/").map(Number); Object.assign(o, { dx, dy, s, p: p || 0 }); }
            else if (opt) { const [r, p] = opt.split("/").map(Number); Object.assign(o, { r, p: p || 0 }); }
            things.push(o);
          }
        }
      }
    };
    const B = {
      g(w, top, text, roof = 0) {
        const x0 = cols.length;
        for (let x = x0; x < x0 + w; x++) { put(x, h - 1, "#"); for (let y = 0; y < h; y++) if (y >= top || y < roof) put(x, y, "#"); }
        spec(x0, top, text); return B;
      },
      gap(w, top, text, roof = 0) {
        const x0 = cols.length;
        for (let x = x0; x < x0 + w; x++) { put(x, 0, "."); for (let y = 0; y < roof; y++) put(x, y, "#"); }
        spec(x0, top || 14, text); return B;
      },
    };
    make(B, L, () => cols.length);
    L.w = cols.length; L.map = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < L.w; x++) L.map.push(cols[x][y]);
    return L;
  }

  const one = build({ name: "The Royal Letter", place: "The jungle", theme: "jungle", mode: "land", look: "finn", song: "adventure" }, 18, (B) => B
    .g(20, 14, "@8 *0:cabin *11:monkey *13:jaguar *16:sign o16,-1x3")
    .g(14, 14, "?3,-4 o7,-2x3 m11 *1:toucan,96")
    .g(8, 13, "o1,-1x3 *5:d_jungle0")
    .g(12, 14, "B2,-4 S3,-4 B4,-4 m8 o6,-1x2")
    .gap(3, 14, "o0,-4x3")
    .g(14, 14, "m5 m9 =6,-3x5 o6,-4x5 ?8,-7")
    .g(5, 12, "o1,-1x3").g(5, 10, "^2").g(6, 12, "m3")
    .gap(3, 12, "o0,-4x3")
    .g(12, 13, "L2 ^7x2 o6,-4x4 b10,-4:2")
    .gap(4, 13, "o1,-4x2").g(3, 13, "").gap(4, 13, "o1,-4x2")
    .g(18, 14, "T3 =6,-7x5 P8,-9 o6,-8x2 o9,-8x2 m9 m13 ?14,-4 H16,-4")
    .g(6, 12, "b3,-3:3 o1,-1x4")
    .gap(10, 13, "M1,-1:5/0/260 o2,-4x6")
    .g(10, 13, "m5 #7,-1x3 #8,-2x2 #9,-3")
    .g(8, 9, "o1,-1x4 b5,-4:2 B3,-4 B4,-4")
    .g(12, 14, "L2 P0,-2 o4,-1x3 m9 B6,-4 ?7,-4 B8,-4")
    .g(12, 14, "^3x2 =2,-3x4 o2,-4x4 ^8x2 =7,-3x4 o7,-4x4")
    .gap(3, 14).g(4, 12, "m2").gap(3, 14, "o0,-6x3").g(4, 10, "o0,-1x3").gap(4, 12, "")
    .g(16, 14, "b6,-3:3 b12,-3:2/60 T14 S8,-4")
    .g(10, 8, "o1,-1x4 P6,-5 =5,-3x3 m7")
    .g(20, 14, "o2,-1x3 *5:sign F12 *9:d_jungle1 *17:toucan,96"));

  const two = build({ name: "Koonya Beach", place: "Cliffs and surf", theme: "beach", mode: "land", look: "finn", song: "adventure" }, 20, (B) => B
    .g(16, 16, "@3 *6:sign o9,-1x3 c14")
    .g(8, 14, "o2,-1x4").g(8, 12, "c4 ?3,-4 ?5,-4")
    .gap(3, 12, "o0,-4x3")
    .g(12, 14, "w6,-4:3 ^5x2 o4,-4x4 Z9")
    .gap(13, 14, "D1,-1 D5,-2 D9,-1 o2,-4x2 o6,-5x2 o10,-4x2")
    .g(8, 13, "c5 S2,-4")
    .g(5, 10, "o1,-1x3").g(5, 7, "o1,-1x3 w2,-4:2").g(4, 4, "P2 *0:d_beach0")
    .g(10, 16, "o1,-2x2 L5 o7,-1x2")
    .gap(11, 15, "M1,-1:0/-5/220 M6,-5:0/5/220 o2,-8x2 o7,-9x2")
    .g(12, 12, "c4 c8 =4,-3x4 H5,-7 o4,-4 o6,-4x2")
    .gap(3, 12, "w1,-3:3 o0,-5x3").g(3, 12, "^1").gap(3, 12, "o0,-5x3")
    .g(14, 13, "m4 m7 c11 B5,-4 ?6,-4 B7,-4 ?8,-4")
    .g(4, 16, "P1").g(6, 16, "T4 o1,-1x2").g(9, 9, "o2,-1x4 w5,-3:2 c6")
    .gap(16, 12, "D1,-2 M5,-3:5/0/260 D13,-3 o6,-6x5 w9,-8:4")
    .g(10, 14, "L3 S6,-4 o7,-1x2")
    .g(12, 14, "^2x8 =2,-3x2 =6,-4x2 o2,-4x2 o6,-5x2")
    .g(6, 11, "c3 o1,-1x3")
    .gap(12, 12, "=2,0x2 =6,-2x2 =10,-1x1 P6,-6 o2,-1x2 w5,-5:4/30")
    .g(12, 13, "c4 m8 c10 ?5,-4 ?6,-4")
    .g(26, 16, "o1,-1x4 F10 *15:duchess *20:d_beach0 *22:d_beach1"));

  const three = build({ name: "The Kelp Forest", place: "Under the waves", theme: "kelp", mode: "swim", look: "diver", song: "main" }, 22, (B) => B
    .g(18, 19, "@3,-9 *12:d_kelp0 o8,-9x4 o13,-7x3")
    .g(14, 17, "f7,-7:3 o4,-4x3 u10 Z2,-1")
    .g(8, 13, "o1,-3x5 =2,-7x3")
    .g(14, 19, "u3 u5 j9,-7:3 P4,-1 o2,-3x4")
    .g(12, 18, "f5,-4:3 o3,-6x5", 4)
    .g(10, 17, "j5,-5:2 S2,-6 o7,-3x3", 7)
    .g(10, 13, "o2,-2x5 u8", 5)
    .g(14, 19, "L3 m9 o6,-3x3 ?6,-7 ?8,-7")
    .g(4, 9, "o0,-2x4").g(10, 19, "P5,-1 u2 u8 f5,-7:2")
    .g(4, 12, "o0,-2x4", 3).g(12, 19, "j3,-8:4 j8,-8:4/90 o5,-6x2 H5,-12", 3)
    .g(16, 16, "f4,-3:2 f10,-6:3/60 o2,-5x8 u7 u13", 5)
    .g(6, 11, "^1x4 o1,-3x4", 2)
    .g(14, 19, "Z3 j5,-6:3 =7,-8x4 o7,-9x4 f10,-4:3")
    .g(12, 17, "o2,-2x4 m8", 11)
    .g(12, 19, "L2 o5,-4x4 ?8,-8")
    .g(5, 14, "u2", 6).g(8, 19, "j4,-7:3 o2,-3x4", 6).g(5, 14, "u2", 6).g(8, 19, "f4,-5:2 o2,-9x4 P4,-1 ^2 ^6", 6).g(5, 14, "o1,-3x3", 6)
    .g(16, 18, "f4,-9:3 f8,-5:3/45 f12,-9:3/90 o3,-7x10 u6 u11")
    .g(20, 19, "o2,-6x5 F12 *8:sign *16:d_kelp0 *3:d_kelp2"));

  const four = build({ name: "Glowing Caverns", place: "Lantern-light only", theme: "cave", mode: "moon", look: "diver", song: "main", dark: true }, 22, (B) => B
    .g(18, 18, "@3 *6:sign o9,-1x4 m14 *16:d_cave2", 4)
    .g(8, 15, "o2,-3x4", 4)
    .gap(6, 16, "o1,-5x4", 4)
    .g(12, 16, "c5 c9 ?4,-5 S6,-5 B8,-5", 4)
    .gap(8, 16, "M1,-1:4/0/240 o2,-5x4", 5)
    .g(10, 14, "^3x3 o3,-6x3 j8,-6:2", 3)
    .g(6, 10, "o1,-1x4", 2).g(4, 6, "P2", 1)
    .g(12, 18, "L6 o1,-8 o2,-6 o3,-4 m10", 3)
    .g(8, 18, "^0x8 =1,-4x2 =5,-7x2 o1,-5x2 o5,-8x2", 3)
    .g(8, 13, "c3 c6 o2,-2x4", 3)
    .gap(16, 14, "D1,-1 D6,-3 D11,-1 o2,-5x2 o7,-7x2 o12,-5x2 j9,0:3", 3)
    .g(10, 15, "u3 u7 H5,-5 o4,-1x2", 4)
    .g(10, 18, "T7 o1,-1x4 m4 Z3,-1", 3)
    .g(8, 9, "o1,-2x5 c5", 2)
    .gap(7, 12, "P3,2 =2,3x3 o2,-4x3", 2)
    .g(12, 14, "L3 m7 m9 ?8,-5 ?9,-5", 4)
    .gap(14, 14, "M1,-1:0/-5/260 M6,-5:0/5/260 M10,-1:0/-4/200 o2,-9x2 o7,-9x2 o11,-8x2", 2)
    .g(8, 12, "^2 ^5 j3,-5:2 o3,-3x2", 2)
    .g(12, 18, "u2 u4 u6 =2,-4x5 o2,-5x5 S9,-5", 4)
    .g(5, 15, "", 3).g(5, 12, "c2", 3).g(5, 9, "o1,-1x3 P2,-5", 2)
    .gap(9, 12, "D1,-1 D5,1 o2,-4 o6,-2", 2)
    .g(20, 17, "m4 o6,-1x4 F13 *10:d_cave0 *16:d_cave1", 4));

  const five = build({ name: "The Ocean Floor", place: "Mr. Flynn awaits", theme: "floor", mode: "moon", look: "diver", song: "main", bossSong: "adventure" }, 18, (B, L, x) => {
    B.g(16, 14, "@3 *6:sign o8,-1x4 *13:d_floor2")
      .g(8, 12, "m4 o2,-3x4").gap(5, 13, "o1,-5x3")
      .g(12, 14, "c4 c8 S6,-5 ?7,-5 P10,-1")
      .g(6, 11, "u3 o1,-4x4").gap(7, 12, "M1,-1:3/0/200 P3,-6")
      .g(14, 14, "m5 m9 =5,-4x4 o5,-5x4 P7,-7 Z2")
      .g(8, 14, "L3 H5,-5");
    const a = x();
    B.g(1, 14).g(26, 14, "=3,-4x4 =19,-4x4 *12:seahorse Z6").g(1, 2);
    L.arena = { x: a, w: 28 };
    L.boss = { x: a + 20, y: 11, hp: 3, gate: 14, wake: a + 4, drops: [a + 5, a + 21, a + 9, a + 17] };
  });

  globalThis.LEVELS = [one, two, three, four, five];
})();
