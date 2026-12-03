// Kenney Particle Pack 1.1, CC0. Parse only PNG data; retain the supplied licence and source hashes.
import{writeFileSync}from'node:fs';import{createHash}from'node:crypto';import sharp from'sharp';import{fetchBytes,outPath,record}from'./lib.mjs';
const base='https://raw.githubusercontent.com/Calinou/kenney-particle-pack/master/';
const licence=await fetchBytes(base+'LICENSE.txt');if(!licence.toString().includes('Creative Commons Zero'))throw Error('Unverified licence');writeFileSync(outPath('licenses/kenney-particle-pack.txt'),licence);
const receipt=[];for(const [name,source]of Object.entries({smoke:'smoke_05',dust:'smoke_04',spark:'spark_04',scorch:'scorch_02',flame:'fire_01',muzzle:'muzzle_03'})){
 const url=base+'addons/kenney_particle_pack/'+source+'.png',bytes=await fetchBytes(url),file='textures/combat-fx/'+name+'.png';
 await sharp(bytes).resize(256,256,{fit:'inside'}).png().toFile(outPath(file));receipt.push({file,url,sha256:createHash('sha256').update(bytes).digest('hex')});
 await record({id:'texture/combat-fx-'+name,category:'texture',name:'Kenney '+name+' particle mask',file,license:'CC0-1.0',author:'Kenney Vleugels (Kenney.nl)',source:'https://kenney.nl/assets/particle-pack',tags:['combat','impact','particle','CC0']});
}writeFileSync(outPath('tools/combat-effects-receipt.json'),JSON.stringify(receipt,null,2)+'\n');
