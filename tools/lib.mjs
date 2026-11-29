// Shared helpers for the asset pipeline. Downloads are untrusted data: they are only parsed, never executed.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(ROOT, 'tools', '.cache');
const UA = 'arcade-asset-fetch/1.0';

/** Download once into tools/.cache and return the bytes. */
export async function fetchBytes(url, headers = {}) {
  const key = join(CACHE, createHash('sha1').update(url).digest('hex'));
  if (existsSync(key)) return readFileSync(key);
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA, ...headers } });
      if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
      const buf = Buffer.from(await res.arrayBuffer());
      mkdirSync(CACHE, { recursive: true });
      writeFileSync(`${key}.${process.pid}.part`, buf); // write then rename: parallel runs never see half a file
      renameSync(`${key}.${process.pid}.part`, key);
      return buf;
    } catch (err) {
      if (attempt >= 8) throw err;
      await new Promise((r) => setTimeout(r, attempt * 5000));
    }
  }
}
export const fetchJson = async (url) => JSON.parse((await fetchBytes(url)).toString('utf8'));

export const io = () => new NodeIO().registerExtensions(ALL_EXTENSIONS);

export function outPath(rel) {
  const p = join(ROOT, rel);
  mkdirSync(dirname(p), { recursive: true });
  return p;
}

const CATALOG = join(ROOT, 'catalog.json');
const readCatalog = () => (existsSync(CATALOG) ? JSON.parse(readFileSync(CATALOG, 'utf8')) : { assets: [] });

/** Add or replace one catalog entry (keyed by id). Fills in size and, for models, dimensions and triangle count. */
export async function record(entry) {
  const files = entry.files ?? [entry.file];
  entry.bytes = files.reduce((n, f) => n + statSync(join(ROOT, f)).size, 0);
  if (entry.file?.endsWith('.glb')) {
    const doc = await io().read(join(ROOT, entry.file));
    const root = doc.getRoot();
    let tris = 0;
    for (const mesh of root.listMeshes()) for (const p of mesh.listPrimitives()) tris += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3;
    entry.triangles = Math.round(tris);
    const scene = root.listScenes()[0];
    if (scene && tris > 0) {
      const { min, max } = getBounds(scene);
      entry.size = max.map((v, i) => +(v - min[i]).toFixed(2));
      entry.minY = +min[1].toFixed(2);
    }
    const anims = root.listAnimations().map((a) => a.getName());
    if (anims.length) entry.animations = anims;
  }
  // One file per asset so several scripts can run at once; `npm run catalog` merges them into catalog.json.
  const part = join(ROOT, 'tools', '.entries', `${entry.id.replaceAll('/', '__')}.json`);
  mkdirSync(dirname(part), { recursive: true });
  writeFileSync(part, JSON.stringify(entry));
}
export { readCatalog };
