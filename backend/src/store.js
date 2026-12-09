// Two interchangeable stores: Redis (real) and Memory (used by tests).

class MemoryStore {
  constructor() { this.name = 'memory'; this.links = new Map(); }
  async ping() {}
  async create(code, url) {
    if (this.links.has(code)) return false;
    this.links.set(code, { code, url, clicks: 0, createdAt: Date.now() });
    return true;
  }
  async hit(code) {
    const l = this.links.get(code);
    if (!l) return null;
    l.clicks++;
    return l.url;
  }
  async list() {
    return [...this.links.values()]
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 50)
      .map((l) => ({ ...l }));
  }
  async remove(code) { return this.links.delete(code); }
}

class RedisStore {
  constructor(client) { this.name = 'redis'; this.c = client; }
  async ping() { await this.c.ping(); }

  async create(code, url) {
    const key = `link:${code}`;
    // HSETNX is atomic: only one caller can claim a code
    const claimed = await this.c.hSetNX(key, 'url', url);
    if (!claimed) return false;
    const now = Date.now();
    await this.c.hSet(key, { clicks: '0', createdAt: String(now) });
    await this.c.zAdd('links', { score: now, value: code });
    return true;
  }

  async hit(code) {
    const key = `link:${code}`;
    const url = await this.c.hGet(key, 'url');
    if (!url) return null;
    await this.c.hIncrBy(key, 'clicks', 1);
    return url;
  }

  async list() {
    const codes = await this.c.zRange('links', 0, 49, { REV: true });
    const rows = await Promise.all(codes.map((code) => this.c.hGetAll(`link:${code}`)));
    return rows
      .map((r, i) => ({ code: codes[i], url: r.url, clicks: Number(r.clicks || 0), createdAt: Number(r.createdAt || 0) }))
      .filter((l) => l.url);
  }

  async remove(code) {
    const removed = await this.c.del(`link:${code}`);
    await this.c.zRem('links', code);
    return removed > 0;
  }
}

module.exports = { MemoryStore, RedisStore };
