// Carve the tallest downtown buildings out of buildings/downtown-set.glb into one small file.
// Each tower is its own root node named tower-<name>, origin at the footprint centre on the ground, +Y up.
// Source: Daniel Zhabotinsky, "Downtown Buildings Set" (CC-BY-4.0), see the downtown-set catalog entry.
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { getBounds } from '@gltf-transform/core';
import { prune, dedup, textureCompress } from '@gltf-transform/functions';
import sharp from 'sharp';
import { ROOT, io, outPath } from './lib.mjs';

const PICK = {
  'modern-5': 'Downtown_ModernOffice_5', 'modern-4': 'Downtown_ModernOffice_4', flatiron: 'Downtown_Flatiron_1',
  classic: 'Downtown_ClassicOffice_1', 'art-deco': 'Downtown_ArtDeco_1', residential: 'Downtown_Residential_4',
  public: 'Downtown_PublicBuilding_1', mall: 'Downtown_Mall_1', 'modern-1': 'Downtown_ModernOffice_1',
};
const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };

const doc = await io().read(join(ROOT, 'buildings/downtown-set.glb'));
const root = doc.getRoot(), scene = root.listScenes()[0];
const byName = new Map(root.listNodes().map((n) => [n.getName(), n]));
const world = {};
for (const [k, name] of Object.entries(PICK)) world[k] = byName.get(name).getWorldMatrix();
for (const n of [...scene.listChildren()]) scene.removeChild(n);
const info = {};
for (const [k, name] of Object.entries(PICK)) {
  const n = byName.get(name);
  n.getParentNode()?.removeChild(n);
  n.setMatrix(world[k]);
  const w = doc.createNode(`tower-${k}`);
  w.addChild(n);
  scene.addChild(w);
  const b = getBounds(w);
  const c = [(b.min[0] + b.max[0]) / 2, b.min[1], (b.min[2] + b.max[2]) / 2];
  w.setTranslation([-c[0], -c[1], -c[2]]);
  const b2 = getBounds(w);
  info[k] = { size: b2.max.map((v, i) => +(v - b2.min[i]).toFixed(1)) };
}
for (const m of root.listMaterials()) { const e = m.getExtension('KHR_materials_specular'); if (e) e.dispose(); }
await doc.transform(prune(), dedup(), textureCompress({ encoder: sharp, targetFormat: 'jpeg', resize: [1024, 1024], quality: 82 }));
await io().write(outPath('buildings/downtown-towers.glb'), doc);
console.log(JSON.stringify(info));
