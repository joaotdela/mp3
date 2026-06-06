#!/bin/bash
set -euo pipefail

# ============================================================
# deploy-magalu.sh
# Setup completo para subir o Playlist-to-MP3 na Magalu Cloud
# Uso: bash deploy-magalu.sh [--domain seu-site.com.br]
# ============================================================

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; NC='\033[0m'
info()  { echo -e "${GREEN}[INFO]${NC} $1"; }
warn()  { echo -e "${YELLOW}[AVISO]${NC} $1"; }
err()   { echo -e "${RED}[ERRO]${NC} $1"; }

DOMAIN=""
REPO_URL="https://github.com/joaotdela/mp3.git"
APP_DIR="/opt/playlist-to-mp3"
APP_USER="playlist"
NODE_VERSION="20"

# Parse args
while [[ $# -gt 0 ]]; do
  case "$1" in
    --domain) DOMAIN="$2"; shift 2 ;;
    --repo)   REPO_URL="$2"; shift 2 ;;
    *)        err "Arg desconhecido: $1"; exit 1 ;;
  esac
done

# -------------------------------------------------------
# 1. Verificar se eh root
# -------------------------------------------------------
if [[ $EUID -ne 0 ]]; then
  err "Execute como root (sudo bash deploy-magalu.sh)"
  exit 1
fi

# -------------------------------------------------------
# 2. Atualizar sistema e instalar dependencias
# -------------------------------------------------------
info "Atualizando pacotes..."
apt update && apt upgrade -y

info "Instalando dependencias (node, ffmpeg, yt-dlp, nginx)..."
apt install -y curl wget ffmpeg nginx

# Node.js 20 LTS
if ! command -v node &>/dev/null; then
  curl -fsSL https://deb.nodesource.com/setup_${NODE_VERSION}.x | bash -
  apt install -y nodejs
fi
info "Node: $(node -v) | npm: $(npm -v)"

# yt-dlp
if ! command -v yt-dlp &>/dev/null; then
  curl -L "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp" \
    -o /usr/local/bin/yt-dlp
  chmod +x /usr/local/bin/yt-dlp
fi
info "yt-dlp: $(yt-dlp --version)"

# ffmpeg
info "ffmpeg: $(ffmpeg -version 2>&1 | head -1)"

# -------------------------------------------------------
# 3. Criar usuario para rodar o app
# -------------------------------------------------------
if ! id -u "$APP_USER" &>/dev/null; then
  useradd -m -s /bin/bash "$APP_USER"
  info "Usuario criado: $APP_USER"
fi

# -------------------------------------------------------
# 4. Clonar / atualizar o projeto
# -------------------------------------------------------
if [[ -d "$APP_DIR" ]]; then
  info "Projeto ja existe em $APP_DIR, atualizando..."
  cd "$APP_DIR"
  sudo -u "$APP_USER" git pull
else
  info "Clonando repositorio..."
  sudo -u "$APP_USER" git clone "$REPO_URL" "$APP_DIR"
  cd "$APP_DIR"
fi

# -------------------------------------------------------
# 5. Build do projeto
# -------------------------------------------------------
info "Instalando dependencias npm..."
sudo -u "$APP_USER" npm install --production

info "Fazendo build..."
sudo -u "$APP_USER" npm run build

# -------------------------------------------------------
# 6. Instalar PM2 globalmente
# -------------------------------------------------------
info "Instalando PM2..."
npm install -g pm2

# -------------------------------------------------------
# 7. Configurar PM2 para rodar o app
# -------------------------------------------------------
info "Configurando PM2..."
cat > /tmp/ecosystem.config.cjs << 'PM2CONF'
module.exports = {
  apps: [{
    name: "playlist-to-mp3",
    cwd: "/opt/playlist-to-mp3",
    script: "node_modules/next/dist/bin/next",
    args: "start",
    env: {
      NODE_ENV: "production",
      PORT: "3000",
      HOST: "127.0.0.1",
    },
    max_memory_restart: "500M",
    max_restarts: 5,
    restart_delay: 3000,
    out_file: "/var/log/playlist-to-mp3/out.log",
    error_file: "/var/log/playlist-to-mp3/err.log",
  }]
}
PM2CONF

