$ErrorActionPreference = 'Stop'

# 1. Bundle backend + web + financial_summary.json into tar.gz
$stage = Join-Path $env:TEMP 'vr-deploy-stage'
if (Test-Path $stage) { Remove-Item $stage -Recurse -Force }
New-Item -ItemType Directory -Force -Path "$stage\backend", "$stage\web\public", "$stage\data" | Out-Null

Copy-Item 'C:\villa-revolution\backend\package.json' "$stage\backend\" -Force
Copy-Item 'C:\villa-revolution\backend\src' "$stage\backend\src" -Recurse -Force
Copy-Item 'C:\villa-revolution\web\public\*' "$stage\web\public\" -Recurse -Force
Copy-Item 'C:\villa-revolution\docs\financial_summary.json' "$stage\data\financial_summary.json" -Force
# Also copy financial charts into web public so Super Admin / Report can serve them
New-Item -ItemType Directory -Force -Path "$stage\web\public\assets\charts" | Out-Null
Copy-Item 'C:\villa-revolution\captures\charts\*.png' "$stage\web\public\assets\charts\" -Force

$tar = Join-Path $env:TEMP 'vr-fullstack.tar.gz'
if (Test-Path $tar) { Remove-Item $tar -Force }
tar -czf $tar -C $stage .
scp -q -o BatchMode=yes $tar panel2:/tmp/vr-fullstack.tar.gz
Remove-Item $tar -Force
Remove-Item $stage -Recurse -Force

$remote = @'
set -euo pipefail
mkdir -p /srv/villa-revolution/data /srv/villa-revolution/web/public/downloads
tar -xzf /tmp/vr-fullstack.tar.gz -C /srv/villa-revolution
rm -f /tmp/vr-fullstack.tar.gz

# Keep existing villa-revolution-web.zip download if it was in /var/www/villa-revolution
if [ -f /var/www/villa-revolution/villa-revolution-web.zip ]; then
  cp -f /var/www/villa-revolution/villa-revolution-web.zip /srv/villa-revolution/web/public/villa-revolution-web.zip
fi

# Create .env placeholder if not present (NEVER overwrite existing Midtrans credentials!)
if [ ! -f /srv/villa-revolution/.env ]; then
  cat > /srv/villa-revolution/.env <<'ENVEOF'
PORT=4100
HOST=127.0.0.1
VR_DB_PATH=/srv/villa-revolution/data/villa.db
VR_PUBLIC_DIR=/srv/villa-revolution/web/public
MIDTRANS_IS_PRODUCTION=false
MIDTRANS_SERVER_KEY=
MIDTRANS_CLIENT_KEY=
ENVEOF
  chmod 600 /srv/villa-revolution/.env
fi

cd /srv/villa-revolution/backend
npm install --omit=dev --silent

chown -R www-data:www-data /srv/villa-revolution
chmod 600 /srv/villa-revolution/.env

cat > /etc/systemd/system/villa-revolution.service <<'SVCEOF'
[Unit]
Description=Villa Revolution Full-Stack API & Web Service
After=network.target

[Service]
Type=simple
User=www-data
Group=www-data
WorkingDirectory=/srv/villa-revolution/backend
Environment=VR_ENV_PATH=/srv/villa-revolution/.env
ExecStart=/usr/bin/node /srv/villa-revolution/backend/src/server.mjs
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
SVCEOF

systemctl daemon-reload
systemctl enable villa-revolution.service >/dev/null 2>&1 || true
systemctl restart villa-revolution.service
sleep 2
systemctl is-active villa-revolution.service

cat > /etc/nginx/sites-available/villa-revolution.conf <<'NGXEOF'
# Villa Revolution Full-Stack Web & API (Kelompok KonfirmasiPembayaran - IF350)
server {
    server_name villa.dragonsoof.xyz;
    client_max_body_size 25M;

    location / {
        proxy_pass http://127.0.0.1:4100;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    listen [::]:443 ssl;
    listen 443 ssl;
    ssl_certificate /etc/letsencrypt/live/villa.dragonsoof.xyz/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/villa.dragonsoof.xyz/privkey.pem;
    include /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;
}

server {
    listen 80;
    listen [::]:80;
    server_name villa.dragonsoof.xyz;
    return 301 https://$host$request_uri;
}
NGXEOF

nginx -t
systemctl reload nginx
curl -sS https://villa.dragonsoof.xyz/api/health
echo ""
'@

$b64 = [Convert]::ToBase64String([System.Text.Encoding]::UTF8.GetBytes($remote))
$b64 | ssh -T -o BatchMode=yes -o ConnectTimeout=20 panel2 "base64 -di | bash"
