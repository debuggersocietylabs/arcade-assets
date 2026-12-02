// Convert one downloaded, licensed Poly Haven source (data only) into game-ready files.
import {readFileSync,writeFileSync,statSync,unlinkSync} from 'node:fs';
import {join} from 'node:path';
import sharp from 'sharp';
import {dedup,prune,weld,simplify} from '@gltf-transform/functions';
import {MeshoptSimplifier} from 'meshoptimizer';
import {io,outPath,record} from './lib.mjs';
const [dir,id,group,kind]=process.argv.slice(2);
const info=JSON.parse(readFileSync(join(dir,'info.json')));
const slug=id.toLowerCase().replaceAll('_','-');
const meta={license:'CC0-1.0',author:Object.keys(info.authors??{}).join(', ')+' (Poly Haven)',source:`https://polyhaven.com/a/${id}`,tags:[group],licenseSource:'https://polyhaven.com/license'};
if(kind==='model'){
 await MeshoptSimplifier.ready;
 const nature=group==='nature-and-terrain',category=nature?'nature':'prop',folder=nature?'nature':'props';
 const doc=await io().read(join(dir,'model.gltf'));
 for(const t of doc.getRoot().listTextures()){
  const png=t.getMimeType()==='image/png'&&(await sharp(Buffer.from(t.getImage())).metadata()).hasAlpha;
  const image=sharp(Buffer.from(t.getImage())).resize(512,512,{fit:'inside',withoutEnlargement:true});
  t.setImage(await(png?image.png({palette:true}):image.jpeg({quality:85})).toBuffer()).setMimeType(png?'image/png':'image/jpeg').setURI('');
 }
 await doc.transform(dedup(),weld());
 const tris=()=>doc.getRoot().listMeshes().reduce((sum,m)=>sum+m.listPrimitives().reduce((s,p)=>s+(p.getIndices()?.getCount()??p.getAttribute('POSITION').getCount())/3,0),0);
 const before=tris(),limit=nature?24000:14000;
 if(before>limit)await doc.transform(simplify({simplifier:MeshoptSimplifier,ratio:limit/before,error:0.015}));
 await doc.transform(prune());
 const file=`${folder}/${slug}.glb`,bytes=await io().writeBinary(doc);
 if(bytes.length>8*1048576)throw Error('optimised file exceeds 8 MB');
 writeFileSync(outPath(file),bytes);
 const modular=id.startsWith('modular_');
 await record({id:`${folder}/${slug}`,category,name:info.name,file,...meta,notes:modular?'Modular kit: select named parts, do not use the full laid-out kit as one prop. Bounds and node names are catalogued.':'Metre-scale source geometry. Check orientation and origin before adding colliders.'});
 // Low-detail companions for costly scenery and foliage. No runtime decoders.
 if(tris()>4000){
  const current=tris();await doc.transform(simplify({simplifier:MeshoptSimplifier,ratio:Math.min(1,2500/current),error:0.04}),prune());
  for(const m of doc.getRoot().listMaterials())m.setNormalTexture(null).setOcclusionTexture(null);
  await doc.transform(prune());
  for(const t of doc.getRoot().listTextures()){
   const png=t.getMimeType()==='image/png';const img=sharp(Buffer.from(t.getImage())).resize(256,256,{fit:'inside',withoutEnlargement:true});
   t.setImage(await(png?img.png({palette:true}):img.jpeg({quality:78})).toBuffer());
  }
  const low=file.replace('.glb','.lod.glb');writeFileSync(outPath(low),await io().writeBinary(doc));
  await record({id:`${folder}/${slug}.lod`,category,name:info.name+' (low detail)',file:low,...meta,lod:true,notes:'Lower triangle count, 256px textures, no normal or occlusion maps. Same source origin and scale as full model.'});
 }
 console.log('MODEL',id,Math.round(before),'->',Math.round(tris()));
}else if(kind==='texture'){
 const files=[];
 for(const [name,path]of Object.entries(JSON.parse(readFileSync(join(dir,'maps.json'))))){
  const file=`textures/ph-${slug}/${name}.jpg`;
  writeFileSync(outPath(file),await sharp(readFileSync(join(dir,path))).resize(1024,1024,{fit:'inside',withoutEnlargement:true}).jpeg({quality:88}).toBuffer());files.push(file);
 }
 if(!files.some(f=>f.endsWith('/color.jpg'))||!files.some(f=>f.endsWith('/normal.jpg')))throw Error('missing essential PBR maps');
 await record({id:`texture/ph-${slug}`,category:'texture',name:info.name,file:undefined,files,...meta,notes:'OpenGL normal map. Maps: color (sRGB), normal, roughness and optional AO/metalness (linear). Tile size must be chosen by scene author.'});
 console.log('TEXTURE',id,files.length);
}else if(kind==='hdri'){
 const file=`hdri/${slug}.hdr`;const bytes=readFileSync(join(dir,'sky.hdr'));if(bytes.length>8*1048576)throw Error('HDRI exceeds size limit');writeFileSync(outPath(file),bytes);
 await record({id:`hdri/${slug}`,category:'hdri',name:info.name,file,...meta,notes:'1K lighting environment. Check sun direction, intensity and tonemapping in the scene. Previewed for people and visible branding.'});console.log('HDRI',id);
}
