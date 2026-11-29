// Poly Haven (CC0) photo-scanned models -> single optimised .glb each. API terms: identify with a unique User-Agent.
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import sharp from 'sharp';
import { dedup, prune, weld, simplify } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import { fetchBytes, fetchJson, io, outPath, record } from './lib.mjs';

const MODELS = {
  props: ['street_lamp_01', 'street_lamp_02', 'fire_hydrant', 'concrete_road_barrier', 'concrete_road_barrier_02', 'modular_street_seating',
    'painted_wooden_bench', 'utility_box_01', 'utility_box_02', 'water_manhole_cover', 'modular_electricity_poles', 'modular_chainlink_fence',
    'metal_trash_can', 'trashbag', 'barrel_03', 'old_tyre', 'WetFloorSign_01', 'cardboard_box_01', 'wooden_picnic_table', 'modular_wooden_pier', 'ocean_buoy'],
  buildings: ['modular_urban_apartments_facade', 'modular_factory_facade', 'modular_fire_escape', 'rollershutter_door'],
  weapons: ['service_pistol', 'bolt_action_rifle_7_62', 'baseball_bat', 'machete', 'hatchet'],
  vehicles: ['covered_car'],
  nature: ['island_tree_01', 'jacaranda_tree', 'fir_sapling_medium'],
};
const MAX_TRIS = { props: 12000, buildings: 60000, weapons: 15000, vehicles: 20000, nature: 30000 };

await MeshoptSimplifier.ready;
for (const [category, ids] of Object.entries(MODELS)) {
  for (const id of ids) {
    try {
      const [files, info] = await Promise.all([fetchJson(`https://api.polyhaven.com/files/${id}`), fetchJson(`https://api.polyhaven.com/info/${id}`)]);
      const gltf = (files.gltf?.['1k'] ?? Object.values(files.gltf)[0]).gltf;
      const work = join(tmpdir(), 'arcade-ph', id);
      rmSync(work, { recursive: true, force: true });
      const main = join(work, `${id}.gltf`);
      mkdirSync(work, { recursive: true });
      writeFileSync(main, await fetchBytes(gltf.url));
      for (const [rel, f] of Object.entries(gltf.include)) {
        const dest = join(work, rel);
        if (!dest.startsWith(work + '/')) throw new Error(`unsafe path ${rel}`);
        mkdirSync(dirname(dest), { recursive: true });
        writeFileSync(dest, await fetchBytes(f.url));
      }
      const doc = await io().read(main);
      let tris = 0;
      for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) tris += (p.getIndices()?.getCount() ?? 0) / 3;
      await doc.transform(dedup(), weld());
      if (tris > MAX_TRIS[category]) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: MAX_TRIS[category] / tris, error: 0.01 }));
      for (const t of doc.getRoot().listTextures()) {
        const size = category === 'buildings' ? 1024 : 512;
        const img = sharp(Buffer.from(t.getImage())).resize(size, size, { fit: 'inside', withoutEnlargement: true });
        const alpha = t.getMimeType() === 'image/png' && (await sharp(Buffer.from(t.getImage())).metadata()).hasAlpha;
        t.setImage(await (alpha ? img.png({ palette: true }) : img.jpeg({ quality: 82 })).toBuffer()).setMimeType(alpha ? 'image/png' : 'image/jpeg').setURI('');
      }
      await doc.transform(prune());
      const file = `${category}/${id.toLowerCase().replaceAll('_', '-')}.glb`;
      writeFileSync(outPath(file), await io().writeBinary(doc));
      await record({ id: `${category}/${id.toLowerCase().replaceAll('_', '-')}`, category: category.replace(/s$/, ''), name: info.name, file,
        license: 'CC0-1.0', author: Object.keys(info.authors).join(', ') + ' (Poly Haven)', source: `https://polyhaven.com/a/${id}` });
      console.log('ok', category, id, Math.round(tris), 'tris in source');
    } catch (err) {
      console.log('FAIL', id, String(err).slice(0, 200));
    }
  }
}
