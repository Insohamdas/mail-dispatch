#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
compose=(docker compose --env-file .env.production -f docker-compose.prod.yml -f docker-compose.ngrok.yml)
"${compose[@]}" config --quiet
"${compose[@]}" build
"${compose[@]}" up -d --wait postgres redis elasticsearch
"${compose[@]}" run --rm --no-deps backend-api npx prisma migrate deploy
"${compose[@]}" run --rm --no-deps backend-api node dist/prisma/seed.js
"${compose[@]}" up -d --wait
"${compose[@]}" ps
