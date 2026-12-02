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

### Action animations (Quaternius UAL1 Standard)

`animations/male-actions.glb` and `female-actions.glb` contain seven authored clips baked onto the existing Rocketbox skeletons: collapse, jog, sprint, pistol aim/fire/reload and driving. The motion is CC0 from [Quaternius](https://quaternius.com/packs/universalanimationlibrary.html); the skeleton is MIT from Microsoft Rocketbox. Both original licences are retained under `licenses/`. Catalog entries use MIT for the combined derived files, with source motion and authors documented.

To regenerate, download the free Standard pack from the author's page, check `License.txt`, extract `Unreal-Godot/UAL1_Standard.glb`, then run `node quaternius-rocketbox.mjs /path/to/UAL1_Standard.glb` from `tools/`. The importer calibrates the different bind poses, bakes world-space rotations at 30 fps, retains hip bob/collapse, and removes locomotion drift. Run `node --test action-animations.test.mjs`, `npm run catalog`, and `npm run validate`. Models, executables and unrelated motions from the downloaded archive are not published. Weapon finger grips and motorcycle-specific riding still need dedicated refinement.

## Expanded collection

See [ASSET_GUIDE.md](ASSET_GUIDE.md) for district/interior/mission suggestions, adult character varieties, animation compatibility, LOD usage and the acquisition commands. The expansion adds separate optional packs; existing published model, animation and texture files remain byte-for-byte unchanged. The manifests/receipts in `tools/` preserve provenance and exclusions, and `node --test tools/expansion.test.mjs tools/action-animations.test.mjs` checks compatibility and integrity.
