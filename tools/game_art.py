#!/usr/bin/env python3
"""Draws all the pixel art for docs/game. Run: python3 tools/game_art.py"""
import json, math, random
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "docs" / "game"
INK = "#1b1426"
sprites = {}


def rgb(c):
    c = c.lstrip("#")
    if len(c) == 3: c = "".join(ch * 2 for ch in c)
    return tuple(int(c[i:i + 2], 16) for i in (0, 2, 4)) + (255,)


def mix(a, b, t):
    a, b = rgb(a), rgb(b)
    return "#%02x%02x%02x" % tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))


class Pic:
    def __init__(s, w, h):
        s.w, s.h = w, h
        s.im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        s.d = ImageDraw.Draw(s.im)

    def px(s, c, *pts):
        for x, y in pts:
            if 0 <= x < s.w and 0 <= y < s.h: s.im.putpixel((int(x), int(y)), rgb(c))

    def rect(s, c, x, y, w, h): s.d.rectangle((x, y, x + w - 1, y + h - 1), fill=rgb(c))
    def ell(s, c, x, y, w, h): s.d.ellipse((x, y, x + w - 1, y + h - 1), fill=rgb(c))
    def poly(s, c, *p): s.d.polygon(p, fill=rgb(c))
    def line(s, c, *p, w=1): s.d.line(p, fill=rgb(c), width=w)

    def rows(s, x, y, text, pal):
        for j, r in enumerate(text.strip("\n").split("\n")):
            for i, ch in enumerate(r):
                if ch in pal: s.px(pal[ch], (x + i, y + j))

    def outline(s, c=INK):
        src = s.im.copy(); a = src.load()
        for y in range(s.h):
            for x in range(s.w):
                if a[x, y][3] == 0 and any(0 <= x + i < s.w and 0 <= y + j < s.h and a[x + i, y + j][3]
                                           for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                    s.im.putpixel((x, y), rgb(c))
        return s

    def paste(s, o, x, y): s.im.alpha_composite(o.im if isinstance(o, Pic) else o, (x, y)); return s
    def save(s, name): sprites[name] = s.im; return s


# ---------------------------------------------------------------- the box people

FINN = dict(face="#38b6ee", hi="#8be2ff", side="#1a7fc0", horn="#2c2836", horn2="#6a6478", nose="#7a4fc0",
            cheek="#f58fb0", vest="#8a35b8", vest2="#5f1f88", limb="#2a9ddc", foot="#1a7fc0")
FLYNN = dict(face="#f2701d", hi="#ffa650", side="#b8420c", horn="#e8d6b0", horn2="#fff6dc", nose="#d2520f",
             cheek="#d2520f", vest="#8a35b8", vest2="#5f1f88", limb="#f2701d", foot="#5a3018")


def eyes(p, x, y, look, mood, gap=6, big=0):
    for i, ex in enumerate((x, x + gap)):
        if mood == "blink":
            p.line(INK, ex, y + 3, ex + 3, y + 3)
        elif mood == "ouch":
            p.px(INK, (ex, y + 1), (ex + 1, y + 2), (ex + 2, y + 3), (ex + 2, y + 1), (ex, y + 3))
        else:
            p.rect("#ffffff", ex, y, 4 + big, 5 + big)
            p.rect(INK, ex + 1 + look, y + 1 + big, 2, 3)
            p.px("#ffffff", (ex + 1 + look, y + 1 + big))


def horns(p, xl, xr, y, c, c2, s=1):
    shape = [(0, 0), (-1, 0), (-2, -1), (-3, -1), (-3, -2), (-4, -2), (-4, -3), (-4, -4), (-3, -5), (-1, -1), (-2, -2), (-3, -3), (-3, -4), (0, -1), (0, 1), (-1, 1), (-2, 0)]
    if s > 1: shape += [(-5, -3), (-5, -4), (-4, -5), (-4, -6), (-3, -6), (-5, -5), (-1, -2), (-2, -3), (-3, 0), (-1, 2), (0, 2), (-4, -1), (-2, 1), (-3, -7)]
    for dx, dy in shape:
        p.px(c, (xl + dx, y + dy), (xr - dx, y + dy))
    for dx, dy in ((-3, -3), (-3, -4), (-2, -2)):
        p.px(c2, (xl + dx, y + dy), (xr - dx, y + dy))


def limb(p, c, hand, *pts, w=2):
    p.line(c, *pts, w=w)
    x, y = pts[-2:]
    p.rect(hand, x - 1, y - 1, 3, 3)


LEGS = {  # (left foot dx, lift), (right foot dx, lift)
    "stand": ((-3, 0), (3, 0)), "w0": ((-6, 1), (5, 0)), "w1": ((-3, 2), (2, 0)), "w2": ((4, 0), (-5, 1)), "w3": ((2, 0), (-2, 2)),
    "jump": ((-5, 3), (4, 1)), "fall": ((-5, 1), (5, 2)),
}
ARMS = {"stand": ((-5, 6), (5, 6)), "w0": ((-5, 4), (6, 3)), "w1": ((-4, 6), (5, 5)), "w2": ((-6, 3), (5, 4)), "w3": ((-5, 5), (4, 6)),
        "jump": ((-6, -3), (6, -4)), "fall": ((-7, -2), (7, -2)), "throw": ((-5, 4), (8, -2)), "hurt": ((-7, -3), (7, -3)),
        "cheer": ((-6, -6), (6, -6))}


def finn(pose, mood="ok", arms=None, bob=0):
    p = Pic(32, 38); K = FINN; b = bob
    cx = 15
    (lx, ll), (rx, rl) = LEGS[pose if pose in LEGS else "stand"]
    (ax, ay), (bx, by) = ARMS[arms or pose]
    limb(p, K["side"], K["side"], cx - 6, 24 + b, cx - 6 + ax // 2, 26 + b, cx - 5 + ax, 23 + ay + b)
    for hx, f, l in ((cx - 3, lx, ll), (cx + 3, rx, rl)):
        fx = cx + f
        p.line(K["limb"], hx, 28 + b, fx, 34 - l, w=2)
        p.rect(K["foot"], fx - 1, 34 - l, 5, 2)
    p.rect(K["face"], cx - 7, 6 + b, 14, 23)
    p.poly(K["hi"], cx - 7, 6 + b, cx - 5, 4 + b, cx + 9, 4 + b, cx + 6, 6 + b)
    p.poly(K["side"], cx + 7, 6 + b, cx + 9, 4 + b, cx + 9, 26 + b, cx + 7, 28 + b)
    p.rect(K["hi"], cx - 7, 7 + b, 1, 14)
    p.rect(K["vest"], cx - 7, 21 + b, 14, 8); p.poly(K["vest2"], cx + 7, 21 + b, cx + 9, 19 + b, cx + 9, 26 + b, cx + 7, 28 + b)
    p.poly("#fdf6e6", cx - 2, 21 + b, cx + 4, 21 + b, cx + 1, 25 + b)
    p.px("#f0c14b", (cx + 1, 26 + b), (cx + 1, 28 + b))
    p.rect(INK, cx - 2, 20 + b, 2, 3); p.rect(INK, cx + 2, 20 + b, 2, 3); p.rect("#554a66", cx, 21 + b, 2, 1)
    horns(p, cx - 7, cx + 9, 6 + b, K["horn"], K["horn2"])
    eyes(p, cx - 4, 8 + b, 1, mood, 7)
    p.line(INK, cx - 4, 6 + b, cx - 1, 6 + b); p.line(INK, cx + 3, 6 + b, cx + 6, 6 + b)
    p.rect(K["nose"], cx + 1, 12 + b, 3, 4); p.px("#b28be8", (cx + 1, 12 + b))
    p.rect(K["cheek"], cx - 5, 14 + b, 3, 2); p.rect(K["cheek"], cx + 5, 14 + b, 2, 2)
    if mood in ("wow", "ouch"): p.rect("#7c1f3a", cx, 17 + b, 4, 3)
    else:
        p.line(INK, cx - 2, 17 + b, cx + 5, 17 + b); p.rect("#7c1f3a", cx - 1, 18 + b, 5, 1); p.rect("#ffffff", cx, 17 + b, 3, 1)
    limb(p, K["limb"], K["hi"], cx + 6, 24 + b, cx + 6 + bx // 2, 25 + b, cx + 6 + bx, 23 + by + b)
    return p.outline()


SUIT = dict(c="#e2cfa2", hi="#f8ecc8", lo="#b2976a", belt="#7a4a22", boot="#4a4a5c", brass="#d99a2b", brass2="#8f5a14", brasshi="#ffdb7a")


def diver(pose, mood="ok", arms=None, bob=0, swim=None):
    p = Pic(32, 38); K = SUIT; b = bob; cx = 15
    (lx, ll), (rx, rl) = LEGS[pose if pose in LEGS else "stand"]
    (ax, ay), (bx, by) = ARMS[arms or pose]
    p.rect(K["brass2"], cx - 11, 20 + b, 4, 9); p.rect(K["brass"], cx - 11, 21 + b, 2, 6)
    limb(p, K["lo"], K["boot"], cx - 5, 23 + b, cx - 5 + ax // 2, 25 + b, cx - 4 + ax, 23 + ay + b, w=3)
    for hx, f, l in ((cx - 3, lx, ll), (cx + 3, rx, rl)):
        fx = cx + f
        p.line(K["c"], hx, 28 + b, fx, 33 - l, w=4)
        p.rect(K["boot"], fx - 2, 33 - l, 6, 3); p.px("#8a8aa0", (fx + 2, 33 - l))
    p.rect(K["c"], cx - 6, 20 + b, 13, 10); p.rect(K["hi"], cx - 6, 21 + b, 2, 6); p.rect(K["lo"], cx + 5, 21 + b, 2, 8)
    p.rect(K["belt"], cx - 6, 26 + b, 13, 2); p.rect(K["brasshi"], cx, 26 + b, 3, 2)
    p.ell(K["brass2"], cx - 10, 1 + b, 22, 21); p.ell(K["brass"], cx - 9, 1 + b, 20, 19)
    p.line(K["brasshi"], cx - 7, 6 + b, cx - 3, 2 + b, w=2)
    p.rect(K["brass2"], cx - 2, 0 + b, 6, 2)
    p.rect(K["brass2"], cx - 7, 20 + b, 16, 2); p.px(K["brasshi"], *[(cx - 6 + i * 3, 20 + b) for i in range(5)])
    p.ell(K["brass2"], cx - 6, 3 + b, 17, 16); p.ell("#38b6ee", cx - 5, 4 + b, 15, 14)
    p.line("#8be2ff", cx - 2, 5 + b, cx + 3, 5 + b)
    horns(p, cx - 9, cx + 11, 6 + b, FINN["horn"], FINN["horn2"])
    eyes(p, cx - 2, 7 + b, 1, mood, 6)
    p.rect(FINN["nose"], cx + 2, 11 + b, 3, 3); p.px("#b28be8", (cx + 2, 11 + b))
    p.px(FINN["cheek"], (cx - 3, 13 + b), (cx - 2, 13 + b), (cx + 7, 13 + b), (cx + 8, 13 + b))
    if mood in ("wow", "ouch"): p.rect("#7c1f3a", cx + 1, 14 + b, 4, 3)
    else: p.line(INK, cx, 15 + b, cx + 6, 15 + b); p.rect("#ffffff", cx + 1, 15 + b, 4, 1); p.rect("#7c1f3a", cx + 2, 16 + b, 3, 1)
    p.px("#ffffff", (cx + 7, 6 + b), (cx + 8, 7 + b), (cx + 8, 8 + b))
    limb(p, K["c"], K["boot"], cx + 6, 23 + b, cx + 6 + bx // 2, 25 + b, cx + 6 + bx, 23 + by + b, w=3)
    return p.outline()


def flynn(pose, mood="angry", arms=None, bob=0):
    p = Pic(48, 52); K = FLYNN; b = bob; cx = 23
    (lx, ll), (rx, rl) = LEGS[pose if pose in LEGS else "stand"]
    (ax, ay), (bx, by) = ARMS[arms or pose]
    if arms in ("cheer", "hurt"): ay = by = -12
    p.rect("#8f5a14", cx - 17, 24 + b, 7, 15); p.rect("#d99a2b", cx - 17, 25 + b, 4, 12); p.rect("#ffdb7a", cx - 16, 26 + b, 1, 9); p.rect("#6a6478", cx - 15, 21 + b, 3, 3)
    limb(p, K["side"], K["side"], cx - 10, 33 + b, cx - 10 + ax, 36 + b, cx - 9 + int(ax * 1.4), 33 + int(ay * 1.4) + b, w=3)
    for hx, f, l in ((cx - 5, lx, ll), (cx + 5, rx, rl)):
        fx = cx + int(f * 1.5)
        p.line(K["limb"], hx, 40 + b, fx, 47 - l, w=4)
        p.rect(K["foot"], fx - 2, 47 - l, 8, 3)
    p.rect(K["face"], cx - 11, 8 + b, 22, 33)
    p.poly(K["hi"], cx - 11, 8 + b, cx - 8, 5 + b, cx + 14, 5 + b, cx + 10, 8 + b)
    p.poly(K["side"], cx + 11, 8 + b, cx + 14, 5 + b, cx + 14, 37 + b, cx + 11, 40 + b)
    p.rect(K["hi"], cx - 11, 9 + b, 2, 18)
    p.px(K["side"], (cx - 7, 11 + b), (cx + 8, 25 + b), (cx - 8, 25 + b), (cx - 6, 27 + b), (cx + 6, 10 + b))
    p.rect(K["vest"], cx - 11, 30 + b, 22, 11); p.poly(K["vest2"], cx + 11, 30 + b, cx + 14, 27 + b, cx + 14, 37 + b, cx + 11, 40 + b)
    p.poly("#fdf6e6", cx - 4, 30 + b, cx + 6, 30 + b, cx + 1, 36 + b); p.px("#f0c14b", (cx + 1, 37 + b), (cx + 1, 40 + b))
    p.poly(INK, cx - 4, 28 + b, cx + 1, 30 + b, cx - 4, 33 + b); p.poly(INK, cx + 6, 28 + b, cx + 1, 30 + b, cx + 6, 33 + b)
    horns(p, cx - 11, cx + 14, 8 + b, K["horn"], K["horn2"], 2)
    eyes(p, cx - 6, 12 + b, 1, "ouch" if mood == "ouch" else mood, 10, 1)
    if mood == "angry":
        p.line(INK, cx - 8, 9 + b, cx - 1, 13 + b, w=2); p.line(INK, cx + 11, 9 + b, cx + 4, 13 + b, w=2)
    else:
        p.line(INK, cx - 8, 11 + b, cx - 2, 9 + b, w=2); p.line(INK, cx + 10, 11 + b, cx + 5, 9 + b, w=2)
    p.rect(K["nose"], cx, 17 + b, 4, 5); p.px(K["hi"], (cx, 17 + b), (cx + 1, 17 + b))
    if mood == "eat": p.rect("#7c1f3a", cx - 2, 25 + b, 7, 3); p.rect("#c4562e", cx + 1, 25 + b, 9, 3); p.px("#ffb27a", (cx + 3, 25 + b), (cx + 6, 25 + b))
    elif mood == "angry": p.rect("#ffffff", cx - 2, 25 + b, 7, 2)
    else: p.rect("#7c1f3a", cx - 1, 25 + b, 5, 4)
    p.rows(cx - 9, 20 + b, """
.k................k.
k.................k.
k..kkkkk...kkkkk..k.
kkkkkkkkkkkkkkkkkkk.
.kkkkkk.....kkkkkk..
""", {"k": INK})
    limb(p, K["limb"], K["hi"], cx + 10, 33 + b, cx + 10 + bx // 2, 35 + b, cx + 10 + int(bx * 1.4), 33 + int(by * 1.4) + b, w=3)
    return p.outline()


def people():
    for nm, f in (("finn", finn), ("diver", diver)):
        f("stand").save(nm + "_idle0"); f("stand", bob=1).save(nm + "_idle1"); f("stand", "blink").save(nm + "_blink")
        for i in range(4): f(f"w{i}", bob=i % 2).save(f"{nm}_walk{i}")
        f("jump", "wow").save(nm + "_jump"); f("fall").save(nm + "_fall"); f("stand", arms="throw").save(nm + "_throw")
        f("fall", "ouch", "hurt").save(nm + "_hurt"); f("jump", arms="cheer").save(nm + "_cheer")
    for i in range(3):  # swimming: lean the diver forward and kick
        K = SUIT; q = Pic(44, 36); k = (-3, 0, 3)[i]
        q.poly(K["brass2"], 7, 14, 17, 10, 20, 15, 10, 20); q.line(K["brass"], 9, 15, 17, 12, w=2)
        for s, c in ((-1, K["lo"]), (1, K["c"])):  # legs and flippers
            q.line(c, 14, 24 + s, 8, 26 + s * k, 4, 28 + s * k, w=4); q.poly(K["boot"], 5, 25 + s * k, 6, 31 + s * k, 0, 32 + s * k, 1, 28 + s * k)
        q.poly(K["c"], 11, 19, 22, 13, 28, 22, 15, 28); q.line(K["hi"], 13, 20, 21, 16, w=2); q.line(K["belt"], 15, 18, 19, 26, w=2)
        limb(q, K["c"], K["boot"], 24, 23, 28, 27, *((36, 24), (31, 30), (24, 31))[i], w=3)
        head = diver("stand").im.crop((0, 0, 32, 23)); q.im.alpha_composite(head, (11, 0)); q.outline().save(f"diver_swim{i}")
    flynn("stand").save("flynn_idle0"); flynn("stand", bob=1).save("flynn_idle1")
    for i in range(4): flynn(f"w{i}", bob=i % 2).save(f"flynn_walk{i}")
    flynn("jump", arms="throw").save("flynn_jump"); flynn("w0", arms="throw").save("flynn_dash")
    flynn("stand", "eat", "throw").save("flynn_eat0"); flynn("stand", "eat", "stand", 1).save("flynn_eat1")
    flynn("fall", "ouch", "hurt").save("flynn_hurt"); flynn("stand", "wow", "cheer").save("flynn_rage0"); flynn("stand", "wow", "cheer", 1).save("flynn_rage1")


# ---------------------------------------------------------------- creatures

def creatures():
    for i in range(2):  # Flynn's moustached wind-up boxes
        p = Pic(22, 22); K = FLYNN
        for x, l in ((6, i), (13, 1 - i)): p.rect(K["foot"], x - 1, 18 - l, 5, 3)
        p.rect(K["face"], 3, 5, 14, 13); p.poly(K["hi"], 3, 5, 5, 3, 19, 3, 16, 5); p.poly(K["side"], 17, 5, 19, 3, 19, 15, 17, 17)
        p.rect(K["vest"], 3, 15, 14, 3)
        p.px(K["horn"], (3, 4), (2, 3), (2, 2), (18, 2), (19, 1), (19, 2))
        for x in (6, 12): p.rect("#ffffff", x, 7, 3, 4); p.rect(INK, x + 1, 8, 1, 2)
        p.line(INK, 5, 5, 9, 7); p.line(INK, 15, 5, 11, 7)
        p.rows(3, 11, "k............k\n.kkkkk..kkkkk.\n..kkkkkkkkkk..", {"k": INK})
        p.rect("#c8c8d8", 0, 9 + i, 2, 5 - 2 * i); p.rect("#8a8aa0", 2, 11, 1, 1)
        p.outline().save(f"minion{i}")
    p = Pic(22, 22); p.rect(FLYNN["face"], 2, 15, 17, 3); p.rect(FLYNN["vest"], 2, 18, 17, 2); p.line(INK, 5, 17, 15, 17); p.px("#fff", (6, 15), (13, 15)); p.outline().save("minion_flat")
    for i in range(2):  # crab
        p = Pic(26, 18); c, h, l = "#e8483a", "#ff8d6e", "#a42430"
        for k, x in enumerate((6, 9, 15, 18)): p.line(l, x, 12, x + (-2 if x < 12 else 2) + (1 if (k + i) % 2 else -1), 16)
        p.line(c, 6, 9, 3, 6 + i, w=2); p.line(c, 19, 9, 22, 6 + i, w=2)
        p.ell(c, 0, 1 + i, 6, 6); p.ell(c, 20, 1 + i, 6, 6); p.poly(INK, 2, 1 + i, 3, 3 + i, 4, 1 + i)
        p.px(h, (1, 3 + i), (21, 3 + i))
        p.ell(c, 5, 6, 16, 9); p.line(h, 8, 7, 14, 7); p.line(l, 8, 13, 17, 13)
        p.rect("#fff", 9, 3, 3, 4); p.rect("#fff", 14, 3, 3, 4); p.rect(INK, 10, 4, 1, 2); p.rect(INK, 15, 4, 1, 2)
        p.line(INK, 11, 11, 14, 11); p.outline().save(f"crab{i}")
        p = Pic(24, 20)  # bee
        y = 0 if i else 7
        p.ell("#dff6ff", 7, 1 + y // 2, 7, 6 + (0 if i else -1)); p.ell("#a8dcf0", 12, 2 + y // 2, 6, 5)
        p.ell("#ffc531", 4, 7, 15, 10); p.line("#fff0a0", 8, 8, 14, 8)
        for x in (8, 12): p.rect(INK, x, 7, 2, 10)
        p.px(INK, (3, 12), (2, 12)); p.rect("#fff", 15, 9, 3, 4); p.rect(INK, 16, 10, 2, 2); p.line(INK, 14, 8, 17, 9); p.outline().save(f"bee{i}")
        p = Pic(30, 22)  # gull
        p.ell("#ffffff", 6, 9, 16, 8); p.ell("#ffffff", 17, 5, 8, 8); p.poly("#9fb4c8", 0, 11, 8, 11, 8, 14)
        p.rect("#c8d6e4", 9, 15, 10, 1)
        if i: p.poly("#9fb4c8", 9, 11, 17, 11, 10, 1); p.poly("#4a5468", 10, 1, 9, 5, 12, 4)
        else: p.poly("#9fb4c8", 9, 11, 17, 11, 9, 20); p.poly("#4a5468", 9, 20, 9, 16, 12, 17)
        p.rect("#ffa726", 24, 9, 4, 2); p.px("#e0561a", (26, 10)); p.rect(INK, 21, 7, 2, 2); p.line(INK, 20, 6, 23, 7); p.outline().save(f"gull{i}")
        p = Pic(24, 22)  # puffer
        for a in range(0, 360, 30): p.px("#c98a1c", (11 + 10 * math.cos(math.radians(a)), 11 + 9 * math.sin(math.radians(a))))
        p.ell("#f4b93a", 3, 3, 17, 16); p.ell("#fff3c8", 5, 11, 13, 7); p.px("#c98a1c", (7, 6), (10, 5), (6, 9), (11, 8))
        p.poly("#e88a28", 3, 11, 0, 7 + 2 * i, 0, 15 - 2 * i); p.poly("#e88a28", 9, 12, 5, 13 + i, 9, 15)
        p.rect("#fff", 13, 6, 4, 4); p.rect(INK, 15, 7, 2, 2); p.line(INK, 12, 5, 16, 6); p.ell("#e0705a", 18, 10, 3, 4); p.outline().save(f"puffer{i}")
        p = Pic(22, 28)  # jellyfish
        p.d.pieslice((2, 1 + i, 19, 19 - i), 180, 360, fill=rgb("#e58be8")); p.rect("#c25fd0", 2, 10, 18, 2)
        p.d.arc((4, 3 + i, 15, 15), 190, 260, fill=rgb("#ffd6ff"))
        for k, x in enumerate((4, 8, 12, 16)):
            for y in range(12, 25 - (k % 2) * 3): p.px("#f0a8f4" if y % 4 else "#a94cc0", (x + round(math.sin(y / 2 + i * 3 + k)), y))
        p.rect(INK, 7, 7, 1, 2); p.rect(INK, 13, 7, 1, 2); p.px("#ff6fa8", (5, 9), (15, 9)); p.outline("#4a1a5c").save(f"jelly{i}")
    p = Pic(20, 18)  # urchin
    for a in range(0, 360, 20):
        t = math.radians(a); p.line("#8c4fd0" if a % 40 else "#c79bff", 10, 10, 10 + 9 * math.cos(t), 10 + 8 * math.sin(t))
    p.ell("#54278c", 4, 4, 12, 12); p.ell("#8c4fd0", 5, 5, 6, 5); p.rect("#fff", 6, 8, 3, 3); p.rect("#fff", 11, 8, 3, 3); p.px(INK, (7, 9), (12, 9)); p.line(INK, 8, 13, 11, 13); p.outline().save("urchin")
    for i in range(2):  # little silver fish
        p = Pic(12, 7); p.ell("#cfe6ee", 3, 1, 8, 5); p.poly("#8fb8c8", 3, 3, 0, 0 + i, 0, 6 - i); p.px(INK, (9, 2)); p.line("#ffffff", 5, 2, 7, 2); p.save(f"fish{i}")
    for i in range(2):  # seahorse
        p = Pic(20, 30); c, h, l = "#e0602a", "#ffa25c", "#a8381a"
        p.ell(c, 6, 3, 9, 9); p.rect(c, 13, 7, 6, 3); p.px(l, (18, 8)); p.poly(c, 6, 5, 8, 0, 10, 3, 12, 0, 13, 5)
        p.ell(c, 5, 10, 11, 13); p.ell(h, 9, 12, 6, 9)
        for y in (13, 16, 19): p.line(c, 9, y, 14, y)
        p.line(c, 8, 21, 8, 25, 11, 27, 14, 26, 14, 23, 12, 23, w=2)
        p.poly("#ffd27a", 5, 13, 1, 11 + i * 2, 2, 17 + i, 6, 18)
        p.rect("#fff", 10, 5, 4, 4); p.rect(INK, 12, 6, 2, 2); p.px("#ff8fb0", (10, 10), (11, 10)); p.outline("#5a1c10").save(f"seahorse{i}")


def friends():
    p = Pic(50, 46); c, h, l = "#a5672f", "#cf9350", "#744018"  # the Duchess
    p.poly("#8a1f3c", 8, 20, 24, 17, 14, 43, 3, 42); p.line("#d04a68", 9, 22, 5, 40)
    p.ell(c, 8, 17, 28, 27); p.ell(h, 17, 21, 17, 20); p.ell(c, 20, 21, 16, 18)
    p.rect(l, 13, 42, 9, 3); p.rect(l, 25, 42, 9, 3)
    p.ell(c, 16, 7, 18, 15); p.d.rounded_rectangle((26, 9, 44, 21), 4, fill=rgb(c)); p.line(h, 22, 8, 38, 9)
    p.rect(l, 41, 11, 3, 4); p.line(l, 34, 18, 43, 18); p.rect("#fff", 39, 18, 2, 2); p.ell(l, 16, 5, 6, 6); p.ell(h, 17, 6, 3, 3)
    p.rect("#fff", 29, 10, 4, 4); p.rect(INK, 31, 11, 2, 2); p.line(INK, 28, 9, 33, 9)
    p.rows(20, 0, "y..y..y\nyy.y.yy\nyyyyyyy\nyryyyry", {"y": "#ffd54a", "r": "#ff5a7a"})
    for i in range(9): p.px("#fffbe8", (18 + i * 2, 22 + (3 if 1 < i < 7 else i % 2)), (19 + i * 2, 23 + (3 if 1 < i < 7 else 0)))
    p.rect("#ffd54a", 26, 27, 3, 3); p.line(l, 24, 31, 31, 34, w=2); p.outline().save("duchess")
    p = Pic(76, 52)  # her submarine
    B, H, L = "#d99a2b", "#ffdb7a", "#8f5a14"
    p.ell(L, 6, 20, 62, 29); p.ell(B, 6, 19, 62, 26); p.line(H, 18, 22, 50, 21, w=2)
    p.ell("#a8ecf8", 24, 0, 30, 30); p.ell("#d8fbff", 28, 3, 9, 8)
    d = sprites["duchess"].crop((12, 0, 46, 25)); p.im.alpha_composite(d, (24, 3)); p.rect(L, 22, 25, 34, 3); p.rect(H, 23, 25, 32, 1)
    for x in (18, 32, 46): p.ell(L, x, 30, 9, 9); p.ell("#5fd0e8", x + 1, 31, 7, 7); p.px("#fff", (x + 2, 33), (x + 3, 32))
    p.rect(L, 2, 28, 5, 8); p.ell(H, 0, 23, 4, 9); p.ell(H, 0, 33, 4, 9); p.poly(L, 60, 24, 72, 28, 72, 38, 60, 42); p.ell(H, 68, 30, 6, 6); p.poly(L, 30, 44, 46, 44, 50, 49, 26, 49)
    p.outline().save("sub")
    p = Pic(26, 26); c, f = "#8f5226", "#f0b888"  # monkey
    p.line(c, 5, 22, 1, 18, 2, 12, w=2); p.ell(c, 6, 12, 14, 13); p.ell(f, 9, 14, 8, 9); p.ell(c, 5, 1, 16, 14); p.ell(f, 2, 5, 5, 6); p.ell(f, 19, 5, 5, 6)
    p.ell(f, 7, 4, 12, 10); p.rect(INK, 10, 6, 2, 3); p.rect(INK, 15, 6, 2, 3); p.line("#8a3020", 10, 11, 16, 11); p.line(c, 19, 16, 23, 10, w=2); p.outline().save("monkey")
    p = Pic(28, 24)  # toucan
    p.poly("#20222e", 3, 9, 0, 22, 6, 21, 9, 14); p.ell("#20222e", 4, 6, 12, 15); p.ell("#20222e", 7, 1, 11, 11); p.ell("#fffbe8", 10, 5, 7, 11)
    p.poly("#ff9a1c", 16, 3, 24, 4, 27, 10, 24, 9, 16, 9); p.poly(INK, 24, 5, 27, 7, 27, 11, 24, 9); p.line("#ffd54a", 17, 4, 23, 5); p.rect("#4ab8e8", 12, 4, 4, 4); p.rect(INK, 13, 5, 2, 2); p.rect("#4a7ab8", 9, 21, 2, 2); p.outline().save("toucan")
    p = Pic(40, 28); c, k = "#f0a83c", "#6a3a14"  # jaguar
    p.line(c, 6, 19, 2, 14, 3, 7, w=3); p.ell(c, 4, 13, 26, 13); p.rect(c, 7, 21, 5, 6); p.rect(c, 23, 21, 5, 6); p.ell("#fff0cc", 11, 21, 12, 5)
    p.ell(c, 21, 3, 16, 15); p.ell(c, 21, 1, 6, 6); p.ell(c, 31, 1, 6, 6); p.ell("#fff0cc", 26, 10, 10, 7); p.rect("#6a3a14", 30, 10, 3, 2); p.rect(INK, 26, 7, 2, 3); p.rect(INK, 33, 7, 2, 3)
    p.line(k, 28, 14, 34, 14)
    for x, y in ((8, 15), (12, 17), (16, 14), (20, 17), (15, 20), (9, 19), (24, 4), (29, 3), (3, 10), (24, 20)): p.px(k, (x, y), (x + 1, y), (x, y + 1))
    p.outline().save("jaguar")
    for i in range(2):  # Flynn's getaway boat
        p = Pic(72, 66); f = flynn("stand", "wow" if i else "angry", "cheer" if i else "throw").im.crop((0, 0, 48, 46)); p.im.alpha_composite(f, (14, 0))
        p.poly("#a5672f", 4, 42, 70, 38, 62, 58, 14, 58); p.line("#cf9350", 4, 42, 70, 38, w=2); p.line("#744018", 9, 49, 66, 46); p.line("#744018", 12, 54, 64, 52)
        p.rect("#4a5468", 0, 34, 8, 9); p.rect("#e04a3a", 0, 37, 8, 2); p.rect("#4a5468", 2, 43, 3, 12); p.outline().save(f"boat{i}")
    p = Pic(128, 104); w, d, r = "#a86a34", "#7a4722", "#5f8f3a"  # the jungle cabin
    p.rect(d, 16, 46, 96, 58)
    for y in range(46, 104, 6): p.rect(w, 16, y, 96, 5); p.rect("#c98a4c", 16, y, 96, 1)
    for x in (14, 60, 108): p.rect(d, x, 44, 6, 60); p.rect("#c98a4c", x + 1, 44, 1, 60)
    p.poly("#4a6e2c", 2, 50, 64, 8, 126, 50); p.poly(r, 6, 46, 64, 6, 122, 46)
    for k in range(9): p.line("#8cc04c", 64 - k * 6, 10 + k * 4, 62 - k * 7, 16 + k * 4); p.line("#3c5a24", 66 + k * 6, 10 + k * 4, 68 + k * 7, 16 + k * 4)
    for y in range(18, 46, 7): p.line("#4a6e2c", 64 - (y - 6) * 1.45, y, 64 + (y - 6) * 1.45, y)
    p.rect(INK, 74, 64, 22, 40); p.rect("#8a4f24", 76, 66, 18, 38); p.line(d, 85, 66, 85, 104); p.rect("#ffd54a", 90, 84, 2, 3)
    p.rect(INK, 26, 60, 28, 22); p.rect("#ffe9a0", 28, 62, 24, 18); p.rect(d, 39, 62, 2, 18); p.rect(d, 28, 70, 24, 1); p.rect("#c98a4c", 24, 82, 32, 3)
    p.rect("#ffd54a", 99, 58, 5, 7); p.rect(INK, 100, 55, 3, 3); p.outline().save("cabin")


# ---------------------------------------------------------------- things

def things():
    for i in range(4):  # pancake with butter and syrup, tilting round
        w = (14, 12, 8, 12)[i]; x = 8 - w // 2; p = Pic(16, 15)
        p.ell("#b86a24", x, 4, w, 9); p.ell("#f4b85a", x, 2, w, 9); p.ell("#d98a34", x + 1, 3, w - 2, 7); p.ell("#ffd27a", x + 1, 3, w - 3, 5)
        p.rect("#fffbd0", 6 - (i == 1) + (i == 3), 2, 5 if w > 8 else 3, 4); p.rect("#ffe36a", 6 - (i == 1) + (i == 3), 5, 5 if w > 8 else 3, 1); p.px("#8a4210", (x + 2, 9), (x + 2, 10), (x + w - 3, 10)); p.outline("#5a2c0c").save(f"pancake{i}")
    p = Pic(18, 18)  # sausage
    p.line("#b8431c", 4, 11, 8, 13, 13, 11, w=5); p.ell("#b8431c", 2, 8, 5, 5); p.ell("#b8431c", 11, 8, 5, 5); p.line("#e8743c", 4, 10, 8, 11, 13, 10, w=2); p.px("#ffc08a", (5, 9), (6, 10)); p.px("#7a2410", (8, 13), (11, 12), (1, 9), (16, 9)); p.outline("#4a140c").save("sausage0")
    for i in range(1, 4): sprites[f"sausage{i}"] = sprites["sausage0"].rotate(-90 * i)
    p = Pic(14, 17); p.rect("#e0921c", 2, 5, 10, 10); p.rect("#ffc93c", 3, 6, 4, 8); p.rect("#fff0a0", 3, 7, 1, 4); p.rect("#f6efe0", 2, 2, 10, 3); p.rect("#fff", 6, 9, 5, 4); p.px("#ff4a6a", (7, 10), (9, 10), (8, 11), (7, 11), (9, 11), (8, 12), (8, 10)); p.outline().save("honey")
    for i in range(3):  # golden pearl
        p = Pic(18, 18); p.ell("#c98a1c", 2, 2, 14, 14); p.ell("#ffcf3c", 2, 2, 13, 12); p.ell("#fff0a0", 4, 4, 7, 6); p.px("#ffffff", (5 + i * 3, 5), (6 + i * 3, 5), (5 + i * 3, 6))
        p.outline("#6a3c08").save(f"pearl{i}")
    def crate(face, edge, hi):
        p = Pic(16, 16); p.rect(INK, 0, 0, 16, 16); p.rect(edge, 1, 1, 14, 14); p.rect(hi, 1, 1, 14, 1); p.rect(hi, 1, 1, 1, 14); p.rect(face, 3, 3, 10, 10); return p
    for i in range(3):  # letter block: an envelope with a wax seal
        p = crate("#fdf0cc", ("#e8a83a", "#f4bc50", "#ffd070")[i], "#ffe9a0"); p.line("#c9a870", 3, 3, 8, 8); p.line("#c9a870", 12, 3, 7, 8); p.line("#c9a870", 3, 12, 5, 9); p.line("#c9a870", 12, 12, 10, 9)
        p.ell("#c8203c", 5, 5, 6, 6); p.px("#ff7a8a", (6, 6), (7, 6)); p.px("#8a0f28", (8, 9), (9, 8)); p.save(f"letter{i}")
    p = crate("#b09468", "#8a6c44", "#b89a6c"); p.rect("#8a6c44", 6, 6, 4, 4); p.save("used")
    p = crate("#b8763a", "#8a5226", "#d99a58"); p.line("#8a5226", 3, 3, 12, 12, w=2); p.line("#8a5226", 12, 3, 3, 12, w=2); p.px("#ffdb7a", (2, 2), (13, 2), (2, 13), (13, 13)); p.save("crate")
    for i in range(2):  # pancake-stack trampoline
        p = Pic(24, 18); n = 2 if i else 4
        for k in range(n):
            y = 13 - k * 3; p.ell("#b86a24", 2, y, 20, 5); p.ell("#f0ac4c", 2, y - 1, 20, 5)
        y = 13 - (n - 1) * 3; p.ell("#ffd27a", 4, y - 1, 16, 4); p.rect("#fff6b0", 10, y - 2, 5, 3); p.line("#8a4210", 5, y + 1, 5, y + 5); p.line("#8a4210", 18, y + 1, 18, y + 3); p.outline("#5a2c0c").save(f"spring{i}")
    for i in range(3):  # lantern checkpoint
        p = Pic(20, 38); p.rect("#7a4722", 3, 6, 3, 31); p.rect("#b8763a", 3, 6, 1, 31); p.rect("#7a4722", 3, 6, 11, 2); p.rect("#7a4722", 1, 35, 8, 2); p.rect("#8f5a14", 12, 8, 1, 3)
        p.rect("#d99a2b", 9, 11, 8, 2); p.rect("#d99a2b", 9, 21, 8, 2); p.rect("#ffdb7a", 9, 11, 8, 1)
        p.rect("#3a4a5c" if i == 0 else "#ffe36a", 10, 13, 6, 8)
        if i: p.rect("#ff8a2a", 12, 16 - i, 2, 4 + i); p.rect("#fffbe0", 12, 18, 2, 2)
        p.outline().save(f"lantern{i}")
    for i in range(4):  # royal flag at the end of a level
        p = Pic(40, 82); p.rect("#8f5a14", 5, 6, 4, 75); p.rect("#ffdb7a", 6, 6, 1, 75); p.ell("#ffd54a", 3, 1, 8, 8); p.px("#fff", (5, 3)); p.rect("#5a4a5c", 1, 78, 12, 3)
        for x in range(27):
            o = round(2 * math.sin(x / 4 - i * math.pi / 2) * x / 26)
            cut = 0 if x < 20 else (x - 20)
            for y in range(20):
                if x >= 20 and abs(y - 9.5) < cut: continue
                p.px("#8a35b8" if (y > 1 and y < 18) else "#ffd54a", (9 + x, 10 + y + o))
        o = round(2 * math.sin(11 / 4 - i * math.pi / 2) * 11 / 26); p.rows(14, 15 + o, "y..y..y\nyy.y.yy\nyyyyyyy\nyryyyry\nyyyyyyy", {"y": "#ffd54a", "r": "#ff5a7a"}); p.outline().save(f"flag{i}")
    p = Pic(13, 12); p.rows(1, 1, ".rr...rr.\nrwrr.rrrr\nrwrrrrrrr\nrrrrrrrrd\n.rrrrrrd.\n..rrrrd..\n...rrd...\n....d....", {"r": "#ff4a5e", "w": "#ffd0d4", "d": "#b81f3c"}); p.outline().save("heart")
    p = Pic(13, 12); p.rows(1, 1, ".rr...rr.\nrrrr.rrrr\nrrrrrrrrr\nrrrrrrrrr\n.rrrrrrr.\n..rrrrr..\n...rrr...\n....r....", {"r": "#4a3f58"}); p.outline().save("heart_empty")
    p = Pic(30, 26); p.rect("#7a4722", 13, 14, 4, 12); p.rect("#b8763a", 2, 3, 21, 12); p.poly("#b8763a", 23, 1, 29, 9, 23, 17); p.rect("#d99a58", 2, 3, 21, 1); p.poly("#fdf0cc", 7, 8, 15, 8, 15, 5, 21, 9, 15, 13, 15, 10, 7, 10); p.outline().save("sign")
    for i in range(3): p = Pic(9, 9); r = 3 + i * 2; p.d.ellipse((4 - i - 1, 4 - i - 1, 4 + i + 1, 4 + i + 1), outline=rgb("#c8f4ff")); p.px("#ffffff", (4 - i, 4 - i)); p.save(f"bubble{i}")
    for i in range(3):  # sparkle
        p = Pic(9, 9); r = i + 1; p.line("#ffe36a", 4 - r, 4, 4 + r, 4); p.line("#ffe36a", 4, 4 - r, 4, 4 + r); p.px("#ffffff", (4, 4)); p.save(f"spark{i}")
    for i in range(3): p = Pic(14, 14); r = 3 + i * 2; p.ell(("#ffffff", "#e8eef4", "#c8d4e0")[i], 7 - r, 7 - r, r * 2, r * 2); p.save(f"puff{i}")


# ---------------------------------------------------------------- scenery for each world

THEMES = {
    "jungle": dict(top="#6cc83c", top2="#a4ec5c", top3="#3a8a34", fill="#8a5a34", fill2="#744824", fill3="#a47044", edge="#4a2c18", plank="#a86a34"),
    "beach": dict(top="#ffe39a", top2="#fff6cc", top3="#e0b060", fill="#e4b468", fill2="#cc9850", fill3="#f4cc88", edge="#96683a", plank="#b8865a"),
    "kelp": dict(top="#e4d49a", top2="#fff2c4", top3="#a89c6c", fill="#3c6c78", fill2="#2c5464", fill3="#4c8490", edge="#173844", plank="#d8705c"),
    "cave": dict(top="#7c6ce0", top2="#b8b0ff", top3="#4c3ca4", fill="#3c3070", fill2="#2e2458", fill3="#4e4088", edge="#170f34", plank="#48c8c0"),
    "floor": dict(top="#7cc0a4", top2="#c0f4d4", top3="#4a8878", fill="#2c5468", fill2="#204254", fill3="#3a6a7c", edge="#0f2434", plank="#c8a060"),
}


def tiles():
    for name, T in THEMES.items():
        R = random.Random(name)
        for v in range(3):
            p = Pic(16, 16); p.rect(T["fill"], 0, 0, 16, 16)
            if name in ("kelp", "cave", "floor"):  # rounded rocks
                for x, y, w, h in ((0, 0, 9, 7), (9, 1, 7, 8), (1, 8, 6, 7), (8, 9, 8, 6)):
                    if R.random() < .75: p.d.rounded_rectangle((x, y, x + w - 1, y + h - 1), 2, fill=rgb(T["fill2"])); p.line(T["fill3"], x + 1, y, x + w - 4, y)
            else:
                for _ in range(4): x, y = R.randrange(13), R.randrange(14); p.rect(T["fill2"], x, y, 3, 2); p.px(T["fill3"], (x, y - 1), (x + 1, y - 1))
                if v == 1: p.ell(T["fill3"], 5, 5, 6, 5); p.line(T["fill2"], 6, 9, 9, 9)
            p.save(f"{name}_fill{v}")
            p = Pic(16, 16)
            for x in range(16):
                d = 5 + round(1.6 * math.sin((x + v * 5) * math.pi / 4)) + (x + v) % 2
                if name == "beach": d = 5 + round(math.sin((x + 4 * v) * math.pi / 8))
                p.line(T["top"], x, 0, x, d); p.px(T["top3"], (x, d), (x, d + 1)); p.px(T["top2"], (x, 0)); (x + v) % 5 == 0 and p.px(T["top2"], (x, 1), (x, 2))
            p.save(f"{name}_top{v}")
        p = Pic(16, 16); p.rect(T["edge"], 0, 0, 2, 16); p.px(T["edge"], (2, 3), (2, 4), (2, 11)); p.save(f"{name}_left")
        p = Pic(16, 16); p.rect(T["edge"], 14, 0, 2, 16); p.px(T["edge"], (13, 6), (13, 7), (13, 13)); p.save(f"{name}_right")
        p = Pic(16, 16); p.rect(T["edge"], 0, 14, 16, 2); p.px(T["edge"], (3, 13), (4, 13), (11, 13)); p.save(f"{name}_under")
        for v in range(3):  # one-way shelf: left end, middle, right end
            p = Pic(16, 16); c = T["plank"]; hi = mix(c, "#ffffff", .4); lo = mix(c, "#000000", .4)
            p.rect(c, 0, 1, 16, 5); p.rect(hi, 0, 1, 16, 1); p.rect(lo, 0, 5, 16, 1); p.rect(INK, 0, 0, 16, 1); p.rect(INK, 0, 6, 16, 1)
            for x in (3, 9, 13): p.px(lo, (x, 3), (x + 1, 3))
            if v == 0: p.rect(INK, 0, 0, 1, 7); p.rect(lo, 4, 7, 2, 4)
            if v == 2: p.rect(INK, 15, 0, 1, 7); p.rect(lo, 10, 7, 2, 4)
            p.save(f"{name}_shelf{v}")
        p = Pic(48, 14); c = T["plank"]; hi = mix(c, "#ffffff", .45); lo = mix(c, "#000000", .35)  # moving platform
        p.d.rounded_rectangle((1, 1, 46, 11), 3, fill=rgb(c)); p.rect(hi, 3, 1, 42, 2); p.rect(lo, 3, 10, 42, 2)
        for x in (6, 23, 40): p.rect("#ffdb7a", x, 5, 3, 3); p.px("#8f5a14", (x + 2, 7))
        p.outline().save(f"{name}_mover")
        p = Pic(16, 16)  # spikes
        if name == "jungle":
            for x in (1, 6, 11): p.poly("#5a8a34", x, 15, x + 2, 4, x + 4, 15); p.line("#b8e070", x + 2, 4, x + 2, 10)
        elif name == "beach":
            for x in (1, 6, 11): p.poly("#8a94a8", x, 15, x + 2, 4, x + 4, 15); p.line("#e4ecf8", x + 2, 4, x + 1, 13)
        else:
            c, h = ("#e0486a", "#ff9ab0") if name == "kelp" else ("#48d8e8", "#d8ffff") if name == "cave" else ("#c04a8a", "#ff9ad0")
            for x, t in ((0, 6), (4, 2), (9, 5), (12, 8)): p.poly(c, x, 15, x + 2, t, x + 4, 15); p.line(h, x + 2, t, x + 1, 13)
        p.outline().save(f"{name}_spike")
    deco()


def deco():
    def frond(p, x, y, ang, n, c, h):
        for k in range(n):
            a = ang + k * .09 * (1 if math.cos(ang) > 0 else -1); x += math.cos(a) * 1.0; y += math.sin(a) * 1.0
            p.px(c, (x, y), (x, y + 1)); k % 2 and p.px(h, (x, y - 1)); k % 3 == 0 and p.px(c, (x, y + 2), (x, y + 3))
    p = Pic(30, 18)
    for a in (-2.9, -2.5, -2.0, -1.55, -1.1, -.65, -.25): frond(p, 15, 17, a, 14, "#2f7a34", "#7ccc4c")
    p.save("d_jungle0")
    p = Pic(14, 14); p.line("#3a8a34", 7, 13, 7, 6); p.ell("#ff5a8a", 3, 1, 9, 8); p.ell("#ffd54a", 6, 3, 3, 3); p.px("#ffb0c8", (4, 3), (10, 3)); p.save("d_jungle1")
    p = Pic(18, 14); p.rect("#f6e6c8", 7, 7, 4, 7); p.d.pieslice((1, 1, 16, 13), 180, 360, fill=rgb("#e04a3a")); p.px("#fff", (5, 4), (6, 4), (10, 3), (13, 5)); p.save("d_jungle2")
    p = Pic(24, 18)
    for k, a in enumerate((-2.4, -2.05, -1.7, -1.4, -1.05, -.75)):
        p.line("#c4a03c" if k % 2 else "#8c9c3c", 12, 17, 12 + math.cos(a) * 14, 17 + math.sin(a) * 14)
        p.px("#f4e08c", (12 + math.cos(a) * 14, 17 + math.sin(a) * 14))
    p.save("d_beach0")
    p = Pic(14, 10); p.d.pieslice((1, 1, 12, 15), 180, 360, fill=rgb("#ffb0a0")); [p.line("#e0705a", 7, 8, x, 2) for x in (2, 5, 9, 12)]; p.save("d_beach1")
    p = Pic(14, 12); p.poly("#ff8a4a", 7, 1, 9, 5, 13, 5, 10, 8, 11, 11, 7, 9, 3, 11, 4, 8, 1, 5, 5, 5); p.px("#ffd0a0", (7, 4), (6, 6), (8, 7)); p.save("d_beach2")
    def coral(c, h, seed, w=22, ht=24):
        p = Pic(w, ht); R = random.Random(seed)
        def br(x, y, a, n, t):
            for k in range(n):
                x += math.cos(a); y += math.sin(a); p.rect(c, int(x), int(y), t, t); k % 2 and p.px(h, (int(x), int(y)))
                if k > 2 and R.random() < .28 and t > 1: br(x, y, a + R.choice((-.7, .7)), n - k, t - 1)
        br(w / 2, ht - 2, -1.57, ht - 6, 3); br(w / 2, ht - 2, -2.2, 10, 2); br(w / 2, ht - 2, -.95, 11, 2); return p
    coral("#f0605a", "#ffb0a0", 3).outline("#7a1c3a").save("d_kelp0"); coral("#e88a2c", "#ffd08a", 8, 20, 20).outline("#7a3a10").save("d_kelp1")
    p = Pic(20, 18)
    for x, t in ((1, 7), (7, 1), (13, 5)): p.rect("#2ca8a8", x, t, 5, 17 - t); p.rect("#8ce8dc", x, t, 1, 17 - t); p.ell("#0f5a68", x, t - 1, 5, 3)
    p.save("d_kelp2")
    for nm, c, h, l in (("d_cave0", "#38c8e0", "#d0ffff", "#1c6c98"), ("d_cave1", "#d068f0", "#ffd8ff", "#7a2ca0")):
        p = Pic(24, 24)
        for x, t, w in ((3, 11, 5), (8, 2, 7), (15, 8, 5)): p.poly(c, x, 23, x, t + 4, x + w // 2, t, x + w, t + 4, x + w, 23); p.poly(l, x + w // 2 + 1, 23, x + w // 2 + 1, t + 1, x + w, t + 4, x + w, 23); p.line(h, x + 1, t + 5, x + 1, 20)
        p.save(nm)
    p = Pic(22, 18)
    for x, y, r in ((3, 7, 7), (11, 3, 9)): p.line("#c8b8ff", x + r // 2, y + 3, x + r // 2, 17, w=2); p.d.pieslice((x, y, x + r, y + r - 1), 180, 360, fill=rgb("#5cf0b0")); p.px("#e0fff0", (x + 2, y + 1), (x + 3, y + 1))
    p.save("d_cave2")
    sprites["d_floor0"] = sprites["d_kelp0"]; sprites["d_floor1"] = sprites["d_kelp2"]
    p = Pic(26, 28); p.rect("#a8b8a0", 5, 0, 16, 5); p.rect("#c8d8b8", 5, 0, 16, 1); p.rect("#8a9c88", 8, 5, 10, 18); [p.rect("#6c7e70", x, 5, 1, 18) for x in (10, 13, 16)]; p.rect("#a8b8a0", 4, 23, 18, 5); p.rect("#4a8878", 5, 3, 4, 6); p.outline("#1c3440").save("d_floor2")
    # one kelp leaf segment, stacked and swayed by the game
    p = Pic(18, 16); p.rect("#6c8a2c", 8, 0, 2, 16); p.poly("#3f7a3c", 9, 12, 1, 9, 0, 3, 5, 5); p.poly("#4f9444", 9, 6, 16, 4, 17, -1, 12, 0); p.line("#9cc84c", 8, 11, 2, 6); p.line("#b0dc5c", 10, 5, 15, 1); p.save("kelpleaf")


# ---------------------------------------------------------------- backdrops, 512 wide and seamless

W, H = 512, 288
BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]


def sky(stops, bands=14):
    im = Image.new("RGBA", (W, H)); a = im.load()
    def col(t):
        t = max(0, min(1, t))
        for (p, c), (q, d) in zip(stops, stops[1:]):
            if t <= q: return rgb(mix(c, d, (t - p) / (q - p)))
        return rgb(stops[-1][1])
    pal = [col(i / bands) for i in range(bands + 1)]
    for y in range(H):
        for x in range(W):
            t = y / (H - 1) * bands; i = int(t); a[x, y] = pal[min(bands, i + ((t - i) * 16 > BAYER[y % 4][x % 4] + .5))]
    return im


class Wrap(Pic):
    """Draws everything three times, so the layer joins up with itself."""
    def __init__(s): super().__init__(W, H)
    def _w(s, f): [f(o) for o in (-W, 0, W)]
    def rect(s, c, x, y, w, h): s._w(lambda o: Pic.rect(s, c, x + o, y, w, h))
    def ell(s, c, x, y, w, h): s._w(lambda o: Pic.ell(s, c, x + o, y, w, h))
    def poly(s, c, *p): s._w(lambda o: Pic.poly(s, c, *[v + (o if i % 2 == 0 else 0) for i, v in enumerate(p)]))
    def line(s, c, *p, w=1): s._w(lambda o: Pic.line(s, c, *[v + (o if i % 2 == 0 else 0) for i, v in enumerate(p)], w=w))
    def px(s, c, *pts): Pic.px(s, c, *[(int(x) % W, y) for x, y in pts])
    def stamp(s, im, x, y): s._w(lambda o: s.im.paste(im, (int(x + o), int(y)), im))


def hills(p, base, amp, c, seed, rim=None, steps=((1, 1), (3, .5), (7, .25)), noise=0):
    R = random.Random(seed); ph = [R.random() * 6.28 for _ in steps]; ys = []
    for x in range(W):
        y = base + amp * sum(a * math.sin(2 * math.pi * f * x / W + q) for (f, a), q in zip(steps, ph)) / sum(a for _, a in steps)
        y = round(y + (R.random() - .5) * noise); ys.append(y); p.d.line((x, y, x, H), fill=rgb(c))
        if rim: p.px(rim, (x, y), (x, y + 1))
    return ys


def cloud(p, x, y, s, c, lo):
    for dx, dy, r in ((0, 6, 9), (10, 0, 13), (24, 2, 12), (36, 7, 9)): p.ell(lo, x + dx * s, y + (dy + 2) * s, r * 2 * s, r * 1.5 * s)
    for dx, dy, r in ((0, 6, 9), (10, 0, 13), (24, 2, 12), (36, 7, 9)): p.ell(c, x + dx * s, y + dy * s, r * 2 * s, r * 1.35 * s)


def palm(p, x, y, h, trunk, leaf, leafhi, lean=8):
    for k in range(h): t = k / h; q = x + lean * t * t; p.rect(trunk, q, y - k, 4 if t < .3 else 3, 1); k % 5 == 0 and p.rect(leafhi if 0 else mix(trunk, "#000000", .3), q, y - k, 3, 1)
    tx, ty = x + lean + 1, y - h
    for a, l in ((-2.9, 22), (-2.4, 21), (-1.9, 16), (-1.2, 16), (-.7, 21), (-.2, 22), (.35, 17), (2.8, 17)):
        px, py = tx, ty; b = a; s = 1 if math.cos(a) > 0 else -1
        for k in range(l):
            px += math.cos(b); py += math.sin(b); b += .085 * s; hh = max(1, int(5 * math.sin(math.pi * (k + 2) / (l + 3)))); p.rect(leaf, px, py, 2, hh); p.px(leafhi, (px, py))
    p.ell(mix(trunk, "#000000", .35), tx - 3, ty, 5, 5); p.ell(trunk, tx + 1, ty + 1, 5, 5)


def backdrops():
    R = random.Random(7); out = {}
    # jungle
    a = sky([(0, "#58c4dc"), (.5, "#a8e8d4"), (.8, "#f8f4c0"), (1, "#fdf0c0")])
    f = Wrap(); [cloud(f, x, y, s, "#ffffff", "#c8ecec") for x, y, s in ((40, 30, 1), (230, 14, .7), (370, 46, 1.1))]
    hills(f, 150, 20, "#8cd0b0", 1, "#a8e0c0"); hills(f, 180, 16, "#68b894", 2, "#88d0a4", noise=2); out["jungle0"], out["jungle1"] = a, f.im
    m = Wrap()
    hills(m, 232, 8, "#2f7a50", 3, "#48985c", noise=3)
    for x in range(0, W, 64):
        x += R.randrange(-12, 12); w = R.randrange(9, 15); m.rect("#3a6a4c", x, 40, w, H); m.rect("#5c9460", x, 40, 2, 200); [m.rect("#2f5a42", x + R.randrange(3, w - 3), R.randrange(70, 230), 2, R.randrange(5, 12)) for _ in range(9)]; [m.rect("#3a6a4c", x - k * k // 22, 238 + k, w + 2 * (k * k // 22), 1) for k in range(16)]
    for x in range(-20, W, 26):
        y = R.randrange(14, 52); r = R.randrange(26, 40); m.ell("#256848", x, y - 30, r * 2, r * 1.5); m.ell("#348458", x + 5, y - 30, r * 1.6, r * 1.15)
        for _ in range(9): m.px("#6cb868", (x + 6 + R.randrange(int(r * 1.4)), y - 26 + R.randrange(int(r))))
    m.rect("#256848", 0, 0, W, 22)
    for x in range(10, W, 46):
        l = R.randrange(30, 90)
        for k in range(l): m.px("#48985c", (x + round(3 * math.sin(k / 12)), 40 + k)); k % 7 == 0 and m.rect("#68b05c", x + round(3 * math.sin(k / 12)) + (1 if k % 2 else -2), 40 + k, 3, 2)
    out["jungle2"] = m.im
    # beach
    a = sky([(0, "#2f94e0"), (.35, "#74c8f4"), (.6, "#fbeec0"), (1, "#fbeec0")])
    f = Wrap(); [cloud(f, x, y, s, "#ffffff", "#c4e2f4") for x, y, s in ((20, 46, 1.6), (200, 20, 1), (330, 60, 1.9))]
    hz = 168; f.rect("#2c8cc0", 0, hz, W, H)
    for y in range(hz, H):
        c = mix("#1f78b4", "#5cd4cc", (y - hz) / 90 if y - hz < 90 else 1); f.d.line((0, y, W, y), fill=rgb(c))
    for _ in range(330): x, y = R.randrange(W), hz + 2 + int(R.random() ** 1.5 * 100); w = 2 + (y - hz) // 10; f.rect(mix("#a0ecf0", "#ffffff", R.random()), x, y, w, 1)
    f.rect("#c4f0f4", 0, hz, W, 1); out["beach0"], out["beach1"] = a, f.im
    m = Wrap()
    for x0, w, h in ((30, 170, 74), (300, 130, 52)):
        pts = [x0, 232]; R2 = random.Random(x0)
        for k in range(9): pts += [x0 + w * k / 8, 232 - h * math.sin(math.pi * min(1, .12 + k / 8 * .86)) ** .6 + R2.randrange(-4, 4)]
        pts += [x0 + w, 232]; m.poly("#c08a50", *pts); top = [v if i % 2 == 0 else v for i, v in enumerate(pts)]
        for k in range(26): x = x0 + 10 + R2.randrange(w - 20); y = 232 - R2.randrange(8, int(h * .75)); m.line("#9c6a3a", x, y, x + R2.randrange(-3, 4), y + 9); m.line("#e0b070", x + 2, y, x + 2, y + 5)
        for k in range(17): x = x0 + w * (k + .5) / 17; y = 232 - h * math.sin(math.pi * (.12 + (k + .5) / 17 * .8)) ** .6; m.ell("#3f8a48", x - 9, y - 7, 18, 13); m.ell("#68b450", x - 6, y - 7, 11, 6)
    for x, h, l in ((70, 40, 7), (120, 52, -8), (345, 44, 9), (395, 34, -6)): palm(m, x, 176 if x < 200 else 190, h, "#8a5c34", "#2f8048", "#7cc454", l)
    for x0, w in ((30, 170), (300, 130)):  # foam round the islands: no sand here, as it would look safe to land on
        for x in range(x0 - 6, x0 + w + 6): m.rect("#e8fbf8", x, 231 + round(1.5 * math.sin(x / 5)), 1, 3); m.rect("#8ce0dc", x, 234 + round(1.5 * math.sin(x / 5)), 1, 2)
    out["beach2"] = m.im
    # kelp forest and ocean floor
    def sea(top, mid, low, seed, dark, name, wreck=False):
        R = random.Random(seed); a = sky([(0, top), (.5, mid), (1, low)], 18)
        ray = Image.new("RGBA", (W, H)); d = ImageDraw.Draw(ray)
        for x in (30, 110, 170, 280, 360, 450):
            w = R.randrange(14, 34)
            for o in (-W, 0, W): d.polygon((x + o, 0, x + w + o, 0, x + w - 60 + o, 250, x - 90 + o, 250), fill=(200, 255, 240, 22))
        a.alpha_composite(ray); f = Wrap(); hills(f, 206, 26, dark[0], seed, mix(dark[0], "#ffffff", .12), ((2, 1), (5, .6), (11, .3)), 3)
        if wreck:
            f.poly(mix(dark[0], "#000000", .25), 150, 200, 290, 176, 300, 220, 170, 236); [f.line(mix(dark[0], "#000000", .3), x, 200, x - 14, 110, w=3) for x in (200, 250)]; f.line(mix(dark[0], "#000000", .3), 168, 142, 214, 130, w=2)
        for _ in range(40):
            x, y = R.randrange(W), R.randrange(60, 170)
            if R.random() < .6: f.rect(mix(mid, "#ffffff", .45), x, y, 4, 1); f.px(mix(mid, "#ffffff", .3), (x - 1, y - 1), (x - 1, y + 1))
        m = Wrap(); hills(m, 246, 14, dark[1], seed + 1, mix(dark[1], "#ffffff", .15), ((1, 1), (4, .7), (9, .4)), 3)
        for x in range(8, W, 40):
            x += R.randrange(-14, 14); top_ = R.randrange(0, 90); c = dark[2]; hi = mix(c, "#d8ff8c", .25)
            for y in range(top_, 262):
                q = x + 5 * math.sin(y / 19 + x); m.rect(c, q, y, 2, 1)
                if y % 13 == 0: s = 1 if (y // 13) % 2 else -1; m.poly(c, q, y, q + s * 6, y - 9, q + s * 13, y - 11, q + s * 7, y - 2); m.line(hi, q + s * 4, y - 5, q + s * 10, y - 9)
        out[name + "0"], out[name + "1"], out[name + "2"] = a, f.im, m.im
    sea("#8cecdc", "#2ca4b4", "#0f4c6c", 21, ("#1f7a90", "#175a70", "#1c6a5c"), "kelp")
    sea("#2f8cb0", "#155078", "#0a2444", 33, ("#164868", "#103450", "#12504c"), "floor", True)
    # caverns
    a = sky([(0, "#120c2c"), (.5, "#2a1c5c"), (1, "#1a1440")], 10); f = Wrap(); R = random.Random(5)
    for _ in range(26): x, y = R.randrange(W), R.randrange(60, 230); r = R.randrange(1, 3); f.ell("#4c8cd8" if R.random() < .5 else "#8c5ce0", x, y, r + 1, r + 1)
    def spikes(p, c, hi, n, lo, hi_h, up):
        for _ in range(n):
            x = R.randrange(W); w = R.randrange(10, 30); h = R.randrange(lo, hi_h)
            if up: p.poly(c, x, H, x + w / 2, H - h, x + w, H); p.line(hi, x + w / 2, H - h, x + w * .3, H - h * .4)
            else: p.poly(c, x, 0, x + w / 2, h, x + w, 0); p.line(hi, x + w / 2, h, x + w * .3, h * .4)
    spikes(f, "#32226c", "#54409c", 34, 40, 110, True); spikes(f, "#32226c", "#54409c", 34, 30, 90, False); m = Wrap()
    spikes(m, "#1e1448", "#3a2c78", 22, 30, 80, True); spikes(m, "#1e1448", "#3a2c78", 24, 30, 80, False); m.rect("#1e1448", 0, 0, W, 16); m.rect("#1e1448", 0, 262, W, 30)
    for x in range(20, W, 74):
        x += R.randrange(20); y = H - 26 - R.randrange(20); c = ("#38c8e0", "#d068f0", "#5cf0b0")[x % 3]
        for dx, h, w in ((0, 14, 5), (6, 24, 6), (13, 12, 4)): m.poly(mix(c, "#1e1448", .25), x + dx, y + 24, x + dx, y + 24 - h, x + dx + w / 2, y + 20 - h, x + dx + w, y + 24 - h, x + dx + w, y + 24); m.line(mix(c, "#ffffff", .4), x + dx + 1, y + 24 - h, x + dx + 1, y + 20)
    out["cave0"], out["cave1"], out["cave2"] = a, f.im, m.im
    return out


STORY = {"letter": (2, .03, .05, .97), "beach": (4, .03, .05, .97), "dive": (7, .03, .05, .97), "caves": (10, .02, .04, .46), "snatch": (14, .03, .05, .97),
         "toss": (15, .03, .05, .97), "show": (18, .03, .05, .97), "scream": (24, .03, .05, .97), "feast": (26, .03, .05, .97), "cover": (1, .02, .04, .98)}


def story():
    for name, (n, x0, y0, x1) in STORY.items():
        src = max((ROOT / "docs/media").glob(f"page-{n:02d}-*.webp"), key=lambda q: int(q.stem.split("-")[2])); im = Image.open(src).convert("RGB"); w, h = im.size
        ratio = 16 / 9 if name == "cover" else 2.3
        cw = (x1 - x0) * w; im = im.crop((int(x0 * w), int(y0 * h), int(x1 * w), int(y0 * h + min(cw / ratio, h * (.95 - y0)))))
        im = im.resize((276, round(276 * im.height / im.width)), Image.BOX); im.quantize(110, method=Image.Quantize.MAXCOVERAGE, dither=Image.Dither.NONE).save(OUT / f"story-{name}.png", optimize=True)


def pack():
    x = y = shelf = 0; place = {}; seen = {}
    for n in sorted(sprites, key=lambda n: (-sprites[n].height, n)):
        im = sprites[n]; key = (im.size, im.tobytes())
        if key in seen: place[n] = place[seen[key]]; continue
        seen[key] = n
        if x + im.width > 512: x, y, shelf = 0, y + shelf + 1, 0
        place[n] = [x, y, im.width, im.height]; x += im.width + 1; shelf = max(shelf, im.height)
    sheet = Image.new("RGBA", (512, y + shelf)); [sheet.paste(sprites[n], tuple(p[:2])) for n, p in place.items()]
    sheet.save(OUT / "art.png", optimize=True)
    (OUT / "atlas.js").write_text("// Made by tools/game_art.py\nglobalThis.ATLAS = " + json.dumps(place, separators=(",", ":")) + ";\n")
    return sheet


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    people(); creatures(); things(); friends(); tiles()
    print(pack().size, len(sprites), "sprites")
    for n, im in backdrops().items(): (im.convert("RGB") if n.endswith("0") else im).quantize(64, dither=0).save(OUT / f"bg-{n}.png", optimize=True)
    story()
