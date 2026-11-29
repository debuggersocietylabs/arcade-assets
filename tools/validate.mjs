// Run before every commit to this repository: npm run validate
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { ROOT } from './lib.mjs';

const ALLOWED_LICENSES = ['CC0-1.0', 'MIT', 'CC-BY-4.0'];
const FOLDERS = ['animations', 'audio', 'buildings', 'characters', 'hdri', 'nature', 'props', 'textures', 'vehicles', 'weapons'];
const MAX_FILE = 8 * 1048576;
const MAX_BUILDING_FILE = 16 * 1048576; // building packs hold many buildings and facade textures
const MAX_TOTAL = 900 * 1048576; // GitHub Pages sites are capped at 1 GB

const walk = (d) => (existsSync(d) ? readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)])) : []);
const files = FOLDERS.flatMap((f) => walk(join(ROOT, f))).map((f) => relative(ROOT, f)).filter((f) => !f.endsWith('.DS_Store'));
const { assets } = JSON.parse(readFileSync(join(ROOT, 'catalog.json'), 'utf8'));
const listed = new Set(assets.flatMap((a) => a.files ?? [a.file]));
const problems = [];

for (const f of files) {
  if (!listed.has(f)) problems.push(`${f}: not in catalog.json`);
  if (statSync(join(ROOT, f)).size > (f.startsWith('buildings/') ? MAX_BUILDING_FILE : MAX_FILE)) problems.push(`${f}: too large`);
}
for (const a of assets) {
  if (!ALLOWED_LICENSES.includes(a.license)) problems.push(`${a.id}: licence ${a.license} is not allowed`);
  if (!a.author || !/^https:\/\//.test(a.source ?? '')) problems.push(`${a.id}: missing author or source`);
  if (a.category === 'character' && /child|kid|boy|girl|baby|teen/i.test(`${a.id} ${a.name}`)) problems.push(`${a.id}: child characters are never allowed`);
  for (const f of a.files ?? [a.file]) if (!existsSync(join(ROOT, f))) problems.push(`${a.id}: ${f} is missing`);
}
const total = files.reduce((n, f) => n + statSync(join(ROOT, f)).size, 0);
if (total > MAX_TOTAL) problems.push(`library is ${(total / 1048576).toFixed(0)} MB, over the 900 MB limit`);

console.log(`${assets.length} assets, ${files.length} files, ${(total / 1048576).toFixed(1)} MB`);
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log('library OK');
