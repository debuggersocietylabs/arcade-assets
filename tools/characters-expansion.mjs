// Additional MIT adult Rocketbox skins. Existing assets and animation files are never rewritten.
import { writeFileSync, readFileSync } from 'node:fs';
import sharp from 'sharp';
import { weld, simplify, dedup, prune } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import { fetchBytes, io, outPath, record } from './lib.mjs';
import { THREE, parseFbx, toGlb } from './fbx-node.mjs';
import { decodeTga } from './tga.mjs';
import { sortJoints } from './sort-joints.mjs';

const RAW = 'https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master/Assets';
const SOURCE = 'https://github.com/microsoft/Microsoft-Rocketbox';
const META = { license: 'MIT', author: 'Microsoft (Rocketbox Avatar Library)', source: SOURCE };

const tree = JSON.parse((await fetchBytes('https://api.github.com/repos/microsoft/Microsoft-Rocketbox/git/trees/master?recursive=1')).toString());
const paths = tree.tree.map(t => t.path);
const selected = JSON.parse(readFileSync(new URL('./character-expansion-manifest.json', import.meta.url)));
const slug = n => n.toLowerCase().replaceAll('_', '-');
function loadScene(fbx) {
  const lights = [];
  fbx.traverse((o) => o.isLight && lights.push(o));
  lights.forEach((l) => l.removeFromParent());
  // Drop the FBX's (empty) texture slots; real textures are attached afterwards with gltf-transform.
  fbx.traverse((o) => {
    for (const m of [o.material ?? []].flat()) for (const key of Object.keys(m)) if (m[key]?.isTexture) m[key] = null;
  });
  const holder = new THREE.Group();
  holder.name = 'character';
  holder.scale.setScalar(0.01); // centimetres -> metres
  while (fbx.children.length) holder.add(fbx.children[0]);
  return holder;
}

async function texture(doc, folder, file, size, { png = false } = {}) {
  // Some avatars name variants differently (e.g. body_color_acu.tga, or material "x_A_head" with head_color_a.tga).
  const wanted = file.replace('.tga', '').replace('_A_', '_');
  const match = paths.find((p) => p === `Assets/${folder}/Textures/${file}`)
    ?? paths.find((p) => p.startsWith(`Assets/${folder}/Textures/${wanted}`) && /_[a-z]+\.tga$/.test(p));
  if (!match) return null;
  const path = match.slice('Assets/'.length);
  const img = decodeTga(await fetchBytes(`${RAW}/${path}`));
  let s = sharp(img.data, { raw: { width: img.width, height: img.height, channels: img.channels } }).resize(size, size, { fit: 'inside' });
  s = png ? s.png({ palette: true, quality: 85 }) : s.removeAlpha().jpeg({ quality: 82 });
  return doc.createTexture(file.replace('.tga', '')).setImage(await s.toBuffer()).setMimeType(png ? 'image/png' : 'image/jpeg');
}

async function character(group, name) {
  if (group === 'Children' || /child/i.test(name)) throw new Error('child avatars are not allowed');
  const folder = `Avatars/${group}/${name}`;
  const fbxPath = `${folder}/Export/${name}.fbx`;
  if (!paths.includes(`Assets/${fbxPath}`)) return console.log('skip (not found)', name);
  const glb = await toGlb(loadScene(parseFbx(await fetchBytes(`${RAW}/${fbxPath}`))));
  const doc = await io().readBinary(glb);
  for (const mat of doc.getRoot().listMaterials()) {
    const m = mat.getName();
    const cut = /opacity/.test(m);
    const color = await texture(doc, folder, `${m}_color.tga`, /body|head/.test(m) ? 1024 : 512, { png: cut });
    const normal = /body|head/.test(m) ? await texture(doc, folder, `${m}_normal.tga`, 512) : null;
    mat.setBaseColorFactor([1, 1, 1, 1]).setMetallicFactor(0).setRoughnessFactor(0.85).setEmissiveFactor([0, 0, 0]);
    if (color) mat.setBaseColorTexture(color);
    if (normal) mat.setNormalTexture(normal);
    if (cut) mat.setAlphaMode('MASK').setAlphaCutoff(0.4).setDoubleSided(true);
  }
  // FBX texture coordinates start at the bottom-left; glTF's start at the top-left.
  const flipped = new Set();
  for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) {
    const uv = prim.getAttribute('TEXCOORD_0');
    if (!uv || flipped.has(uv)) continue;
    flipped.add(uv);
    const a = uv.getArray();
    for (let i = 1; i < a.length; i += 2) a[i] = 1 - a[i];
    uv.setArray(a);
  }
  sortJoints(doc);
  await doc.transform(prune(), dedup());
  for (const [suffix, ratio] of [['', 1], ['.lod', 0.2]]) {
    const copy = await io().readBinary(await io().writeBinary(doc));
    if (ratio < 1) {
      await MeshoptSimplifier.ready;
      await copy.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio, error: 0.02 }), prune());
      for (const t of copy.getRoot().listTextures()) {
        const keep = t.getMimeType() === 'image/png';
        const s = sharp(Buffer.from(t.getImage())).resize(256, 256, { fit: 'inside' });
        t.setImage(await (keep ? s.png({ palette: true }) : s.jpeg({ quality: 78 })).toBuffer());
      }
      for (const mat of copy.getRoot().listMaterials()) mat.setNormalTexture(null);
      await copy.transform(prune());
    }
    const file = `characters/${slug(name)}${suffix}.glb`;
    writeFileSync(outPath(file), await io().writeBinary(copy));
    await record({ id: `character/${slug(name)}${suffix}`, category: 'character', name: name.replaceAll('_', ' '), file, ...META,
      gender: name.startsWith('Female') || name.includes('_Female') ? 'female' : 'male', lod: ratio < 1 });
  }
  console.log('ok', name);
}


for (const {group,name} of selected.filter(x=>!process.argv[2]||x.name===process.argv[2])) await character(group,name);
