// Bake licensed Quaternius UAL clips onto Rocketbox rigs in world space.
// Usage: node quaternius-rocketbox.mjs /path/to/UAL1_Standard.glb
// Download Standard from the author's page, inspect License.txt (CC0), then pass its GLB.
import {writeFileSync} from 'node:fs';
import {Quaternion,Vector3} from 'three';
import {prune,dedup,resample} from '@gltf-transform/functions';
import {io,outPath,record} from './lib.mjs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
export async function retargetPack(sourcePath, pack = {}) {
const source=await io().read(sourcePath);
const names = pack.skeleton === 'kaykit-medium'
 ? {hips:'Bip01_Pelvis',spine:'Bip01_Spine',chest:'Bip01_Spine2',head:'Bip01_Head'}
 : {pelvis:'Bip01_Pelvis',spine_01:'Bip01_Spine',spine_02:'Bip01_Spine1',spine_03:'Bip01_Spine2',neck_01:'Bip01_Neck',Head:'Bip01_Head'};
if(pack.skeleton === 'kaykit-medium') {
 for(const side of ['l','r'])for(const [a,b]of Object.entries({upperarm:'UpperArm',lowerarm:'Forearm',hand:'Hand',upperleg:'Thigh',lowerleg:'Calf',foot:'Foot',toes:'Toe0'}))names[`${a}.${side}`]=`Bip01_${side.toUpperCase()}_${b}`;
} else for(const side of ['l','r'])for(const [a,b]of Object.entries({clavicle:'Clavicle',upperarm:'UpperArm',lowerarm:'Forearm',hand:'Hand',thigh:'Thigh',calf:'Calf',foot:'Foot',ball:'Toe0'}))names[`${a}_${side}`]=`Bip01_${side.toUpperCase()}_${b}`;
const clips=pack.clips ?? {Death01:'fall',Jog_Fwd_Loop:'jog',Sprint_Loop:'sprint_action',Pistol_Aim_Neutral:'pistol_aim',Pistol_Shoot:'pistol_fire',Pistol_Reload:'pistol_reload',Driving_Loop:'drive'};
const q=a=>new Quaternion().fromArray(a); const v=a=>new Vector3().fromArray(a);
const srcNodes=source.getRoot().listNodes();const srcMap=new Map(srcNodes.map(n=>[n.getName(),n]));
const srcRest=new Map(srcNodes.map(n=>[n,{r:n.getRotation(),t:n.getTranslation()}]));
const srcWorld=new Map(srcNodes.map(n=>[n,{q:q(n.getWorldRotation()),p:v(n.getWorldTranslation())}]));
const nextBone = pack.skeleton === 'kaykit-medium' ? {hips:'spine',spine:'chest',chest:'head'} : {pelvis:'spine_01',spine_01:'spine_02',spine_02:'spine_03',spine_03:'neck_01',neck_01:'Head'};
if(pack.skeleton === 'kaykit-medium'){
 for(const side of ['l','r'])for(const[a,b]of Object.entries({upperarm:'lowerarm',lowerarm:'hand',upperleg:'lowerleg',lowerleg:'foot',foot:'toes'}))nextBone[`${a}.${side}`]=`${b}.${side}`;
}else for(const side of ['l','r'])for(const[a,b]of Object.entries({clavicle:'upperarm',upperarm:'lowerarm',lowerarm:'hand',thigh:'calf',calf:'foot',foot:'ball'}))nextBone[`${a}_${side}`]=`${b}_${side}`;
function sample(s,t){
 const times=s.getInput().getArray(),values=s.getOutput().getArray(),size=s.getOutput().getElementSize();
 let i=0;while(i<times.length-2&&times[i+1]<=t)i++;
 const j=Math.min(i+1,times.length-1),a=(t-times[i])/(times[j]-times[i]||1),x=Array.from(values.slice(i*size,i*size+size)),y=Array.from(values.slice(j*size,j*size+size));
 if(s.getInterpolation()==='STEP')return x;
 return size===4?q(x).slerp(q(y),a).toArray():x.map((n,k)=>n+(y[k]-n)*a);
}
for(const gender of ['male','female']){
 const doc=await io().read(outPath(`animations/${gender}.glb`)),root=doc.getRoot();
 for(const a of root.listAnimations())a.dispose();
 const nodes=root.listNodes(),byName=new Map(nodes.map(n=>[n.getName(),n]));
 const targetRest=new Map(nodes.map(n=>[n,{q:q(n.getWorldRotation()),r:q(n.getRotation()),p:v(n.getWorldTranslation())}]));
 const mapped=new Map();
 for(const [a,b] of Object.entries(names)){
  const sn=srcMap.get(a),tn=byName.get(b);if(!sn||!tn)continue;
  let calibrated=targetRest.get(tn).q.clone();const next=nextBone[a],sc=srcMap.get(next),tc=byName.get(names[next]);
  if(sc&&tc){
   const sd=srcWorld.get(sc).p.clone().sub(srcWorld.get(sn).p).normalize();
   const td=targetRest.get(tc).p.clone().sub(targetRest.get(tn).p).normalize();
   calibrated.premultiply(new Quaternion().setFromUnitVectors(td,sd));
  }
  const correction=srcWorld.get(sn).q.clone().invert().multiply(calibrated);
  mapped.set(tn,{sn,correction});
 }
 const hip=byName.get('Bip01'),sp=srcMap.get(pack.skeleton === 'kaykit-medium' ? 'hips' : 'pelvis');
 const hipRest=v(hip.getTranslation()),sourceHip=srcWorld.get(sp).p;
 const heightRatio=pack.motionScale??targetRest.get(byName.get('Bip01_Pelvis')).p.y/sourceHip.y;
 for(const [clip,name]of Object.entries(clips)){
  const animation=source.getRoot().listAnimations().find(a=>a.getName()===clip);
  const duration=Math.max(...animation.listSamplers().map(s=>s.getInput().getMax([])[0]));
  const count=Math.ceil(duration*30)+1,times=Float32Array.from({length:count},(_,i)=>Math.min(duration,i/30));
  const outputs=new Map([...mapped.keys()].map(n=>[n,[]]));const positions=[];
  for(const time of times){
   for(const [n,r]of srcRest){n.setRotation(r.r);n.setTranslation(r.t);}
   for(const c of animation.listChannels()){
    const n=c.getTargetNode(),value=sample(c.getSampler(),time),path=c.getTargetPath();
    if(path==='rotation')n.setRotation(value);else if(path==='translation')n.setTranslation(value);
   }
   const globals=new Map();
   function global(n){
    if(globals.has(n))return globals.get(n);
    const parent=n.getParentNode(),parentQ=parent?global(parent):new Quaternion();
    const m=mapped.get(n);
    const g=m?q(m.sn.getWorldRotation()).multiply(m.correction):parentQ.clone().multiply(targetRest.get(n).r);
    globals.set(n,g);return g;
   }
   for(const [n,arr]of outputs){const parent=n.getParentNode(),pq=parent?global(parent):new Quaternion();let local=pq.clone().invert().multiply(global(n)).normalize();if(arr.length&&q(arr.slice(-4)).dot(local)<0)local=new Quaternion(-local.x,-local.y,-local.z,-local.w);arr.push(...local.toArray());}
   const delta=v(sp.getWorldTranslation()).sub(sourceHip).multiplyScalar(100*heightRatio);
   // Locomotion is in place. Death retains its authored collapse within the actor root.
   if(name!=='fall'){delta.x=0;delta.z=0;}
   positions.push(...hipRest.clone().add(delta).toArray());
  }
  const buffer=root.listBuffers()[0]??doc.createBuffer();
  const input=doc.createAccessor().setType('SCALAR').setArray(times).setBuffer(buffer);
  const out=doc.createAnimation(name);
  function track(n,path,data,type){const output=doc.createAccessor().setType(type).setArray(new Float32Array(data)).setBuffer(buffer);const sampler=doc.createAnimationSampler().setInput(input).setOutput(output).setInterpolation('LINEAR');out.addSampler(sampler);out.addChannel(doc.createAnimationChannel().setTargetNode(n).setTargetPath(path).setSampler(sampler));}
  for(const[n,arr]of outputs)track(n,'rotation',arr,'VEC4');track(hip,'translation',positions,'VEC3');
 }
 await doc.transform(prune(),dedup());
 if (pack.id) await doc.transform(resample({tolerance:1e-4}),prune(),dedup());
 const suffix=pack.id??'actions';
 const file=`animations/${gender}-${suffix}.glb`;writeFileSync(outPath(file),await io().writeBinary(doc));
 await record({id:`animation/${gender}-${suffix}`,category:'animation',name:`${gender} ${pack.label??'retargeted action animations'}`,file,gender,license:'MIT',author:pack.author??'Quaternius; Microsoft',source:pack.source??'https://quaternius.com/packs/universalanimationlibrary.html',notes:pack.notes??'CC0 UAL1 Standard clips retargeted to MIT Rocketbox skeleton. 30fps, in-place locomotion, authored death/aim/fire/reload/drive. See licenses/Quaternius-UAL-LICENSE.txt and Microsoft-Rocketbox-LICENSE.md.'});
 console.log(file);
}

}
if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
 if (!process.argv[2]) throw Error('Pass the licensed source GLB path.');
 await retargetPack(process.argv[2]);
}
