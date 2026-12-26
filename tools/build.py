#!/usr/bin/env python3
"""Build the picture book website and PDF.

    python3 tools/build.py /path/to/originals [--preview preview.html]

Page order, verses and descriptions live in tools/book.json. The originals are
only read; compressed copies go in docs/. Needs Pillow, ffmpeg and Chromium
(set CHROME if it is not found).
"""
import argparse, base64, html, json, os, re, shutil, subprocess, tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
DOCS, TOOLS = ROOT / "docs", ROOT / "tools"
MEDIA = DOCS / "media"
WIDTHS = (1200, 2000)
esc = lambda s: html.escape(s, quote=True)


def ffmpeg(*args):
    subprocess.run(["ffmpeg", "-v", "error", "-y", *map(str, args)], check=True)


def loudness(f):
    """Average loudness in LUFS."""
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(f), "-vn", "-af", "loudnorm=print_format=json", "-f", "null", "-"],
                       check=True, capture_output=True, text=True)
    return float(re.search(r'"input_i" : "([^"]+)"', r.stderr)[1])


def to_16_9(im):
    """Extend a slightly-too-wide picture by mirroring its parchment edge."""
    im = im.convert("RGB")
    w, h = im.size
    pad = round(w * 9 / 16) - h
    if pad <= 1:
        return im
    top = pad // 2
    out = Image.new("RGB", (w, h + pad))
    out.paste(im, (0, top))
    out.paste(ImageOps.flip(im.crop((0, 0, w, top))), (0, 0))
    out.paste(ImageOps.flip(im.crop((0, h - (pad - top), w, h))), (0, top + h))
    return out


def resized(im, width):
    if width >= im.width:
        return im
    return im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)


