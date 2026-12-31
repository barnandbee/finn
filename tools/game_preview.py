#!/usr/bin/env python3
"""Packs docs/game into one file for trying out before publishing. Run: python3 tools/game_preview.py out.html"""
import base64, json, re, sys
from pathlib import Path

DOCS = Path(__file__).resolve().parent.parent / "docs"
GAME = DOCS / "game"
SITE = "https://barnandbee.github.io/finn/"


def data(f, kind):
    return f"data:{kind};base64," + base64.b64encode(f.read_bytes()).decode()


def swap(text, old, new):
    assert old in text, old
    return text.replace(old, new)


page = (GAME / "index.html").read_text()
css = (GAME / "game.css").read_text()
for f in GAME.glob("*.woff2"): css = swap(css, f"url({f.name})", f"url({data(f, 'font/woff2')})")
css = swap(css, "url(art.png)", f"url({data(GAME / 'art.png', 'image/png')})")
js = swap((GAME / "game.js").read_text(), 'i.src = name + ".png"', 'i.src = FILES[name + ".png"]')
js = swap(js, 'src="story-cover.png"', 'src="${FILES["story-cover.png"]}"')
js = swap(js, 'src="story-${pic}.png"', 'src="${FILES[`story-${pic}.png`]}"')
js = swap(js, 'href="../"', f'href="{SITE}" target="_blank"')
files = {f.name: data(f, "image/png") for f in GAME.glob("*.png")}
code = "\n".join([f"const FILES = {json.dumps(files)};", *[(GAME / n).read_text() for n in ("atlas.js", "engine.js", "levels.js")], js])
page = re.sub(r'<script src="[^"]+" defer></script>\n', "", page)
page = swap(page, '<link rel="stylesheet" href="game.css">', f"<style>{css}</style>")
page = re.sub(r'<link rel="(icon|apple-touch-icon)"[^>]*>\n', "", page)
for m in ("adventure", "main"): page = swap(page, f"../media/music-{m}.mp3", data(DOCS / f"media/music-{m}.mp3", "audio/mpeg"))
page = swap(page, "</body>", "<script>" + code + "</script>\n</body>")
Path(sys.argv[1]).write_text(page)
print(f"{sys.argv[1]}: {len(page) / 1e6:.1f} MB")
