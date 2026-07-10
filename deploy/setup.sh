#!/usr/bin/env bash
# Beacon — one-shot server setup for Oracle Cloud Always Free (Ubuntu 22.04/24.04 ARM).
# Run as a user with sudo on a fresh VM:  bash deploy/setup.sh yourdomain.com
set -euo pipefail

DOMAIN="${1:?Usage: bash deploy/setup.sh yourdomain.com}"
APP_DIR="/opt/beacon"

echo "==> Installing Node.js 24 LTS + Caddy"
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt-get install -y nodejs debian-keyring debian-archive-keyring apt-transport-https curl
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt-get update && sudo apt-get install -y caddy

echo "==> Copying app to ${APP_DIR}"
sudo mkdir -p "$APP_DIR"
sudo rsync -a --exclude node_modules --exclude .next --exclude data ./ "$APP_DIR/"
sudo chown -R "$USER":"$USER" "$APP_DIR"
cd "$APP_DIR"

echo "==> Installing dependencies + building"
npm ci || npm install
if [ ! -f .env ]; then
  cp .env.example .env
  sed -i "s#^APP_URL=.*#APP_URL=https://${DOMAIN}#" .env
  sed -i "s#^BETTER_AUTH_SECRET=.*#BETTER_AUTH_SECRET=$(openssl rand -hex 32)#" .env
  echo "!! Edit ${APP_DIR}/.env to add ANTHROPIC_API_KEY (and Stripe/SMTP when ready)"
fi
mkdir -p data
npx drizzle-kit push --force
npm run build

echo "==> Installing systemd service"
sudo cp deploy/beacon.service /etc/systemd/system/beacon.service
sudo sed -i "s#{{APP_DIR}}#${APP_DIR}#g" /etc/systemd/system/beacon.service
sudo sed -i "s#{{USER}}#${USER}#g" /etc/systemd/system/beacon.service
sudo systemctl daemon-reload
sudo systemctl enable --now beacon

echo "==> Configuring Caddy (auto-HTTPS for ${DOMAIN})"
sudo cp deploy/Caddyfile /etc/caddy/Caddyfile
sudo sed -i "s#{{DOMAIN}}#${DOMAIN}#g" /etc/caddy/Caddyfile
sudo systemctl reload caddy

echo "==> Opening firewall ports 80/443 (Ubuntu iptables used by OCI images)"
sudo iptables -I INPUT -p tcp --dport 80 -j ACCEPT || true
sudo iptables -I INPUT -p tcp --dport 443 -j ACCEPT || true
sudo netfilter-persistent save || true

echo ""
echo "✅ Done. Visit https://${DOMAIN} once DNS points at this server."
echo "   Logs:   journalctl -u beacon -f"
echo "   Env:    nano ${APP_DIR}/.env && sudo systemctl restart beacon"
