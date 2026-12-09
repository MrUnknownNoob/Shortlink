const express = require('express');
const crypto = require('crypto');

const CODE_RE = /^[a-zA-Z0-9_-]{3,20}$/;
const RESERVED = new Set(['api', 'r']);

const isValidUrl = (v) => {
  try { const u = new URL(v); return u.protocol === 'http:' || u.protocol === 'https:'; }
  catch { return false; }
};
const randomCode = () => crypto.randomBytes(6).toString('base64url').slice(0, 6);
const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);

function createApp(store) {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    console.log(`${new Date().toISOString()} ${req.method} ${req.url}`);
    next();
  });

  // Health depends on the data store, so Docker marks the API unhealthy if Redis is down
  app.get('/api/health', async (_req, res) => {
    try { await store.ping(); res.json({ status: 'ok', store: store.name }); }
    catch { res.status(503).json({ status: 'error', store: store.name }); }
  });

  app.get('/api/links', wrap(async (_req, res) => res.json(await store.list())));

  app.post('/api/links', wrap(async (req, res) => {
    const url = String(req.body?.url || '').trim();
    if (!isValidUrl(url)) {
      return res.status(400).json({ error: 'Enter a full link that starts with http:// or https://' });
    }

    let code = String(req.body?.code || '').trim();
    if (code) {
      if (!CODE_RE.test(code)) {
        return res.status(400).json({ error: 'Custom name must be 3–20 letters, numbers, - or _' });
      }
      if (RESERVED.has(code.toLowerCase())) {
        return res.status(400).json({ error: 'That name is reserved. Pick another.' });
      }
      if (!(await store.create(code, url))) {
        return res.status(409).json({ error: 'That name is taken. Pick another.' });
      }
    } else {
      for (let i = 0; i < 5 && !code; i++) {
        const candidate = randomCode();
        if (await store.create(candidate, url)) code = candidate;
      }
      if (!code) return res.status(500).json({ error: 'Could not generate a code. Try again.' });
    }
    res.status(201).json({ code, url, path: `/r/${code}` });
  }));

  app.delete('/api/links/:code', wrap(async (req, res) => {
    if (!(await store.remove(req.params.code))) return res.status(404).json({ error: 'Link not found' });
    res.status(204).end();
  }));

  // The actual redirect. nginx forwards /r/* here.
  app.get('/r/:code', wrap(async (req, res) => {
    const url = await store.hit(req.params.code);
    if (!url) return res.status(404).type('text').send('Link not found');
    res.redirect(302, url);
  }));

  app.use('/api', (_req, res) => res.status(404).json({ error: 'not found' }));
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  });
  return app;
}

module.exports = { createApp };
