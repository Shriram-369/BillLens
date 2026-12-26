import { createHash } from 'node:crypto';
import { mkdir, rename, rm, readFile } from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
const dest = new URL('../data/external/', import.meta.url);
await mkdir(dest, { recursive: true });
const file = new URL('updated_indian_medicine_data.csv', dest);
const stage = new URL('brands-' + process.pid + '.tmp', dest);
try {
  const response = await fetch(
    'https://raw.githubusercontent.com/junioralive/Indian-Medicine-Dataset/main/DATA/updated_indian_medicine_data.csv',
    { signal: AbortSignal.timeout(180000) },
  );
  if (!response.ok) throw Error('Brand download failed (HTTP ' + response.status + ')');
  await pipeline(response.body, createWriteStream(stage));
  if (
    createHash('sha256')
      .update(await readFile(stage))
      .digest('hex') !== '1032846aa3e96db07631d1229ec3ec364e03cd505c1dcbd094f1ecd3f3fe75f5'
  )
    throw Error(
      'The upstream snapshot changed. Review its schema, source rights and dates before importing.',
    );
  await rename(stage, file);
  console.log('Saved. Run npm run import:medicines -- data/external/updated_indian_medicine_data.csv');
} finally {
  await rm(stage, { force: true });
}
