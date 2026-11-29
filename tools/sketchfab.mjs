// CC-BY models from Sketchfab (realistic vehicles, buildings, weapons). Needs a Sketchfab API token:
//   SKETCHFAB_TOKEN=... npm run sketchfab     or put it in ~/.config/arcade/sketchfab_token
// The token is only sent to api.sketchfab.com and is never written into this repository.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import sharp from 'sharp';
import { dedup, prune, weld, simplify } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import { fetchBytes, io, outPath, record, readCatalog } from './lib.mjs';
import { unzip } from './unzip.mjs';
import { PICKS, MAX_TRIS } from './sketchfab-picks.mjs';

const tokenFile = join(homedir(), '.config', 'arcade', 'sketchfab_token');
const TOKEN = (process.env.SKETCHFAB_TOKEN ?? (existsSync(tokenFile) ? readFileSync(tokenFile, 'utf8') : '')).trim();
if (!TOKEN) {
  console.error(`No Sketchfab token. Create one at https://sketchfab.com/settings/password and save it to ${tokenFile}`);
  process.exit(1);
}
const api = async (path, auth) => {
  const res = await fetch(`https://api.sketchfab.com/v3/${path}`, { headers: { 'User-Agent': 'arcade-asset-fetch/1.0', ...(auth ? { Authorization: `Token ${TOKEN}` } : {}) } });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${path}`);
  return res.json();
};

await MeshoptSimplifier.ready;
const have = new Set(readCatalog().assets.map((a) => a.id));
for (const [category, uid, slug] of PICKS) {
  const id = `${category}/${slug}`;
  if (have.has(id)) continue;
  try {
    const info = await api(`models/${uid}`);
    // Only CC-BY / CC0 may be committed to a public repository.
    const license = info.license?.slug;
    if (!['by', 'cc0'].includes(license)) throw new Error(`licence "${info.license?.label}" is not allowed`);
    const { gltf } = await api(`models/${uid}/download`, true);
    const work = join(tmpdir(), 'arcade-sf', uid);
    rmSync(work, { recursive: true, force: true });
    const entries = unzip(await fetchBytes(gltf.url));
    for (const [rel, data] of entries) {
      const dest = join(work, rel);
      if (!dest.startsWith(work + '/') || rel.endsWith('/')) continue;
      mkdirSync(dirname(dest), { recursive: true });
      writeFileSync(dest, data);
    }
    const doc = await io().read(join(work, 'scene.gltf'));
    let tris = 0;
    for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) tris += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3;
    await doc.transform(dedup(), weld());
    if (tris > MAX_TRIS[category]) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: MAX_TRIS[category] / tris, error: 0.01 }));
    for (const t of doc.getRoot().listTextures()) {
      const source = Buffer.from(t.getImage());
      const alpha = (await sharp(source).stats()).isOpaque === false;
      const img = sharp(source).resize(1024, 1024, { fit: 'inside', withoutEnlargement: true });
      t.setImage(await (alpha ? img.png({ palette: true }) : img.jpeg({ quality: 82 })).toBuffer()).setMimeType(alpha ? 'image/png' : 'image/jpeg').setURI('');
    }
    await doc.transform(prune());
    const file = `${category}/${slug}.glb`;
    writeFileSync(outPath(file), await io().writeBinary(doc));
    await record({ id, category: category.replace(/s$/, ''), name: info.name, file, license: license === 'cc0' ? 'CC0-1.0' : 'CC-BY-4.0',
      author: info.user.displayName || info.user.username, source: info.viewerUrl });
    console.log('ok', id, Math.round(tris), 'tris in source');
  } catch (err) {
    console.log('FAIL', id, String(err).slice(0, 160));
  }
}