def build(src, pdf_dir):
    book = json.loads((TOOLS / "book.json").read_text())
    shutil.rmtree(MEDIA, ignore_errors=True)
    MEDIA.mkdir(parents=True)
    n = len(book["pages"])

    def make(i, p):
        name, f = f"page-{i:02d}", src / p["file"]
        verse = "".join(f"<br>{esc(l)}" if k else esc(l) for k, l in enumerate(p["text"].split("\n")))
        sr = f'<p class="sr">{verse}</p>' if verse else ""
        jpg = pdf_dir / f"{name}.jpg"
        link = ""
        if "still" in p:
            sound = ["-an"] if p.get("silent") else ["-c:a", "aac", "-b:a", "96k"]
            start = ["-ss", p.get("start", 0)]  # skip a flawed opening
            ffmpeg(*start, "-i", f, "-c:v", "libx264", "-crf", 25, "-preset", "veryslow", "-pix_fmt", "yuv420p",
                   *sound, "-movflags", "+faststart", "-map_metadata", -1, MEDIA / f"{name}.mp4")
            tmp = pdf_dir / f"{name}-frame.png"
            ffmpeg(*start, "-i", f, "-frames:v", 1, tmp)
            Image.open(tmp).convert("RGB").save(MEDIA / f"{name}.webp", quality=82, method=6)
            ffmpeg("-ss", p["still"], "-i", f, "-frames:v", 1, tmp)
            Image.open(tmp).convert("RGB").save(jpg, quality=88, optimize=True)
            url = f'{book["site"]}#{p["id"]}'
            link = f'<a class="{p.get("link", "")}" href="{esc(url)}">▶&#xFE0E; Watch the video</a>'
            last = i == n
            media = (f'<video data-src="media/{name}.mp4" data-poster="media/{name}.webp" muted playsinline '
                     f'preload="none" width="1280" height="720" aria-label="{esc(p["alt"])}"></video>'
                     + ("" if p.get("silent") else '<button class="sound" type="button">Tap for sound</button>')
                     + f'<div class="panel{" corner" if p.get("silent") else ""}" hidden>'
                     + ('<button class="restart primary" type="button">Read again</button>' if last else "")
                     + '<button class="replay" type="button">Watch again</button>'
                     + (f'<a class="pdf" href="{book["pdf"]}">Get the PDF</a>' if last else "") + "</div>")
        else:
            im = to_16_9(Image.open(f))
            sizes = sorted({min(w, im.width) for w in WIDTHS})
            for w in sizes:
                resized(im, w).save(MEDIA / f"{name}-{w}.webp", quality=80, method=6)
            resized(im, 2000).save(jpg, quality=80, optimize=True, progressive=True)
            srcset = ", ".join(f"media/{name}-{w}.webp {w}w" for w in sizes)
            pre = "" if i == 1 else "data-"
            media = (f'<img {pre}src="media/{name}-{sizes[0]}.webp" {pre}srcset="{srcset}" sizes="var-sizes" '
                     f'width="1600" height="900" alt="{esc(p["alt"])}" draggable="false">'
                     ).replace("var-sizes", "(max-aspect-ratio: 1/1) 100vw, min(100vw, 178vh)")
            if i == 1:
                og = resized(im, 1200)
                og.save(DOCS / "cover.jpg", quality=80, optimize=True)
        attrs = (f' data-id="{p["id"]}"' if "id" in p else "") + (" data-new" if p.get("new") else "") + (
            f' data-song="{p["song"]}"' if "song" in p else "")
        slide = (f'<section class="slide"{attrs} aria-label="Page {i} of {n}"><div class="page">{media}{sr}</div></section>')
        return slide, (f'<section><img src="{jpg.name}" alt="{esc(p["alt"])} {esc(p["text"])}">{link}</section>')

    with ThreadPoolExecutor(os.cpu_count()) as pool:
        slides, pdf_pages = zip(*pool.map(make, range(1, n + 1), book["pages"]))

    # Icon: Finn's face, from the first story page
    im = Image.open(src / "IMG_2005.png").convert("RGB")
    s = im.width / 2000
    im.crop([round(v * s) for v in (690, 215, 1065, 590)]).resize((180, 180), Image.LANCZOS)\
        .quantize(128).save(DOCS / "icon.png", optimize=True)

    music = ""
    for name, song in book.get("music", {}).items():
        # Bring each song to the same soft level: iPhones ignore volume set by a page.
        ffmpeg("-i", src / song, "-vn", "-af", f"volume={-24 - loudness(src / song):.1f}dB", "-ar", 44100, "-c:a", "libmp3lame",
               "-b:a", "112k", "-map_metadata", -1, MEDIA / f"music-{name}.mp3")
        music += f'<audio data-song="{name}" src="media/music-{name}.mp3" loop preload="none"></audio>\n'
    if music:
        music += ('<button id="tune" type="button" aria-pressed="true" aria-label="Music">'
                 '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/>'
                 '<circle cx="16.5" cy="16" r="2.5"/><path class="off" d="M3 3l18 18"/></svg></button>')

    page = (TOOLS / "template.html").read_text()
    for k, v in {"TITLE": esc(book["title"]), "AUTHOR": esc(book["author"]), "SITE": book["site"], "PDF": book["pdf"], "COUNT": str(n), "MUSIC": music,
                 "SLIDES": "\n".join(slides)}.items():
        page = page.replace("{{" + k + "}}", v)
    (DOCS / "index.html").write_text(page)

    (pdf_dir / "book.html").write_text(f"""<!DOCTYPE html><html lang="en"><meta charset="utf-8">
<title>{esc(book["title"])}</title><meta name="author" content="{esc(book["author"])}"><style>
@page{{size:1280px 720px;margin:0}} body{{margin:0}}
section{{position:relative;width:1280px;height:720px;overflow:hidden;break-after:page}}
section:last-child{{break-after:auto}} img{{display:block;width:1280px;height:720px}}
a{{position:absolute;left:50%;bottom:22px;transform:translateX(-50%);padding:13px 30px;border-radius:40px;
background:#fdf3d7;border:3px solid #5b3413;color:#4a2a10;font:bold 27px Georgia,'Gelasio',serif;text-decoration:none;white-space:nowrap}}
a.left,a.right{{bottom:auto;top:30px;transform:none}} a.left{{left:36px}} a.right{{left:auto;right:36px}}
</style>{"".join(pdf_pages)}""")
    chrome = os.environ.get("CHROME") or "/opt/pw-browsers/chromium"
    subprocess.run([chrome, "--headless", "--no-sandbox", "--disable-gpu", "--no-pdf-header-footer",
                    f"--print-to-pdf={DOCS / book['pdf']}", (pdf_dir / "book.html").as_uri()],
                   check=True, stderr=subprocess.DEVNULL)


def preview(out):
    """One self-contained file for checking the book before it goes online."""
    types = {".webp": "image/webp", ".mp4": "video/mp4", ".mp3": "audio/mpeg"}
    page = (DOCS / "index.html").read_text()
    page = page.replace('<link rel="stylesheet" href="book.css">', f"<style>{(DOCS / 'book.css').read_text()}</style>")
    page = re.sub(r'<link rel="(?:icon|apple-touch-icon)"[^>]*>', "", page)
    page = re.sub(r' (?:data-)?srcset="[^"]*"', "", page)
    page = re.sub(r'<a class="pdf".*?</a>', "", page)
    # Use the larger copy of each picture
    page = re.sub(r"media/(page-\d+)-\d+\.webp", lambda m: "media/" + sorted(
        MEDIA.glob(m[1] + "-*.webp"), key=lambda f: int(f.stem.split("-")[-1]))[-1].name, page)
    uri = lambda m: f"data:{types[Path(m[0]).suffix]};base64," + base64.b64encode((DOCS / m[0]).read_bytes()).decode()
    page = re.sub(r"media/[\w-]+\.(?:webp|mp4|mp3)", uri, page)
    js = (DOCS / "book.js").read_text()
    page = page.replace('<script src="book.js" defer></script>', "").replace("</body>", f"<script>{js}</script></body>")
    out.write_text(page)


ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument("originals", type=Path)
ap.add_argument("--preview", type=Path)
a = ap.parse_args()
with tempfile.TemporaryDirectory() as t:
    build(a.originals, Path(t))
if a.preview:
    preview(a.preview)
