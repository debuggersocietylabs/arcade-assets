# arcade-assets

Realistic 3D models, characters, animations, textures and skies shared by the games in
[debuggersocietylabs/arcade](https://github.com/debuggersocietylabs/arcade). Published with GitHub Pages at
https://debuggersocietylabs.github.io/arcade-assets/ (index: [`catalog.json`](catalog.json), attribution: [`CREDITS.md`](CREDITS.md)).

## Publishing
Settings → Pages → Source: **GitHub Actions**. `.github/workflows/pages.yml` republishes the site on every push to `main`
(everything except `tools/`).

## Adding assets
```bash
cd tools && npm ci
# add the item to the matching script (characters.mjs, polyhaven.mjs, textures.mjs, sketchfab-picks.mjs)
npm run polyhaven        # or characters / textures / sketchfab
npm run catalog          # updates catalog.json and CREDITS.md
npm run validate
```
Sketchfab needs a personal API token in `SKETCHFAB_TOKEN` or `~/.config/arcade/sketchfab_token`. Never commit it.

Licences differ per asset: see `catalog.json` and `CREDITS.md`. CC-BY assets require credit.
