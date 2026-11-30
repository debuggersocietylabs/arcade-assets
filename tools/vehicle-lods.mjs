// Low-detail vehicles (<name>.lod.glb) for traffic, parked cars and machines without a GPU: about a fifth of the
// triangles, parts merged per material (far fewer draw calls), 256 px textures, no normal maps.
// Material names are kept, so games can still repaint the body. Run: node vehicle-lods.mjs && npm run catalog && npm run validate
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { dedup, flatten, join as joinParts, prune, simplify, weld } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { ROOT, io, outPath, record, readCatalog } from './lib.mjs';

const TARGET_TRIS = 3500;
await MeshoptSimplifier.ready;
const vehicles = readCatalog().assets.filter((a) => a.category === 'vehicle' && !a.lod && a.file.endsWith('.glb') && a.triangles > TARGET_TRIS);

for (const a of vehicles) {
  const doc = await io().read(join(ROOT, a.file));
  await doc.transform(dedup(), flatten(), joinParts({ keepNamed: false }), weld(),
    simplify({ simplifier: MeshoptSimplifier, ratio: TARGET_TRIS / a.triangles, error: 0.03 }), prune());
  for (const mat of doc.getRoot().listMaterials()) mat.setNormalTexture(null).setOcclusionTexture(null);
  await doc.transform(prune());
  for (const t of doc.getRoot().listTextures()) {
    const png = t.getMimeType() === 'image/png';
    const s = sharp(Buffer.from(t.getImage())).resize(256, 256, { fit: 'inside', withoutEnlargement: true });
    t.setImage(await (png ? s.png({ palette: true }) : s.jpeg({ quality: 78 })).toBuffer()).setMimeType(png ? 'image/png' : 'image/jpeg');
  }
  const file = a.file.replace(/\.glb$/, '.lod.glb');
  writeFileSync(outPath(file), await io().writeBinary(doc));
  const { id, category, name, license, author, source } = a;
  await record({ id: `${id}.lod`, category, name, file, license, author, source, lod: true });
  console.log('ok', file);
}
