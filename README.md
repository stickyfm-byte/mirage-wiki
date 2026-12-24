# Mirage Wiki

The wiki for the Mirage SMP. It is a plain website: no server and nothing to install.

## Editing
Open `/admin/` on the wiki and sign in with a GitHub token that has **Contents: Read and write** on this repository only. Publishing rebuilds every page that changed.

- **Skins:** press Skins and drop all the PNG files in at once. A file named after the character or their Minecraft name finds its own page.
- **Weapons:** drop an item's texture on a weapon's page. The empty space around it is trimmed so it sits in the middle, and "Turns in 3D" switches between flat and 3D. Square frames side by side play as an animation.
- **Settings:** the wiki's name, notice, theme and front page, with a live preview. "Same as main website" follows the main site's theme and seasonal schedule.
- **New videos:** when the main site lists a video after the last one the story covers, the front page shows it and the editor's "Continue the story" button turns it into the next chapter.
- **Videos in a page:** put a YouTube link on its own line, with a title after it if you like.
- **Links:** names of characters, weapons, places and factions link themselves. Add nicknames under "Other names that link here".
- **Story:** start each chapter with `### 44. The Next Chapter`, so `[[Chapter 44]]` works everywhere and Appearances fill themselves in.

## Files
- `wiki.json` holds all the content. The pages in `story/`, `characters/`, `weapons/`, `places/` and `factions/` are made from it, so edit the content and not those pages.
- `assets/render.js` turns the content into pages. `node build.mjs` does the same from the command line.
- `assets/theme.js` holds the themes, and copies the main Mirage site's when none is chosen.
- When a file in `assets/` changes, raise the number after `?v=` in `assets/render.js` (`V`) and `admin/index.html`, so nobody keeps an old copy.
