// node --test tradutor/porteiro.test.js
const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const { spawn } = require('child_process');
const path = require('path');

const SITE = 'https://cryoflix.vercel.app';
const HASH = 'a'.repeat(40);
const MEDIA = encodeURIComponent(`http://127.0.0.1:11470/${HASH}/0`);
const PORT = 11499;

const ask = (url, { origin = SITE, method = 'GET' } = {}) =>
  new Promise((resolve, reject) => {
    http.request({ port: PORT, host: '127.0.0.1', path: url, method, headers: origin ? { origin } : {} }, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
    }).on('error', reject).end();
  });

test('porteiro', async (t) => {
  const seen = [];
  const upstream = http.createServer((req, res) => {
    seen.push({ url: req.url, origin: req.headers.origin });
    res.writeHead(200, { 'access-control-allow-origin': '*', 'content-type': 'text/plain' });
    res.end('ok');
  });
  await new Promise((resolve) => upstream.listen(0, '127.0.0.1', resolve));
  const child = spawn(process.execPath, [path.join(__dirname, 'porteiro.js')], {
    env: { ...process.env, PORT, UPSTREAM: `http://127.0.0.1:${upstream.address().port}`, ALLOWED_ORIGINS: SITE },
    stdio: 'inherit',
  });
  t.after(() => { child.kill(); upstream.close(); });
  for (let tries = 0; tries < 50; tries += 1) {
    if (await ask('/status').then(() => true, () => false)) break;
    await new Promise((resolve) => { setTimeout(resolve, 100); });
  }
  seen.length = 0;

  await t.test('recusa outro site e pedido sem origem, sem tocar no servidor', async () => {
    for (const origin of ['https://malicioso.test', 'null', null]) {
      const response = await ask(`/${HASH}/0`, { origin });
      assert.equal(response.status, 403);
      assert.equal(response.headers['access-control-allow-origin'], undefined);
    }
    assert.deepEqual(seen, []);
  });

  await t.test('atende o CryoFlix só com a própria origem liberada', async () => {
    const response = await ask(`/${HASH}/0`);
    assert.equal(response.status, 200);
    assert.equal(response.headers['access-control-allow-origin'], SITE);
    assert.equal(seen.pop().origin, undefined);
    assert.equal((await ask(`/${HASH}/create`, { method: 'POST' })).status, 200);
    assert.equal((await ask(`/hlsv2/probe?mediaURL=${MEDIA}`)).status, 200);
    assert.equal((await ask(`/hlsv2/abc/master.m3u8?mediaURL=${MEDIA}`)).status, 200);
    assert.equal((await ask('/proxy/d=http%3A%2F%2Fa.test/filme.mkv')).status, 200);
  });

  await t.test('bloqueia rotas e mídias que o site não usa', async () => {
    seen.length = 0;
    const blocked = ['/settings', '/removeAll', '/local-addon/manifest.json', '/hlsv2/probe?mediaURL=file%3A%2F%2F%2Fetc%2Fpasswd',
      `/hlsv2/probe?mediaURL=${MEDIA}&mediaURL=file%3A%2F%2F%2Fetc%2Fpasswd`];
    for (const url of blocked) assert.equal((await ask(url)).status, 404, url);
    assert.equal((await ask('/settings', { method: 'POST' })).status, 404);
    assert.deepEqual(seen, []);
  });

  await t.test('responde à consulta prévia do navegador', async () => {
    const response = await ask(`/${HASH}/create`, { method: 'OPTIONS' });
    assert.equal(response.status, 204);
    assert.equal(response.headers['access-control-allow-private-network'], 'true');
  });
});
