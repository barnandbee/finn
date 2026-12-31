# Mr. Finn Boffington Searches for a Sausage Under the Sea

By Jeff Parkin. A rhyming picture book, as a website (`docs/`) and a landscape PDF.

- Swipe, tap or use the arrow keys to turn pages. Link to a page with `#5`, or to a
  video with its name, such as `#seahorse`.
- Videos start muted. Tap the picture for sound. Some are silent.

## Rebuilding

Page order, verses, picture descriptions and the background music file are in
`tools/book.json`. Mark pages added later with `"new": true` so that old
`#page-22` style links still work. Keep the
original images and videos in a folder outside this repo, then run:

    python3 tools/build.py /path/to/originals --preview /path/to/preview.html

This needs Python with Pillow, ffmpeg and Chromium (set `CHROME` to its path).
It replaces `docs/media`, `docs/index.html` and the PDF. The preview is a single
file for checking the book before publishing.

## The game

`docs/game/` is a five-level platform game based on the book, at `/game/` on the site.

- `engine.js` holds the rules, `levels.js` the levels, and `game.js` the drawing, sound and
  controls. There is nothing to compile.
- `python3 tools/game_art.py` draws every sprite, tile and backdrop, and makes the story cards
  from the book's own pages.
- `python3 tools/game_preview.py out.html` packs the game into one file to try before publishing.
- `node tools/game_check.js` plays every level to prove it can be finished. Run it after
  changing a level.
