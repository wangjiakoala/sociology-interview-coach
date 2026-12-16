import { randomBytes } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const root = process.env.FIELDWORK_PHOTO_DIR || join(process.cwd(), '.field-photos');

export async function savePhoto(data: Buffer) {
  await mkdir(root, { recursive: true, mode: 0o700 });
  const id = randomBytes(16).toString('hex');
  await writeFile(join(root, id), data, { flag: 'wx', mode: 0o600 });
  return id;
}

export async function readPhoto(id: string) {
  if (!/^[a-f0-9]{32}$/.test(id)) throw new Error('无效的照片编号');
  return readFile(join(root, id));
}
