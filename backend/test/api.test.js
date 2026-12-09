const test = require('node:test');
const assert = require('node:assert');
const { createApp } = require('../src/app');
const { MemoryStore } = require('../src/store');

let server, base;
const post = (body) => fetch(`${base}/api/links`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
});

test.before(async () => {
  await new Promise((r) => { server = createApp(new MemoryStore()).listen(0, r); });
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => server.close());

test('health is ok', async () => {
  const res = await fetch(`${base}/api/health`);
  assert.strictEqual(res.status, 200);
});

test('creates a random short link and redirects to it', async () => {
  const res = await post({ url: 'https://example.com/docs' });
  assert.strictEqual(res.status, 201);
  const { code } = await res.json();
  assert.strictEqual(code.length, 6);

  const hop = await fetch(`${base}/r/${code}`, { redirect: 'manual' });
  assert.strictEqual(hop.status, 302);
  assert.strictEqual(hop.headers.get('location'), 'https://example.com/docs');
});

test('counts clicks', async () => {
  const { code } = await (await post({ url: 'https://example.org', code: 'clicks1' })).json();
  await fetch(`${base}/r/${code}`, { redirect: 'manual' });
  await fetch(`${base}/r/${code}`, { redirect: 'manual' });
  const list = await (await fetch(`${base}/api/links`)).json();
  assert.strictEqual(list.find((l) => l.code === 'clicks1').clicks, 2);
});

test('rejects invalid URLs', async () => {
  assert.strictEqual((await post({ url: 'not a url' })).status, 400);
  assert.strictEqual((await post({ url: 'javascript:alert(1)' })).status, 400);
});

test('rejects duplicate and reserved custom names', async () => {
  assert.strictEqual((await post({ url: 'https://a.com', code: 'mylink' })).status, 201);
  assert.strictEqual((await post({ url: 'https://b.com', code: 'mylink' })).status, 409);
  assert.strictEqual((await post({ url: 'https://b.com', code: 'api' })).status, 400);
});

test('deletes a link, then it 404s', async () => {
  await post({ url: 'https://gone.com', code: 'byebye' });
  assert.strictEqual((await fetch(`${base}/api/links/byebye`, { method: 'DELETE' })).status, 204);
  assert.strictEqual((await fetch(`${base}/r/byebye`, { redirect: 'manual' })).status, 404);
});
