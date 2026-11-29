// Warm the download cache for the character build, several files at a time.
import { readFileSync } from 'node:fs';
import { fetchBytes } from './lib.mjs';
const src = readFileSync(new URL('./characters.mjs', import.meta.url), 'utf8');
const names = [...src.matchAll(/'((?:Male|Female|Business|Police|Medical|Fire|Construction|Delivery|Chef|Military|Pilot|Gardener)_[A-Za-z_]*\d\d)'/g)].map((m) => m[1]);
const tree = JSON.parse((await fetchBytes('https://api.github.com/repos/microsoft/Microsoft-Rocketbox/git/trees/master?recursive=1')).toString());
const wanted = tree.tree.map((t) => t.path).filter((p) => {
  const m = /^Assets\/Avatars\/(Adults|Professions)\/([^/]+)\/(Export\/[^/]+(?<!_facial)\.fbx|Textures\/.*(_color|body_normal|head_normal)\.tga)$/.exec(p);
  return m && names.includes(m[2]);
});
let next = 0, done = 0;
await Promise.all(Array.from({ length: 8 }, async () => {
  while (next < wanted.length) {
    const p = wanted[next++];
    await fetchBytes(`https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master/${p}`).catch((e) => console.log('FAIL', p, e.message));
    if (++done % 25 === 0) console.log(done, '/', wanted.length);
  }
}));
console.log('prefetch complete', wanted.length);
