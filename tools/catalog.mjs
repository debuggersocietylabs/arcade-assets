// Merge tools/.entries/*.json into catalog.json and regenerate CREDITS.md.
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, io, readCatalog } from './lib.mjs';

const dir = join(ROOT, 'tools', '.entries');
const byId = new Map(readCatalog().assets.map((a) => [a.id, a]));
if (existsSync(dir)) for (const f of readdirSync(dir)) {
  const e = JSON.parse(readFileSync(join(dir, f), 'utf8'));
  byId.set(e.id, e);
}
const assets = [...byId.values()]
  .filter((a) => (a.files ?? [a.file]).every((f) => existsSync(join(ROOT, f))))
  .sort((a, b) => a.id.localeCompare(b.id));
// List the named parts of multi-object models (building packs, vehicle wheels) so games can pick them apart.
for (const a of assets) {
  if (a.file?.endsWith('.glb') && ['building', 'vehicle', 'prop', 'weapon'].includes(a.category) && !a.nodes) {
    const doc = await io().read(join(ROOT, a.file));
    a.nodes = [...new Set(doc.getRoot().listNodes().filter((n) => n.getMesh() || n.listChildren().length).map((n) => n.getName()).filter(Boolean))].slice(0, 60);
  }
}
writeFileSync(join(ROOT, 'catalog.json'), JSON.stringify({ assets }, null, 1) + '\n');
rmSync(dir, { recursive: true, force: true });

const credit = new Map();
for (const a of assets) {
  const key = `${a.license}|${a.author}`;
  if (!credit.has(key)) credit.set(key, []);
  credit.get(key).push(a);
}
let md = '# Credits\n\nEvery asset in this repository, grouped by licence and author. CC-BY assets **must** stay credited.\n';
for (const [key, list] of [...credit].sort()) {
  const [license, author] = key.split('|');
  md += `\n## ${author} (${license})\n` + list.map((a) => `- ${a.name} (\`${a.id}\`): ${a.source}`).join('\n') + '\n';
}
writeFileSync(join(ROOT, 'CREDITS.md'), md);
const mb = assets.reduce((n, a) => n + a.bytes, 0) / 1048576;
const counts = assets.reduce((m, a) => ((m[a.category] = (m[a.category] ?? 0) + 1), m), {});
console.log(`${assets.length} assets, ${mb.toFixed(1)} MB`, JSON.stringify(counts));
