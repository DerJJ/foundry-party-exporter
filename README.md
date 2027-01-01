# Foundry Party Exporter

A Tampermonkey userscript for [Foundry VTT](https://foundryvtt.com/) that exports your party's character sheets as JSON, in one zip. It works entirely from your browser, with no GM role needed.

Useful for looking at builds, comparing characters or processing sheets outside Foundry.

Made for the **Pathfinder 2e** (`pf2e`) system. On systems without a party actor it falls back to all player-owned actors of type `character`, which is untested.

To save modules and their compendium packs, see the companion script [Foundry Module Archiver](https://github.com/DerJJ/foundry-module-archiver).

> **AI disclaimer:** This project is vibe coded with [Claude](https://claude.ai/). Review the source yourself before relying on it for anything you care about.

## Installation

1. Install [Tampermonkey](https://www.tampermonkey.net/) for your browser.
2. **Chrome/Edge/other Chromium browsers:** open the browser's extensions page, open Tampermonkey's details, and turn on **Allow User Scripts** (or Developer Mode on older versions). Without it, no userscript runs. Firefox doesn't need this.
3. Open [`foundry-party-exporter.user.js`](https://raw.githubusercontent.com/DerJJ/foundry-party-exporter/main/foundry-party-exporter.user.js) and confirm the installation. If Tampermonkey doesn't offer to install it, create a new script in its dashboard and paste in the contents of the file.
4. Reload Foundry.

### Which pages it runs on

The script matches `*://*/game`, the normal address of a running Foundry world. If your server uses a route prefix (for example `https://example.com/foundry/game`), add a matching line to the script header:

```
// @match        https://example.com/foundry/game
```

## Usage

1. Open your world and wait until it has finished loading. An **Export party** button appears directly above Foundry's list of connected players, and moves with it when it grows or is expanded. With Foundry Module Archiver installed too, all buttons share one column.
2. Click it. When it reads **Save party zip (…)**, click it again to download `foundry-party-<world>-<date>.zip`.

## What ends up in the zip

```
_party-report.json
party/
  <character name>-<actor id>.json
```

There is one file for each party member and for each of their familiars. `_party-report.json` lists them with level, item count and `shared`, which says whether your user is allowed to open that sheet in Foundry.

## Whose sheets are exported

**All party members' sheets are exported, including ones you have no permission to open.** Foundry sends every actor of a world to every connected browser, and this script reads them from there. Ask your table before you use it.

These details are removed from every sheet:

- the biography
- GM notes and secret text blocks
- the true nature of unidentified items: only the name, image and description shown to players remain
- ownership settings, and the token's own name, which is sometimes the player's real name

Also left out are conditions and timed effects, because they belong to the moment. Effects with unlimited duration stay, unless they are hidden from players.

This is a best effort, not a guarantee. Module data (flags) on characters is kept because some rules need it, and it could contain anything a module stores there.

## Limitations

- **Export only.** The files are edited as described above, and the script has no import.
- Images are not included, only their paths.

## Privacy

Everything happens in your browser, and nothing is uploaded. The script loads [JSZip](https://stuk.github.io/jszip/) from cdnjs.

## License

[MIT](LICENSE)
