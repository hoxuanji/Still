import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('every DOM id referenced in src/app.js exists in index.html', async () => {
  const [html, appJs] = await Promise.all([
    fs.readFile(path.join(ROOT_DIR, 'index.html'), 'utf8'),
    fs.readFile(path.join(ROOT_DIR, 'src/app.js'), 'utf8'),
  ]);

  const htmlIds = new Set(Array.from(html.matchAll(/\bid="([^"]+)"/g), (m) => m[1]));
  const referencedIds = Array.from(appJs.matchAll(/getElementById\('([^']+)'\)/g), (m) => m[1]);
  assert.ok(referencedIds.length >= 20, 'Expected DOM id bindings in src/app.js');

  for (const id of referencedIds) {
    assert.ok(htmlIds.has(id), `index.html is missing id="${id}" referenced in src/app.js`);
  }

  const closeTargets = Array.from(html.matchAll(/data-close-dialog="([^"]+)"/g), (m) => m[1]);
  for (const targetId of closeTargets) {
    assert.ok(htmlIds.has(targetId), `data-close-dialog target "${targetId}" missing in index.html`);
  }
});

test('manifest.webmanifest and icon assets (SVG & PNG) are valid and present', async () => {
  const rawManifest = await fs.readFile(path.join(ROOT_DIR, 'manifest.webmanifest'), 'utf8');
  const manifest = JSON.parse(rawManifest);
  assert.equal(manifest.short_name, 'Still');
  assert.equal(manifest.display, 'standalone');
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 3);

  for (const icon of manifest.icons) {
    const iconPath = path.resolve(ROOT_DIR, icon.src.replace(/^\.\//, ''));
    if (icon.type === 'image/png') {
      const bytes = await fs.readFile(iconPath);
      assert.ok(bytes.length > 200, `PNG icon ${icon.src} should be non-empty`);
      assert.deepEqual(Array.from(bytes.subarray(0, 4)), [0x89, 0x50, 0x4e, 0x47], `${icon.src} must be valid PNG`);
    } else {
      const svg = await fs.readFile(iconPath, 'utf8');
      assert.match(svg, /<svg[\s>]/);
      assert.match(svg, /<\/svg>/);
    }
  }
});

test('index.html enforces strict CSP with zero inline scripts or event handlers', async () => {
  const html = await fs.readFile(path.join(ROOT_DIR, 'index.html'), 'utf8');
  assert.match(html, /http-equiv="Content-Security-Policy"/);
  assert.match(html, /default-src 'self'/);
  assert.match(html, /script-src 'self'/);
  assert.match(html, /media-src 'self' blob: data:/);
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>/i); // zero inline <script> blocks
  assert.doesNotMatch(html, /frame-ancestors/); // meta CSP must not contain frame-ancestors
  assert.doesNotMatch(html, /\son[a-z]+\s*=/i); // zero inline event handlers
});
