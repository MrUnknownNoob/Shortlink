# Shortlink: URL shortener with Redis (Docker, 3 containers)

A different kind of Docker project from the first one: this app is **stateful**.
It has a database container, a persistent volume, and a request path that includes redirects.

```
Browser ──► nginx :9317 (frontend)
              ├─ /           static HTML/CSS/JS
              ├─ /api/*  ──► Node/Express ──► Redis (volume: redis-data)
              └─ /r/:code ─► Node/Express: count click, 302 redirect
```

| Service | Tech | Host port |
|---|---|---|
| frontend | nginx + HTML/CSS/JS | **9317** |
| backend | Node 20 + Express | **4719** (only with `make dev`) |
| redis | redis:7-alpine, AOF persistence | not exposed |

## Run

```bash
docker compose up -d --build
```
Open **http://localhost:9317**. Change ports: `cp .env.example .env` and edit.

Firewall (Ubuntu): `sudo ufw allow 22/tcp && sudo ufw allow 9317/tcp && sudo ufw --force enable`

## CI/CD: GitHub Actions to Docker Hub

Every push to `main` runs `.github/workflows/ci-cd.yml`:

```
push to main ─► test (npm test) ─► smoke-test (compose up + curl) ─► publish to Docker Hub
                                                                      ├─ <user>/shortlink-backend:latest, :sha-xxxxxxx
                                                                      └─ <user>/shortlink-frontend:latest, :sha-xxxxxxx
```

Pull requests run the tests and smoke test only; they never publish.

### One-time setup
1. Create a Docker Hub access token: Docker Hub > Account Settings > Personal access tokens (Read & Write).
2. In the GitHub repo: Settings > Secrets and variables > Actions > New repository secret:
   - `DOCKERHUB_USERNAME`: your Docker Hub username
   - `DOCKERHUB_TOKEN`: the token from step 1
3. `git push` to `main`. Watch the run in the **Actions** tab.

### Anyone, anywhere can now run it
```bash
# only needs Docker; no source code
curl -O https://raw.githubusercontent.com/<github-user>/<repo>/main/docker-compose.hub.yml
DOCKERHUB_USERNAME=<dockerhub-user> docker compose -f docker-compose.hub.yml up -d
# open http://localhost:9317
```
Images are built for `linux/amd64` and `linux/arm64` (Intel/AMD, Apple Silicon, Raspberry Pi).
Pin a version with `TAG=sha-abc1234` or release with a git tag like `v1.0.0` (publishes `:1.0.0`).

## Edit HTML/CSS live

`index.html`, `style.css` and `app.js` are mounted into nginx. Edit, save, refresh. No rebuild.
Colors and fonts are variables at the top of `style.css`.

## API

| Method | Path | Body | Result |
|---|---|---|---|
| POST | `/api/links` | `{ "url": "https://...", "code": "optional" }` | 201, 400 invalid, 409 taken |
| GET | `/api/links` | | 50 newest links with click counts |
| DELETE | `/api/links/:code` | | 204 or 404 |
| GET | `/r/:code` | | 302 redirect + click +1 |
| GET | `/api/health` | | pings Redis, 503 if it is down |

```bash
curl -X POST localhost:9317/api/links -H 'Content-Type: application/json' -d '{"url":"https://github.com","code":"gh"}'
curl -i localhost:9317/r/gh
```

## DevOps experiments

1. **Persistence:** create links, run `docker compose down`, then `up -d`. Links survive. Now run `make wipe` and they are gone.
2. **Dependency health:** `docker compose stop redis`. The backend health check fails and `docker compose ps` shows it unhealthy. Start Redis again and it recovers.
3. **Inspect data:** `make redis`, then `KEYS *`, `HGETALL link:gh`, `ZRANGE links 0 -1`.
4. **Startup order:** watch `depends_on` + `service_healthy` in `docker compose up` output (redis, then backend, then frontend).
5. **Backup:** `docker run --rm -v shortlink_redis-data:/d -v $PWD:/b alpine tar czf /b/redis-backup.tgz -C /d .`

## Next steps

- [ ] Rate limiting (per-IP, using Redis `INCR` + `EXPIRE`)
- [ ] Expiring links (`EXPIRE` on the Redis key)
- [ ] Redis password + `requirepass` in compose secrets
- [ ] Prometheus metrics endpoint + Grafana container
- [ ] Caddy in front for automatic HTTPS
