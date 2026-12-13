# Panduan Deploy ke VPS

Panduan ini sama dengan cara Villa Revolution di-deploy ke VPS kelompok (https://villa.dragonsoof.xyz): Node.js berjalan sebagai layanan `systemd`, dan Nginx di depannya menangani HTTPS dari Let's Encrypt.

## Kebutuhan

- VPS Ubuntu 22.04 / 24.04 dengan akses `sudo`
- Domain dengan A record yang mengarah ke IP VPS
- Node.js 22.13 atau lebih baru (butuh modul bawaan `node:sqlite`)
- Nginx dan Certbot (`sudo apt install nginx certbot python3-certbot-nginx`)

## 1. Salin kode ke server

```bash
sudo mkdir -p /srv/villa-revolution
sudo chown $USER /srv/villa-revolution
git clone https://github.com/DragonFix5/villa-revolution.git /tmp/vr
cp -r /tmp/vr/backend /tmp/vr/web /srv/villa-revolution/
mkdir -p /srv/villa-revolution/data
cp /tmp/vr/docs/financial_summary.json /srv/villa-revolution/data/

cd /srv/villa-revolution/backend
npm ci --omit=dev
```

## 2. Isi file `.env`

```bash
cp /tmp/vr/backend/env.example /srv/villa-revolution/.env
nano /srv/villa-revolution/.env
```

Isi minimal untuk server:

```env
PORT=4100
HOST=127.0.0.1
VR_DB_PATH=/srv/villa-revolution/data/villa.db
VR_PUBLIC_DIR=/srv/villa-revolution/web/public
MIDTRANS_IS_PRODUCTION=false
MIDTRANS_SERVER_KEY=SB-Mid-server-...
MIDTRANS_CLIENT_KEY=SB-Mid-client-...
```

Kunci Midtrans hanya boleh ada di file ini, jangan pernah di-commit. Batasi aksesnya supaya hanya layanan yang bisa membaca:

```bash
sudo chown -R www-data:www-data /srv/villa-revolution
sudo chmod 600 /srv/villa-revolution/.env
```

Database SQLite (`data/villa.db`) dibuat otomatis dan diisi data demo saat layanan pertama kali jalan.

## 3. Pasang layanan systemd

```bash
sudo cp /tmp/vr/deploy/villa-revolution.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now villa-revolution
curl -s http://127.0.0.1:4100/api/health
```

Kalau berhasil, `curl` mengembalikan `{"ok":true,"service":"villa-revolution-api",...}`. Log bisa dilihat dengan `journalctl -u villa-revolution -f`.

## 4. Nginx + HTTPS

```bash
sudo cp /tmp/vr/deploy/nginx-villa-revolution.conf /etc/nginx/sites-available/villa-revolution.conf
sudo ln -s /etc/nginx/sites-available/villa-revolution.conf /etc/nginx/sites-enabled/
```

Ganti `villa.dragonsoof.xyz` dengan domain sendiri. Untuk pemasangan pertama, hapus dulu blok `listen 443` dan `ssl_*` di file itu, karena Certbot yang akan menambahkannya:

```bash
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d villa.dragonsoof.xyz --redirect
```

## 5. Webhook Midtrans

Di dashboard Midtrans Sandbox (Settings > Configuration), isi **Payment Notification URL** dengan:

```
https://villa.dragonsoof.xyz/api/payments/midtrans/webhook
```

Setiap notifikasi dicek tanda tangannya dengan `SHA512(order_id + status_code + gross_amount + ServerKey)`. Notifikasi dengan tanda tangan salah ditolak `HTTP 403`.

## Update versi baru

```bash
cd /tmp/vr && git pull
cp -r backend/src /srv/villa-revolution/backend/
cp -r web/public /srv/villa-revolution/web/
sudo chown -R www-data:www-data /srv/villa-revolution
sudo systemctl restart villa-revolution
```

Dari Windows, langkah yang sama bisa dijalankan sekaligus dengan `scripts/deploy_to_panel2.ps1` (butuh alias SSH `panel2`).

## Backup

Yang perlu di-backup hanya `/srv/villa-revolution/data/` (database SQLite) dan `/srv/villa-revolution/.env`. Saat VPS kelompok sempat disuspend pada 30 November 2026, aplikasi dipulihkan dari backup harian ke VPS baru dalam satu hari: cukup restore kedua path itu, pasang ulang langkah 3–4, lalu arahkan DNS ke IP baru.
