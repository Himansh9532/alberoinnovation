#!/usr/bin/env bash
# Build and release on the VPS. Use it for the first deploy and for every update:
#   git pull && bash deploy/deploy.sh
set -euo pipefail
cd "$(dirname "$0")/.."

fail() { echo "ERROR: $*" >&2; exit 1; }

node -e 'const [a, b] = process.versions.node.split(".").map(Number); process.exit(a > 22 || (a === 22 && b >= 13) ? 0 : 1)' \
  || fail "Node 22.13 or newer is required (found $(node -v)). Run: nvm use 22"
command -v pm2 >/dev/null || fail "PM2 is not installed. Run: npm install -g pm2"
[ -f backend/.env ] || fail "backend/.env is missing. Copy deploy/backend.env.example."
[ -f frontend/.env.production.local ] || fail "frontend/.env.production.local is missing. Copy deploy/frontend.env.example."
grep -qE '^VITE_FIREBASE_API_KEY=.+' frontend/.env.production.local \
  || fail "VITE_FIREBASE_API_KEY is empty, so sign-in would not work."

echo "==> Building the frontend"
npm ci --prefix frontend --include=dev
npm run build
if grep -rqE '(localhost|127\.0\.0\.1):3001' frontend/dist/assets; then
  fail "The build calls a localhost API. Clear VITE_API_BASE_URL in frontend/.env* and retry."
fi

echo "==> Installing backend dependencies"
npm ci --prefix backend --omit=dev

echo "==> Publishing to live/"
# Files are copied over the old ones so tabs that are already open can still load their older assets.
mkdir -p live/assets
cp -r frontend/dist/assets/. live/assets/
cp -r frontend/dist/. live/
find live/assets -type f -mtime +30 -delete

echo "==> Restarting the API"
pm2 startOrRestart ecosystem.config.cjs --update-env
port=$(sed -n 's/^PORT=\([0-9]*\).*/\1/p' backend/.env)
for _ in $(seq 1 20); do
  if curl -fs "http://127.0.0.1:${port:-3001}/health" >/dev/null; then
    pm2 save
    echo "==> Deployed. API is healthy on port ${port:-3001}."
    exit 0
  fi
  sleep 1
done
pm2 logs alberoinnovation-api --lines 30 --nostream || true
fail "The API did not become healthy. See the log above."
