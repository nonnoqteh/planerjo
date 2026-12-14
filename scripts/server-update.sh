#!/usr/bin/env bash
set -euo pipefail

APP_DIR="${APP_DIR:-/var/www/planerjo}"
PM2_APP="${PM2_APP:-planerjo}"

echo "==> Updating PlanerJo in $APP_DIR"
cd "$APP_DIR"

git pull origin main
npm install
npm run build

if command -v pm2 >/dev/null 2>&1; then
  pm2 restart "$PM2_APP"
else
  echo "Warning: pm2 not found; please restart the Node process manually."
fi

echo "==> Checking health endpoint..."
sleep 2
curl -fsS http://127.0.0.1:3000/api/health
echo ""
echo "==> Done! PlanerJo updated successfully."
