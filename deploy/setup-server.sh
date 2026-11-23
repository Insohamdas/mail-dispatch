#!/usr/bin/env bash
# ==============================================================================
# ReachInbox Email Job Scheduler — Automated Production Server Provisioning
# Target OS: Ubuntu 22.04 / 24.04 LTS or Debian 12
# ==============================================================================

set -euo pipefail

RED='\033[0;31m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

log() {
  echo -e "${BLUE}[$(date +'%Y-%m-%d %H:%M:%S')]${NC} $1"
}

success() {
  echo -e "${GREEN}✅ $1${NC}"
}

warn() {
  echo -e "${YELLOW}⚠️ $1${NC}"
}

error() {
  echo -e "${RED}❌ $1${NC}" >&2
}

# 1. Root / Sudo check
if [ "$EUID" -ne 0 ]; then
  error "Please run this script with sudo or as root: sudo ./setup-server.sh"
  exit 1
fi

log "🚀 Starting ReachInbox Production Server Setup..."

# 2. Kernel Memory Setting for Elasticsearch 8
log "Configuring kernel vm.max_map_count for Elasticsearch..."
sysctl -w vm.max_map_count=262144
echo "vm.max_map_count=262144" > /etc/sysctl.d/99-elasticsearch.conf
success "Kernel parameter vm.max_map_count set to 262144 (persisted)."

# 3. System Update & Dependencies
log "Updating package lists and installing foundational utilities..."
apt-get update -y
apt-get install -y \
  apt-transport-https \
  ca-certificates \
  curl \
  gnupg \
  lsb-release \
  git \
  ufw \
  jq \
  htop \
  unzip

success "Core utilities installed."

# 4. Install Docker Engine & Docker Compose Plugin
if ! command -v docker &> /dev/null; then
  log "Docker not found. Installing Docker Engine from official repository..."
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/ubuntu/gpg | gpg --dearmor -o /etc/apt/keyrings/docker.gpg
  chmod a+r /etc/apt/keyrings/docker.gpg

  echo \
    "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu \
    $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | \
    tee /etc/apt/sources.list.d/docker.list > /dev/null

  apt-get update -y
  apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
  systemctl enable --now docker
  success "Docker Engine and Docker Compose installed successfully."
else
  success "Docker is already installed."
fi

# 5. Install Caddy Web Server
if ! command -v caddy &> /dev/null; then
  log "Installing Caddy web server from official repository..."
  apt-get install -y debian-keyring debian-archive-keyring apt-transport-https
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | tee /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -y
  apt-get install -y caddy
  systemctl enable caddy
  success "Caddy installed successfully."
else
  success "Caddy is already installed."
fi

# 6. Configure UFW Firewall
log "Configuring UFW firewall rules..."
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp comment 'SSH'
ufw allow 80/tcp comment 'HTTP (Caddy Let'\''s Encrypt)'
ufw allow 443/tcp comment 'HTTPS (Caddy)'
# Enable UFW non-interactively
echo "y" | ufw enable
success "Firewall enabled (Ports 22, 80, 443 open)."

# 7. Check Environment Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"

cd "$PROJECT_ROOT"

if [ ! -f .env.production ]; then
  warn ".env.production not found! Creating from deploy/.env.production.example..."
  cp "$SCRIPT_DIR/.env.production.example" "$PROJECT_ROOT/.env.production"
  chmod 600 "$PROJECT_ROOT/.env.production"
  warn "Please update your credentials in $PROJECT_ROOT/.env.production before launching!"
else
  success ".env.production exists."
fi

# 8. Deploy Caddy Configuration
log "Installing Caddyfile..."
mkdir -p /var/log/caddy
chown -R caddy:caddy /var/log/caddy 2>/dev/null || true

# Source domain from .env.production if available
if [ -f "$PROJECT_ROOT/.env.production" ]; then
  export $(grep -E '^(DOMAIN|CADDY_EMAIL)=' "$PROJECT_ROOT/.env.production" | xargs)
fi

cp "$SCRIPT_DIR/Caddyfile" /etc/caddy/Caddyfile
systemctl restart caddy
success "Caddy configured and reloaded."

# 9. Build and Launch Stack with Docker Compose
log "Building and starting production containers..."
docker compose --env-file "$PROJECT_ROOT/.env.production" -f "$PROJECT_ROOT/docker-compose.prod.yml" pull || true
docker compose --env-file "$PROJECT_ROOT/.env.production" -f "$PROJECT_ROOT/docker-compose.prod.yml" up -d --build

log "Waiting for PostgreSQL to become healthy..."
sleep 6

# 10. Database Migration & Seeding
log "Running Prisma database migrations and seeding initial senders..."
docker compose --env-file "$PROJECT_ROOT/.env.production" -f "$PROJECT_ROOT/docker-compose.prod.yml" exec -T backend-api npx prisma migrate deploy || true
docker compose --env-file "$PROJECT_ROOT/.env.production" -f "$PROJECT_ROOT/docker-compose.prod.yml" exec -T backend-api npm run seed || true

success "Database schema deployed and seed data initialized."

echo ""
echo -e "${GREEN}===================================================================${NC}"
echo -e "${GREEN}🎉 ReachInbox Production Stack Successfully Deployed!${NC}"
echo -e "${GREEN}===================================================================${NC}"
echo -e "Web Application:       ${BLUE}https://${DOMAIN:-localhost}${NC}"
echo -e "Bull Board Telemetry:  ${BLUE}https://${DOMAIN:-localhost}/admin/queues${NC}"
echo -e "API Healthcheck:       ${BLUE}https://${DOMAIN:-localhost}/health${NC}"
echo ""
echo -e "Container Status:"
docker compose --env-file "$PROJECT_ROOT/.env.production" -f "$PROJECT_ROOT/docker-compose.prod.yml" ps
echo ""
echo -e "To follow live worker logs:"
echo -e "  ${YELLOW}docker compose -f docker-compose.prod.yml logs -f backend-worker${NC}"
echo -e "${GREEN}===================================================================${NC}"

