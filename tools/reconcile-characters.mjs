// Reconcile metadata after the bounded parallel character imports, before the final catalog merge.
import {readFileSync,existsSync} from 'node:fs';
import {ROOT,record} from './lib.mjs';
const selected=JSON.parse(readFileSync(new URL('./character-expansion-manifest.json',import.meta.url)));
for(const {name,group}of selected)for(const suffix of ['', '.lod']){
 const slug=name.toLowerCase().replaceAll('_','-'),file=`characters/${slug}${suffix}.glb`;
 if(!existsSync(`${ROOT}/${file}`))throw Error(`missing ${file}`);
 await record({id:`character/${slug}${suffix}`,category:'character',name:name.replaceAll('_',' '),file,gender:name.startsWith('Female')||name.includes('_Female')?'female':'male',lod:!!suffix,license:'MIT',author:'Microsoft (Rocketbox Avatar Library)',source:'https://github.com/microsoft/Microsoft-Rocketbox',notes:`Adult avatar from the ${group} directory. Compatible with the existing Rocketbox animations. No child/party/sports/military expansion assets imported.`});
}
