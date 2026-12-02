// Build private review sheets of our converted material atlases; nothing here is a source-site preview.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import sharp from 'sharp';
import {io,ROOT} from './lib.mjs';
const manifest=JSON.parse(readFileSync(new URL('./expansion-manifest.json',import.meta.url)));
const ids=[...manifest.models['urban-infrastructure'],...manifest.models['industry-and-harbor'],...manifest.models['mission-and-work-props'],...manifest.models['interiors-and-shops']];
const tiles=[];const dest=process.argv[2]??join(ROOT,'tools','.cache','review');mkdirSync(dest,{recursive:true});
for(const id of ids){
 const file=join(ROOT,'props',id.toLowerCase().replaceAll('_','-')+'.glb');let doc;
 try{doc=await io().read(file);}catch{continue;}
 const textures=new Set(doc.getRoot().listMaterials().map(m=>m.getBaseColorTexture()).filter(Boolean));
 for(const [index,t]of [...textures].entries()){
  const name=id+'-'+index;const image=await sharp(Buffer.from(t.getImage())).flatten({background:'#ddd'}).resize(512,512,{fit:'inside'}).png().toBuffer();writeFileSync(join(dest,name+'.png'),image);
  const caption=Buffer.from(`<svg width="200" height="30"><rect width="200" height="30" fill="#fff"/><text x="4" y="14" font-size="10">${id}</text></svg>`);
  const thumb=await sharp(image).resize(200,170,{fit:'contain',background:'#ddd'}).png().toBuffer();
  tiles.push(await sharp({create:{width:200,height:200,channels:3,background:'#fff'}}).composite([{input:thumb,top:0,left:0},{input:caption,top:170,left:0}]).png().toBuffer());
 }
}
for(let i=0;i<tiles.length;i+=40){const subset=tiles.slice(i,i+40);await sharp({create:{width:1600,height:Math.ceil(subset.length/8)*200,channels:3,background:'#fff'}}).composite(subset.map((input,j)=>({input,left:(j%8)*200,top:Math.floor(j/8)*200}))).png().toFile(`${dest}/sheet-${i/40}.png`);}
console.log(tiles.length,'review atlases');
