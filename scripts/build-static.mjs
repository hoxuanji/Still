import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = path.join(ROOT_DIR, 'dist');

const PUBLIC_FILES = ['index.html', 'styles.css', 'manifest.webmanifest', 'sw.js', '_headers'];
const PUBLIC_DIRS = ['src', 'assets'];

export async function buildStaticSite(rootDir = ROOT_DIR, outDir = OUT_DIR) {
  await fs.rm(outDir, { recursive: true, force: true });
  await fs.mkdir(outDir, { recursive: true });

  for (const file of PUBLIC_FILES) {
    await fs.copyFile(path.join(rootDir, file), path.join(outDir, file));
  }

  for (const dir of PUBLIC_DIRS) {
    await fs.cp(path.join(rootDir, dir), path.join(outDir, dir), { recursive: true });
  }

  await fs.writeFile(path.join(outDir, '.nojekyll'), '');
  return outDir;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const dir = await buildStaticSite();
  console.log(`Built pure static PWA bundle in ${dir}`);
}
