# Asset guide for Harbor City and Last Sightline

The library is self-hosted at `https://debuggersocietylabs.github.io/arcade-assets/`. Games should request individual files when needed, not download the entire catalog. Every entry in `catalog.json` has its original author, source and licence. The visible in-game credits link points to `CREDITS.md`.

## Finding assets

Use the catalog's `category`, `tags`, `lod`, `rig`, `animations`, `size`, `minY` and `nodes` fields. New Poly Haven surfaces use a `ph-` prefix so existing ambientCG paths remain unchanged. New action libraries use separate filenames; existing games do not silently change animations when this collection grows.

| Planned use | Library entries / folders |
| --- | --- |
| Shop, apartment, safehouse and office interiors | `props/modern-*`, `props/sofa-*`, `props/wooden-*`, `props/dining-*`, `props/metal-office-desk.glb`, storage/display shelves and chairs; `interiors-and-shops` tag |
| Rooftop sniper cover and surveillance | `props/exterior-aircon-unit.glb`, `props/security-camera-01.glb`, `props/security-camera-02.glb`, `props/modular-airduct-*.glb`, `props/binoculars.glb` |
| Harbor, warehouse and industrial district | `props/overhead-crane.glb`, modular pipes/ducts, industrial lamps, cargo crates, barrels, ladders, hand trucks, storage carts, lifebuoy and sea marker; `industry-and-harbor` tag |
| Streets and courtyards | Planter boxes, metal gates, gutters, cables, roller-shutter windows, outdoor tables and seating; `urban-infrastructure` tag |
| Parks, hills, rural outskirts and a second island | `nature/coast-*.glb`, `nature/coastal-cliff-*.glb`, trees, saplings, shrubs, grass, ferns, rocks, roots and stumps; `nature-and-terrain` tag |
| Heists, work and exploration interactions | Crowbar, bolt cutters, clipboard, tools, binoculars, flashlight, crates and work props; `mission-and-work-props` tag |
| Surface variety and weather | `textures/ph-*/`: asphalt, crosswalk brick, damaged concrete, warehouse flooring, plaster, metal, leather, tiles, gravel, muddy tracks, beach sand, snow and wood |
| Lighting and time of day | Existing day/sunset/overcast/night skies plus extra dawn, sunset, clear-night and moonlit environments in `hdri/` |
| Civilian and occupation diversity | 67 additional MIT adult Rocketbox skins, each with a `.lod.glb` companion, including business, construction, medical, fire, police and security roles |

## Animation compatibility

### Ready to retarget by existing Rocketbox bone names

These files use the same adult rigs as the current games. Load once per scene, clone groups per character with the existing `retarget()` helper, and play the named clip. They are optional additions; the previously published `male.glb`, `female.glb` and `*-actions.glb` are unchanged.

- `animations/{male,female}-u1-movement.glb`: crouch, jump start/air/land, roll, swim and alternate walking.
- `animations/{male,female}-u1-social.glb`: talking, dance, torch idle and entering/exiting/sustaining a seated pose.
- `animations/{male,female}-u1-interactions.glb`: kneeling work, pickup, hit reactions, interaction, pistol elevation, punches, pushing and melee.
- `animations/{male,female}-u2-traversal.glb`: one-metre climb, getting up, jumps, slides and carrying while walking.
- `animations/{male,female}-u2-civilian.glb`: opening a chest, consuming an item, farming/watering, leaning/calling at a rail, phone call, throwing, chopping and agreeing.
- `animations/{male,female}-u2-melee.glb`: knockback, hook punch and melee attack/recovery sequences.
- `animations/{male,female}-kay-ranged.glb`: `handgun_aim`, `handgun_reload`, `handgun_fire`, `handgun_firing`, `rifle_aim`, `rifle_reload`, `rifle_fire`, `rifle_firing`.

The Quaternius additions contain 66 source motions, baked separately for male and female adult rigs. Eight KayKit firearm motions are also baked for both adult rigs. These are motion assets, not working gameplay features: coordinate them with physics, collision, ammunition, action durations and saved state. Horizontal hip drift is removed; authored vertical motion remains. Climbing/swimming needs coordinated gameplay movement. Per-weapon finger/hand placement and smooth transitions still require integration and visual testing. The KayKit source proportions differ from realistic humans, so verify each weapon pose before enabling it.

### Source-rig motion collections for future retargeting

`animations/kaykit-medium-{combatmelee,combatranged,general,movementadvanced,movementbasic,simulation,tools}.glb` contain 103 additional source-rig motions. They contain skeleton/animation data only, with no mannequin geometry. They use KayKit names, not Rocketbox names: do not pass them directly to the current name-matching retarget helper. The source special/skeleton, magic, bow and spawn clips are omitted. The two `*-kay-ranged.glb` files above are the already-retargeted firearm subset.

## Integration and performance

- Models retain source metre scale and origins. Use `size` and `minY` to position them before authoring colliders; check the model's forward axis. Do not reuse a large bounding sphere as a precise vehicle or cover collider.
- Modular kits contain multiple laid-out parts. Inspect `nodes`, select/instance the needed parts and author a district layout. Do not drop an entire kit into the street as one prop.
- Prefer `.lod.glb` for distant scenery, crowds and low quality. New scenery LODs target about 2,500 triangles with 256px textures and omit normal/AO textures. Keep collision based on gameplay geometry, not the currently displayed LOD.
- Use instancing, distance culling and district streaming. Loading more files into the library does not mean the games should load them all at startup.
- PBR color maps are sRGB; normal/roughness/AO/metalness maps are linear. Normal maps use OpenGL orientation. Surface tile size and HDRI sun direction/exposure need scene-specific tuning.
- Every game integration must retain visible credits, keyboard controls, honest rule/browser tests and compatible saves. No child characters, real brands or ripped game assets.

## Acquisition and verification

The manifests and receipts under `tools/` document the accepted sources, downloads and original hashes. `expansion-exclusions.json` records omitted oversized/unavailable source models and assets whose markings could not be confidently cleared of branding. Downloaded source data is temporary; the importer parses it and never executes downloaded code.

```sh
cd tools
python expand-polyhaven.py all
python character-expansion-fetch.py
node animation-expansion.mjs /path/to/UAL1_Standard.glb /path/to/UAL2_Standard.glb
node kaykit-expansion.mjs /path/to/extracted/Rig_Medium
node reconcile-characters.mjs
npm run catalog
node --test expansion.test.mjs action-animations.test.mjs
npm run validate
```

Poly Haven API requests identify this project with a dedicated User-Agent. Acquisition tooling is powered by Poly Haven; games use the downloaded, self-hosted CC0 files and do not depend on the live Poly Haven API. Source licences are preserved under `licenses/`.

## Remaining high-value gaps

Dedicated realistic motorcycle/handlebar poses; paired adult hostage animations; modern helicopters, rail vehicles and modern cargo ships with clear redistribution rights; detailed enterable storefront shells; destructible/ragdoll setups. Existing cars, boats and aircraft remain available. Do not fill these gaps with incompatible, branded, ripped, or redistribution-restricted files.

## Combat feedback masks — 2026-12-03

Six 256px CC0 Kenney Particle Pack masks in `textures/combat-fx/`: smoke, dust, spark, scorch, flame and muzzle. Use small pooled billboards and surface-oriented scorch cards; tint dust by surface and use brief sparks only for metal. Source licence is preserved at `licenses/kenney-particle-pack.txt`; the receipt and repeatable importer are under `tools/combat-effects*`. Keep bright effects brief and particle counts bounded.
