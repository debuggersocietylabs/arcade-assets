import {test} from 'node:test';
import assert from 'node:assert/strict';
import {io,outPath} from './lib.mjs';
for(const gender of ['male','female']){
 test(`${gender} action pack has real normalised bone motion and an authored collapse`,async()=>{
  const doc=await io().read(outPath(`animations/${gender}-actions.glb`));
  const animations=new Map(doc.getRoot().listAnimations().map(a=>[a.getName(),a]));
  for(const name of ['fall','jog','sprint_action','pistol_aim','pistol_fire','pistol_reload','drive']) assert.ok(animations.has(name),name);
  for(const a of animations.values())for(const c of a.listChannels()){
   const array=c.getSampler().getOutput().getArray();assert.ok([...array].every(Number.isFinite));
   if(c.getTargetPath()==='rotation')for(let i=0;i<array.length;i+=4)assert.ok(Math.abs(Math.hypot(...array.slice(i,i+4))-1)<0.001);
  }
  const hip=animations.get('fall').listChannels().find(c=>c.getTargetNode().getName()==='Bip01'&&c.getTargetPath()==='translation').getSampler().getOutput().getArray();
  assert.ok(hip[1]-hip[hip.length-2]>50,'death must lower the pelvis at least half a metre');
  const calf=animations.get('jog').listChannels().find(c=>c.getTargetNode().getName()==='Bip01_R_Calf').getSampler().getOutput().getArray();
  assert.ok(calf.some((v,i)=>Math.abs(v-calf[i%4])>0.1),'jog must articulate the leg');
 });
}
