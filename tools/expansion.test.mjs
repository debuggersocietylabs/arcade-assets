import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import sharp from 'sharp';
import {io,ROOT} from './lib.mjs';
const catalog=JSON.parse(readFileSync(join(ROOT,'catalog.json'))).assets;
const baseline=JSON.parse(readFileSync(new URL('./expansion-baseline.json',import.meta.url)));
const old=new Set(baseline.map(b=>b.asset.id));const added=catalog.filter(a=>!old.has(a.id));
test('existing catalog contracts and published binaries remain byte-for-byte unchanged',()=>{
 for(const b of baseline){assert.deepEqual(catalog.find(a=>a.id===b.asset.id),b.asset,b.asset.id);for(const[f,hash]of Object.entries(b.sha256))assert.equal(createHash('sha256').update(readFileSync(join(ROOT,f))).digest('hex'),hash,f);}
});
test('curated additions contain actual embedded geometry or motion, with browser-safe textures and finite tracks',async()=>{
 assert.ok(added.length>400,'expansion must contain the curated assets, not just metadata');
 for(const a of added){
  assert.ok(['CC0-1.0','MIT','CC-BY-4.0'].includes(a.license));
  assert.ok(a.author&&a.source.startsWith('https://'));
  if(!a.file?.endsWith('.glb'))continue;
  const doc=await io().read(join(ROOT,a.file));
  for(const ext of doc.getRoot().listExtensionsUsed())assert.ok(!['KHR_draco_mesh_compression','EXT_meshopt_compression','KHR_texture_basisu'].includes(ext.extensionName),a.id);
  for(const b of doc.getRoot().listBuffers())assert.equal(b.getURI(),'',a.id+' external buffer');
  for(const t of doc.getRoot().listTextures()){
   assert.equal(t.getURI(),'',a.id+' external image');const m=await sharp(Buffer.from(t.getImage())).metadata();assert.ok(m.width<=1024&&m.height<=1024,a.id);
  }
  if(a.category==='animation')assert.ok(doc.getRoot().listAnimations().length>0,a.id);
  else {assert.ok(a.triangles>0,a.id);assert.ok(a.size.every(n=>Number.isFinite(n)&&n>0),a.id);}
  for(const animation of doc.getRoot().listAnimations())for(const channel of animation.listChannels()){
   assert.ok(channel.getTargetNode(),a.id);const sampler=channel.getSampler();assert.equal(sampler.getInput().getCount(),sampler.getOutput().getCount(),a.id);
   assert.ok([...sampler.getOutput().getArray()].every(Number.isFinite),a.id);
  }
 }
});
test('additional characters come only from the explicit adult allowlist and include usable low-detail companions',()=>{
 const list=JSON.parse(readFileSync(new URL('./character-expansion-manifest.json',import.meta.url)));
 for(const {group,name}of list){
  assert.ok(['Adults','Professions'].includes(group));assert.ok(!/child|party|sports|military/i.test(name));
  const id='character/'+name.toLowerCase().replaceAll('_','-');const full=catalog.find(a=>a.id===id),low=catalog.find(a=>a.id===id+'.lod');assert.ok(full&&low,id);assert.ok(low.triangles<full.triangles,id);
 }
});
test('KayKit source files contain no mannequin geometry and identify the retargeting requirement',async()=>{
 for(const a of added.filter(a=>a.rig==='kaykit-medium')){
  const doc=await io().read(join(ROOT,a.file));assert.equal(doc.getRoot().listMeshes().length,0,a.id);assert.ok(a.retargetRequired);
  assert.ok(doc.getRoot().listAnimations().every(g=>!/Magic|Skeletons_|Spawn_|T-Pose/.test(g.getName())),a.id);
 }
 for(const gender of ['male','female']){
  const doc=await io().read(join(ROOT,`animations/${gender}-kay-ranged.glb`));
  for(const name of ['rifle_aim','rifle_reload','rifle_fire','handgun_aim'])assert.ok(doc.getRoot().listAnimations().some(a=>a.getName()===name),name);
  assert.ok(doc.getRoot().listAnimations().flatMap(a=>a.listChannels()).every(c=>c.getTargetNode().getName().startsWith('Bip01')),gender);
 }
});
