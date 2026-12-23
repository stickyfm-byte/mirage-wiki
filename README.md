# Mirage Wiki

The wiki for the Mirage SMP. It is a plain website: no server and nothing to install.

## Editing
Open `/admin/` on the wiki and sign in with a GitHub token that has **Contents: Read and write** on this repository only. Publishing rebuilds every page that changed.

- **Skins:** press Skins and drop all the PNG files in at once. A file named after the character or their Minecraft name finds its own page.
- **Weapons:** drop an item's 16×16 or 32×32 PNG texture on a weapon's page and it shows in 3D. Square frames side by side play as an animation.
- **Main page:** choose the featured article and picture, and edit the lists, under Wiki settings.
- **Links:** names of characters, weapons, places and factions link themselves. Add nicknames under "Other names that link here".
- **Story:** start each chapter with `### 44. The Next Chapter`, so `[[Chapter 44]]` works everywhere and Appearances fill themselves in.

## Files
- `wiki.json` holds all the content. The pages in `story/`, `characters/`, `weapons/`, `places/` and `factions/` are made from it, so edit the content and not those pages.
- `assets/render.js` turns the content into pages. `node build.mjs` does the same from the command line.
- `assets/theme.js` copies the colours of the main Mirage site, seasonal themes included.
