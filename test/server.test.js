import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import defaultHandler, { createStaticServer } from '../scripts/server.mjs';
import { buildStaticSite } from '../scripts/build-static.mjs';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function rawGet(port, rawPath) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: rawPath, method: 'GET' }, (res) => {
      res.resume();
      res.on('end', () => resolve(res.statusCode));
    });
    req.on('error', reject);
    req.end();
  });
}

test('static server serves all PWA assets, supports HEAD, and enforces security boundaries', async () => {
  const server = createStaticServer(ROOT_DIR);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const htmlRes = await fetch(`${baseUrl}/`);
    assert.equal(htmlRes.status, 200);
    assert.match(htmlRes.headers.get('content-type') || '', /text\/html/);
    assert.equal(htmlRes.headers.get('x-content-type-options'), 'nosniff');
    const csp = htmlRes.headers.get('content-security-policy') || '';
    assert.match(csp, /default-src 'self'/);
    assert.match(csp, /script-src 'self'/);
    assert.match(csp, /media-src 'self' blob: data:/);
    assert.match(csp, /object-src 'none'/);
    assert.match(csp, /frame-ancestors 'self'/);
    assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval/);
    const permPolicy = htmlRes.headers.get('permissions-policy') || '';
    assert.match(permPolicy, /microphone=\(self\)/);
    assert.match(permPolicy, /camera=\(\)/);
    const html = await htmlRes.text();
    assert.match(html, /Still — Quiet Focus &amp; Infant Sleep Studio/);

    const manifestRes = await fetch(`${baseUrl}/manifest.webmanifest`);
    assert.equal(manifestRes.status, 200);
    assert.match(manifestRes.headers.get('content-type') || '', /manifest\+json/);
    const manifest = await manifestRes.json();
    assert.equal(manifest.short_name, 'Still');

    const headRes = await fetch(`${baseUrl}/styles.css`, { method: 'HEAD' });
    assert.equal(headRes.status, 200);
    assert.ok(Number(headRes.headers.get('content-length')) > 0);
    assert.equal(await headRes.text(), '');

    const postRes = await fetch(`${baseUrl}/`, { method: 'POST' });
    assert.equal(postRes.status, 405);

    const dotRes = await fetch(`${baseUrl}/.gitignore`);
    assert.equal(dotRes.status, 403);

    const rawTraversalStatus = await rawGet(port, '/%2e%2e/package.json');
    assert.equal(rawTraversalStatus, 403);

    const nonPublicRes = await fetch(`${baseUrl}/scripts/server.mjs`);
    assert.equal(nonPublicRes.status, 404);

    const pkgRes = await fetch(`${baseUrl}/package.json`);
    assert.equal(pkgRes.status, 404);

    const missingRes = await fetch(`${baseUrl}/src/does-not-exist.js`);
    assert.equal(missingRes.status, 404);

    // Verify every asset listed in sw.js APP_ASSETS exists and returns 200
    const swSource = await fs.readFile(path.join(ROOT_DIR, 'sw.js'), 'utf8');
    const match = swSource.match(/const APP_ASSETS = \[([\s\S]*?)\];/);
    assert.ok(match, 'APP_ASSETS array should exist in sw.js');
    const assetPaths = Array.from(match[1].matchAll(/'([^']+)'/g), (m) => m[1]);
    assert.ok(assetPaths.length >= 10);

    for (const rel of assetPaths) {
      const urlPath = rel === './' ? '/' : `/${rel.replace(/^\.\//, '')}`;
      const res = await fetch(`${baseUrl}${urlPath}`);
      assert.equal(res.status, 200, `SW asset ${rel} should return 200`);
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('static build produces pure CDN bundle without server.js and vercel.json disables serverless functions', async () => {
  assert.equal(typeof defaultHandler, 'function');

  const vercelConfig = JSON.parse(await fs.readFile(path.join(ROOT_DIR, 'vercel.json'), 'utf8'));
  assert.equal(vercelConfig.framework, null);
  assert.equal(vercelConfig.buildCommand, 'npm run build');
  assert.equal(vercelConfig.outputDirectory, 'dist');

  const tmpOut = await fs.mkdtemp(path.join(os.tmpdir(), 'still-dist-'));
  try {
    await buildStaticSite(ROOT_DIR, tmpOut);
    const swSource = await fs.readFile(path.join(ROOT_DIR, 'sw.js'), 'utf8');
    const match = swSource.match(/const APP_ASSETS = \[([\s\S]*?)\];/);
    const assetPaths = Array.from(match[1].matchAll(/'([^']+)'/g), (m) => m[1]);

    for (const rel of assetPaths) {
      const relFile = rel === './' ? 'index.html' : rel.replace(/^\.\//, '');
      const st = await fs.stat(path.join(tmpOut, relFile));
      assert.equal(st.isFile(), true, `dist bundle missing ${relFile}`);
    }

    await assert.rejects(() => fs.stat(path.join(tmpOut, 'server.js')));
    await assert.rejects(() => fs.stat(path.join(tmpOut, 'package.json')));
  } finally {
    await fs.rm(tmpOut, { recursive: true, force: true });
  }
});
