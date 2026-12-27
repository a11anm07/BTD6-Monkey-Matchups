import { mkdir, readdir, stat } from 'node:fs/promises';
import sharp from 'sharp';

// Keep original art for large portraits and high-density displays.
const scriptTime = (await stat(new URL(import.meta.url))).mtimeMs;
for (const group of ['heroes', 'towers']) {
  const source = 'public/images/' + group;
  const names = (await readdir(source)).filter(name => name.endsWith('.webp'));
  for (const size of [56, 160, 256]) {
    const directory = `public/thumbs/${size}/images/${group}`;
    await mkdir(directory, { recursive: true });
    await Promise.all(names.map(async name => {
      const input = source + '/' + name;
      const output = directory + '/' + name;
      const cached = await stat(output).catch(() => null);
      if (cached && cached.mtimeMs > (await stat(input)).mtimeMs &&
          cached.mtimeMs > scriptTime) return;
      await sharp(input)
        .resize(size, size, { fit: 'inside', withoutEnlargement: true })
        .webp({ quality: size === 56 ? 84 : 78, alphaQuality: 85 })
        .toFile(output);
    }));
  }
}
