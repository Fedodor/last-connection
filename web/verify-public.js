// Fail closed before publishing the Pages artifact.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';

const files = [
  'index.html',
  'sw.js',
  'manifest.webmanifest',
  'icon-180.png',
  'icon-192.png',
  'icon-512.png',
];
assert.deepEqual(readdirSync('dist').sort(), files.sort());
const read = (file) => readFileSync('dist/' + file);
const html = read('index.html').toString();
assert.ok(!html.includes('id="private-feed"') && !html.includes('"packed":'));
assert.match(html, /rel="manifest" href="\.\/manifest.webmanifest"/);
const manifest = JSON.parse(read('manifest.webmanifest'));
assert.equal(manifest.start_url, './');
assert.equal(manifest.scope, './');
assert.equal(manifest.display, 'standalone');
const worker = read('sw.js').toString();
assert.ok(worker.includes(createHash('sha256').update(html).digest('hex')));
for (const size of [180, 192, 512]) {
  const file = 'icon-' + size + '.png';
  const icon = read(file);
  assert.equal(icon.readUInt32BE(16), size);
  assert.equal(icon.readUInt32BE(20), size);
  assert.ok(worker.includes(file));
}