mkdir -p /var/log/playlist-to-mp3
chown "$APP_USER:$APP_USER" /var/log/playlist-to-mp3
cp /tmp/ecosystem.config.cjs "$APP_DIR/ecosystem.config.cjs"
chown "$APP_USER:$APP_USER" "$APP_DIR/ecosystem.config.cjs"

# Dar permissao pro usuario no diretorio
chown -R "$APP_USER:$APP_USER" "$APP_DIR"

# Iniciar com PM2 como o usuario playlist
sudo -u "$APP_USER" pm2 start "$APP_DIR/ecosystem.config.cjs"
sudo -u "$APP_USER" pm2 save

# PM2 startup script (roda na boot)
env PATH="$PATH:/usr/bin" pm2 startup systemd -u "$APP_USER" --hp "/home/$APP_USER"

info "App rodando em http://127.0.0.1:3000"

# -------------------------------------------------------
# 8. Configurar Nginx (se tiver dominio ou IP publico)
# -------------------------------------------------------
PUBLIC_IP=$(curl -s http://checkip.amazonaws.com 2>/dev/null || \
            curl -s https://api.ipify.org 2>/dev/null || \
            warn "Nao foi possivel detectar IP publico")

SERVER_NAME="_"
if [[ -n "$DOMAIN" ]]; then
  SERVER_NAME="$DOMAIN"
fi

info "Configurando Nginx..."
cat > /etc/nginx/sites-available/playlist-to-mp3 << NGINXCONF
server {
    listen 80;
    listen [::]:80;
    server_name $SERVER_NAME;

    client_max_body_size 100M;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_cache_bypass \$http_upgrade;

        # Timeouts maiores para downloads longos
        proxy_read_timeout 300;
        proxy_send_timeout 300;
    }

    # Servir arquivos baixados diretamente
    location /downloads/ {
        alias /opt/playlist-to-mp3/downloads/;
        internal;
    }
}
NGINXCONF

# Ativar site
if [[ -f /etc/nginx/sites-enabled/default ]]; then
  rm /etc/nginx/sites-enabled/default
fi
ln -sf /etc/nginx/sites-available/playlist-to-mp3 /etc/nginx/sites-enabled/
nginx -t && systemctl reload nginx

# -------------------------------------------------------
# 9. Mostrar resumo
# -------------------------------------------------------
echo ""
echo "============================================"
info " DEPLOY CONCLUIDO!"
echo "============================================"
echo ""

if [[ -n "$DOMAIN" ]]; then
  echo "  Acessar: http://$DOMAIN"
  echo "  (configure o DNS apontando pro IP abaixo)"
fi
echo ""
echo "  IP Publico:      $PUBLIC_IP"
echo "  Acessar (HTTP):  http://$PUBLIC_IP"
echo ""
echo "  Gerenciar app:"
echo "    sudo -u $APP_USER pm2 status"
echo "    sudo -u $APP_USER pm2 logs playlist-to-mp3"
echo "    sudo -u $APP_USER pm2 restart playlist-to-mp3"
echo ""
echo "  Logs:"
echo "    tail -f /var/log/playlist-to-mp3/out.log"
echo "    tail -f /var/log/playlist-to-mp3/err.log"
echo ""

# Aviso sobre firewall
info "AVISO: Verifique se o firewall da Magalu Cloud libera a porta 80!"
echo "  No console MGC > Security Groups > liberar entrada TCP/80"
echo ""

# Oferecer SSL se tiver dominio
if [[ -n "$DOMAIN" ]]; then
  echo "  Para configurar HTTPS (SSL) depois de apontar o DNS:"
  echo "    apt install -y certbot python3-certbot-nginx"
  echo "    certbot --nginx -d $DOMAIN"
  echo ""
fi
