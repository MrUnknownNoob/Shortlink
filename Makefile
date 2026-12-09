up:      ## build and start
	docker compose up -d --build
down:    ## stop (data is kept)
	docker compose down
wipe:    ## stop AND delete the Redis volume
	docker compose down -v
logs:
	docker compose logs -f
ps:
	docker compose ps
test:
	cd backend && npm install && npm test
dev:
	docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build
redis:   ## open a Redis shell inside the container
	docker exec -it shortlink-redis redis-cli
hub-up:  ## run the published images from Docker Hub (needs DOCKERHUB_USERNAME in .env)
	docker compose -f docker-compose.hub.yml up -d
hub-down:
	docker compose -f docker-compose.hub.yml down
