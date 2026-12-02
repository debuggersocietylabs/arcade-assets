# 2026-12-02 asset expansion

Added 541 catalog entries, bringing the shared library from 197 to 738 entries and about 631 MB.

- 181 new scenery/prop models for interiors, rooftops, streets, harbor/industry, parks, coastline and rural terrain.
- 67 new adult Rocketbox skins, each with a low-detail companion.
- 149 low-detail scenery variants, in addition to the 67 character LODs.
- 48 PBR surface sets and eight 1K lighting environments.
- 21 new animation files: six Quaternius packs per adult rig; seven geometry-free KayKit source collections; and one retargeted firearm pack per adult rig. The new animation files contain 251 clip variants, including 66 Quaternius source motions baked for both rigs and 103 KayKit source motions with an eight-motion firearm subset also baked for both rigs.

No existing published binaries or catalog contracts were changed. Existing games load only files they request; adding the library content does not force larger game startup downloads.

Sources: Poly Haven (CC0), Microsoft Rocketbox (MIT), Quaternius UAL1/UAL2 Standard (CC0 motion, MIT target rigs) and Kay Lousberg/KayKit (CC0 motion, MIT target rigs where retargeted). Source licences, authors, URLs, acquisition manifests, checksums and exclusions are retained. No child characters, paid/restricted tiers or ripped game content were imported. Eleven candidate props were omitted because their markings could not be confidently cleared of branding; four other source models were unavailable in the needed format or too large for this importer.

Verification: catalog and size/licence validation pass; six regression/integrity tests pass, including unchanged baseline binaries, embedded textures, finite motion tracks, adult allowlist/LODs and mannequin-free KayKit source sets. Browser-rendered front/back views of all 67 new adult characters and representative scenery were reviewed without captured runtime errors. Representative climbing, swimming and rifle-aim clips were previewed on both adult rigs; scenery texture atlases and all eight skies were reviewed. Weapon grips, action blending, colliders and gameplay integration remain scene-specific work.

See ASSET_GUIDE.md for finding and integrating the files.
