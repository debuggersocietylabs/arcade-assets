// Shrink animation libraries: drop redundant keyframes and store rotations as normalised 16-bit (allowed by glTF).
import { writeFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { resample, dedup, prune } from '@gltf-transform/functions';
import { ROOT, io, record, readCatalog } from './lib.mjs';

export async function compressAnimations(file) {
  const doc = await io().read(join(ROOT, file));
  await doc.transform(resample({ tolerance: 1e-4 }));
  for (const animation of doc.getRoot().listAnimations()) {
    for (const channel of animation.listChannels()) {
      if (channel.getTargetPath() !== 'rotation') continue;
      const out = channel.getSampler().getOutput();
      const values = out.getArray();
      if (values instanceof Int16Array) continue;
      out.setArray(Int16Array.from(values, (v) => Math.round(Math.max(-1, Math.min(1, v)) * 32767))).setNormalized(true);
    }
  }
  await doc.transform(dedup(), prune());
  writeFileSync(join(ROOT, file), await io().writeBinary(doc));
  return statSync(join(ROOT, file)).size;
}

for (const entry of readCatalog().assets.filter((a) => a.category === 'animation')) {
  const size = await compressAnimations(entry.file);
  await record(entry);
  console.log(entry.file, (size / 1048576).toFixed(1), 'MB');
}
