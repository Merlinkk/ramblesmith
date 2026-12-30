// The packed site: every page finds its files, and the server sends them compressed.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('..', import.meta.url)), out = mkdtempSync(join(tmpdir(), 'dist-')); after(() => rmSync(out, { recursive: true, force: true }));
test('the packed site is whole, and arrives small', { skip: !existsSync(join(here, 'node_modules', 'rolldown')) && 'the packer is not installed here' }, async () => {
  execFileSync(process.execPath, ['build.js', out], { cwd: here }); process.env.WEB_DIR = out; const { shop } = await import('../server/server.js?packed'), server = shop({ log: { info() {}, error() {} } }).listen(0, '127.0.0.1'); after(() => server.close()); await once(server, 'listening'); const at = `http://127.0.0.1:${server.address().port}`;
  for (const [page, path] of [['index.html', '/'], ['story.html', '/s/aaaaaaaaaaaaaaaa'], ['moves.html', '/moves.html']]) {
    const html = readFileSync(join(out, page), 'utf8'), links = [...html.matchAll(/(?:src|href)="([^"#]+\.(?:js|css|svg|woff2))"/g)].map(m => new URL(m[1], at + path).href); assert.ok(links.length >= 4, page);
    for (const link of links) { const r = await fetch(link, { headers: { 'accept-encoding': 'br' } }); assert.equal(r.status, 200, `${page} needs ${link}`); if (/\.(js|css)$/.test(link)) { assert.equal(r.headers.get('content-encoding'), 'br'); assert.match(r.headers.get('cache-control'), /immutable/); } }
  }
  const plain = await fetch(`${at}/`, { headers: { 'accept-encoding': 'identity' } }); assert.equal(plain.headers.get('content-encoding'), null); assert.match(await plain.text(), /Ramblesmith/); assert.equal((await fetch(`${at}/index.html.br`)).status, 404);
});
