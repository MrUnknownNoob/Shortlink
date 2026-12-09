const { createClient } = require('redis');
const { createApp } = require('./app');
const { RedisStore } = require('./store');

async function main() {
  const client = createClient({ url: process.env.REDIS_URL || 'redis://localhost:6379' });
  client.on('error', (e) => console.error('redis error:', e.message));
  await client.connect();
  console.log('Connected to Redis');

  const port = process.env.PORT || 3000;
  const server = createApp(new RedisStore(client)).listen(port, () => console.log(`API listening on ${port}`));

  // Graceful shutdown on `docker stop`
  ['SIGTERM', 'SIGINT'].forEach((sig) =>
    process.on(sig, async () => {
      console.log(`${sig} received, shutting down`);
      server.close(async () => { await client.quit(); process.exit(0); });
    })
  );
}

main().catch((e) => { console.error(e); process.exit(1); });
