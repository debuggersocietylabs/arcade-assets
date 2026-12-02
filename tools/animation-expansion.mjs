// New, optional packs only. Does not change the animation files already loaded by games.
import {readFileSync} from 'node:fs';
import {retargetPack} from './quaternius-rocketbox.mjs';
const manifest=JSON.parse(readFileSync(new URL('./animation-expansion-manifest.json',import.meta.url)));
for(const pack of manifest){
 const path=pack.library==='ual1'?process.argv[2]:process.argv[3];
 if(!path)throw Error('Usage: node animation-expansion.mjs UAL1_Standard.glb UAL2_Standard.glb');
 await retargetPack(path,pack);
}
