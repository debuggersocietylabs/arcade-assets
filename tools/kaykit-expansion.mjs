// Keep only useful humanoid motions. No mannequins, child characters or fantasy/skeleton special rigs.
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {prune,dedup,resample} from '@gltf-transform/functions';
import {io,outPath,record} from './lib.mjs';
import {retargetPack} from './quaternius-rocketbox.mjs';
const dir=process.argv[2];if(!dir)throw Error('Pass the extracted Rig_Medium GLB directory');
const source='https://kaylousberg.itch.io/kaykit-character-animations';
for(const file of readdirSync(dir).filter(f=>f.endsWith('.glb')&&!f.includes('Special'))){
 const doc=await io().read(join(dir,file));
 for(const node of doc.getRoot().listNodes()){node.setMesh(null);node.setSkin(null);}
 for(const a of doc.getRoot().listAnimations())if(a.getName()==='T-Pose'||/Magic|Bow|Spawn_/.test(a.getName()))a.dispose();
 await doc.transform(prune(),resample({tolerance:1e-4}),dedup());
 const slug=file.replace('Rig_Medium_','').replace('.glb','').toLowerCase();const target=`animations/kaykit-medium-${slug}.glb`;
 writeFileSync(outPath(target),await io().writeBinary(doc));
 await record({id:`animation/kaykit-medium-${slug}`,category:'animation',name:`KayKit medium ${slug} motions`,file:target,license:'CC0-1.0',author:'Kay Lousberg (KayKit)',source,rig:'kaykit-medium',retargetRequired:true,notes:'Animation-only source rig; no character geometry. Does not match Rocketbox bone names. Retarget before using with existing adults. Non-realistic special/skeleton, magic and spawn motions omitted.'});
 console.log(target,doc.getRoot().listAnimations().length,'clips');
}
await retargetPack(join(dir,'Rig_Medium_CombatRanged.glb'),{id:'kay-ranged',label:'two-handed and one-handed firearm actions',skeleton:'kaykit-medium',motionScale:1.2,source,author:'Kay Lousberg (KayKit); Microsoft',clips:{Ranged_1H_Aiming:'handgun_aim',Ranged_1H_Reload:'handgun_reload',Ranged_1H_Shoot:'handgun_fire',Ranged_1H_Shooting:'handgun_firing',Ranged_2H_Aiming:'rifle_aim',Ranged_2H_Reload:'rifle_reload',Ranged_2H_Shoot:'rifle_fire',Ranged_2H_Shooting:'rifle_firing'},notes:'CC0 KayKit firearm motions retargeted onto MIT adult Rocketbox bones. Horizontal drift removed; vertical motion scaled 1.2x. Needs per-weapon hand-grip alignment and pose blending. Source-rig proportions differ from realistic humans; validate the pose on each weapon.'});
