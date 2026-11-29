// Tileable PBR surfaces (ambientCG, CC0) and sky HDRIs (Poly Haven, CC0).
import { writeFileSync } from 'node:fs';

import sharp from 'sharp';
import { fetchBytes, fetchJson, outPath, record } from './lib.mjs';
import { unzip } from './unzip.mjs';

const SURFACES = {
  'road-asphalt': 'Asphalt012', 'road-asphalt-worn': 'Asphalt026C', concrete: 'Concrete034', 'sidewalk-paving': 'PavingStones070',
  'brick-red': 'Bricks059', 'brick-dark': 'Bricks075A', plaster: 'Plaster001', grass: 'Grass004', dirt: 'Ground054', sand: 'Ground080',
  'roof-tiles': 'RoofingTiles013A', 'metal-rust': 'Metal041A', 'metal-plate': 'MetalPlates006', 'wood-planks': 'WoodFloor043', marble: 'Marble012',
  facade: 'Facade001', 'facade-glass': 'Facade006', 'facade-office': 'Facade018A',
};
for (const [name, aid] of Object.entries(SURFACES)) {
  try {
    const entries = unzip(await fetchBytes(`https://ambientcg.com/get?file=${aid}_1K-JPG.zip`));
    const files = [];
    for (const [kind, suffix] of [['Color', 'color'], ['NormalGL', 'normal'], ['Roughness', 'roughness'], ['Emission', 'emission']]) {
      const data = entries.get(`${aid}_1K-JPG_${kind}.jpg`);
      if (!data) continue;
      const file = `textures/${name}/${suffix}.jpg`;
      writeFileSync(outPath(file), await sharp(data).resize(1024, 1024, { fit: 'inside' }).jpeg({ quality: 80 }).toBuffer());
      files.push(file);
    }
    await record({ id: `texture/${name}`, category: 'texture', name, files, license: 'CC0-1.0', author: 'ambientCG (Lennart Demes)', source: `https://ambientcg.com/view?id=${aid}` });
    console.log('ok', name, files.length);
  } catch (err) {
    console.log('FAIL', name, aid, String(err).slice(0, 150));
  }
}

const SKIES = { day: 'kloofendal_48d_partly_cloudy_puresky', sunset: 'qwantani_dusk_2_puresky', overcast: 'kloofendal_overcast_puresky', night: 'qwantani_night_puresky' };
for (const [name, id] of Object.entries(SKIES)) {
  try {
    const files = await fetchJson(`https://api.polyhaven.com/files/${id}`);
    const file = `hdri/${name}.hdr`;
    writeFileSync(outPath(file), await fetchBytes(files.hdri['1k'].hdr.url));
    await record({ id: `hdri/${name}`, category: 'hdri', name: `${name} sky`, file, license: 'CC0-1.0', author: 'Poly Haven', source: `https://polyhaven.com/a/${id}` });
    console.log('ok sky', name);
  } catch (err) {
    console.log('FAIL sky', name, id, String(err).slice(0, 150));
  }
}
