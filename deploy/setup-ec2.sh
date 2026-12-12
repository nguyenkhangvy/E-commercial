#!/usr/bin/env bash
# One-time setup of a fresh Ubuntu 24.04 EC2 instance for UniGear. Run from the folder that holds the files
# copied with scp: backend-0.0.1-SNAPSHOT.jar, unigear.sql, seed.sql, nginx-unigear.conf, unigear.service.
#   sudo bash setup-ec2.sh
# It installs Java 17, MySQL, Nginx and Certbot, loads the database, writes /etc/unigear.env with a new random
# DB password, and starts the app. Secrets (Gemini key, Gmail app password) are added by hand afterwards.
set -euo pipefail
cd "$(dirname "$0")"
for f in backend-0.0.1-SNAPSHOT.jar unigear.sql seed.sql nginx-unigear.conf unigear.service; do
  [ -f "$f" ] || { echo "Missing $f in $(pwd)"; exit 1; }
done

echo "== packages"
apt-get update -y
apt-get install -y openjdk-17-jre-headless mysql-server nginx certbot python3-certbot-nginx

echo "== 2 GB swap (small instances run Java + MySQL)"
if ! swapon --show | grep -q /swapfile; then
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

echo "== database (schema + seed, then an app user that can only use this database)"
DB_PASS=$(openssl rand -base64 18 | tr -d '/+=')
mysql < unigear.sql                       # drops and recreates the unigear database
mysql --default-character-set=utf8mb4 unigear < seed.sql
mysql -e "CREATE USER IF NOT EXISTS 'unigear'@'localhost' IDENTIFIED BY '$DB_PASS';
          ALTER USER 'unigear'@'localhost' IDENTIFIED BY '$DB_PASS';
          GRANT ALL PRIVILEGES ON unigear.* TO 'unigear'@'localhost'; FLUSH PRIVILEGES;"

echo "== app files"
mkdir -p /opt/unigear /var/lib/unigear/uploads
cp backend-0.0.1-SNAPSHOT.jar /opt/unigear/
chown -R ubuntu:ubuntu /opt/unigear /var/lib/unigear
if [ ! -f /etc/unigear.env ]; then
  cat > /etc/unigear.env <<ENV
DB_URL=jdbc:mysql://localhost:3306/unigear
DB_USERNAME=unigear
DB_PASSWORD=$DB_PASS
UPLOADS_DIR=/var/lib/unigear/uploads
SERVER_FORWARD_HEADERS_STRATEGY=native
OPENAI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai
OPENAI_MODEL=gemini-3.1-flash-lite
OPENAI_API_KEY=
MAIL_USERNAME=
MAIL_PASSWORD=
ENV
else
  sed -i "s|^DB_PASSWORD=.*|DB_PASSWORD=$DB_PASS|" /etc/unigear.env
fi
chmod 600 /etc/unigear.env

echo "== service + nginx"
cp unigear.service /etc/systemd/system/unigear.service
cp nginx-unigear.conf /etc/nginx/sites-available/unigear
ln -sf /etc/nginx/sites-available/unigear /etc/nginx/sites-enabled/unigear
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx
systemctl daemon-reload && systemctl enable --now unigear

echo
echo "Done. Next:"
echo "  1. sudo nano /etc/unigear.env   -> fill OPENAI_API_KEY, MAIL_USERNAME, MAIL_PASSWORD"
echo "  2. sudo systemctl restart unigear && journalctl -u unigear -f   (wait for 'Started UnigearApplication')"
echo "  3. when unigear.khangvy.id.vn points to this server: sudo certbot --nginx -d unigear.khangvy.id.vn"
echo "  4. then add SERVER_SERVLET_SESSION_COOKIE_SECURE=true to /etc/unigear.env and restart"
