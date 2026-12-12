# Deployment guide

UniGear is one Spring Boot application (API + static pages) plus one MySQL database. These steps deploy it on a
Linux server (for example an AWS EC2 Ubuntu instance); any host that runs Java 17 and reaches a MySQL 8 database
works the same way.

## 1. Database

Use a managed MySQL 8 (e.g. AWS RDS) or install MySQL on the server:

```bash
sudo apt update && sudo apt install -y mysql-server openjdk-17-jre-headless
sudo mysql <<'SQL'
CREATE DATABASE unigear CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE USER 'unigear'@'localhost' IDENTIFIED BY '<strong password>';
GRANT ALL PRIVILEGES ON unigear.* TO 'unigear'@'localhost';
SQL
mysql -u unigear -p unigear < docs/database/unigear.sql
mysql -u unigear -p unigear < docs/database/seed.sql
```

Product images of the sample data are not in Git (copyright). Copy the folder
`backend/src/main/resources/static/images/products/` from a team member's machine to the same path on the server
before building, or the catalog shows empty pictures.

## 2. Build

On your machine or on the server:

```bash
cd backend
./mvnw -DskipTests package          # creates target/backend-0.0.1-SNAPSHOT.jar
```

## 3. Configuration

The app reads environment variables (see `backend/.env.example`). On the server put them in a file that only the
service can read, e.g. `/etc/unigear.env`:

```bash
DB_URL=jdbc:mysql://localhost:3306/unigear
DB_USERNAME=unigear
DB_PASSWORD=<strong password>
OPENAI_API_KEY=<Gemini API key>
OPENAI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai
OPENAI_MODEL=gemini-3.1-flash-lite
SERVER_FORWARD_HEADERS_STRATEGY=native
SERVER_SERVLET_SESSION_COOKIE_SECURE=true
UPLOADS_DIR=/var/lib/unigear/uploads
```

Create the uploads folder for the service user: `sudo mkdir -p /var/lib/unigear/uploads && sudo chown ubuntu /var/lib/unigear/uploads`.

`SERVER_FORWARD_HEADERS_STRATEGY=native` makes Spring trust the proxy's `X-Forwarded-*` headers, so the AI rate
limit sees each visitor's IP instead of the proxy's. `SERVER_SERVLET_SESSION_COOKIE_SECURE=true` sends the session
cookie over HTTPS only; set it only once HTTPS works.

## 4. Run as a service

`/etc/systemd/system/unigear.service`:

```ini
[Unit]
Description=UniGear
After=network.target mysql.service

[Service]
User=ubuntu
EnvironmentFile=/etc/unigear.env
ExecStart=/usr/bin/java -jar /opt/unigear/backend-0.0.1-SNAPSHOT.jar
Restart=always

[Install]
WantedBy=multi-user.target
```

```bash
sudo mkdir -p /opt/unigear && sudo cp target/backend-0.0.1-SNAPSHOT.jar /opt/unigear/
sudo chmod 600 /etc/unigear.env
sudo systemctl daemon-reload && sudo systemctl enable --now unigear
journalctl -u unigear -f              # logs
```

The app listens on port 8081 with the context path `/unigear`.

## 5. HTTPS with Nginx

```bash
sudo apt install -y nginx certbot python3-certbot-nginx
```

`/etc/nginx/sites-available/unigear`:

```nginx
server {
    server_name your-domain.example;
    client_max_body_size 6m;
    location / {
        proxy_pass http://127.0.0.1:8081;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/unigear /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d your-domain.example     # free certificate, auto-renewed
```

Open ports 80 and 443 in the firewall / security group; keep 8081 and 3306 closed to the internet.
The site is then at `https://your-domain.example/unigear/`.

## 6. Update

```bash
git pull && cd backend && ./mvnw -DskipTests package
sudo cp target/backend-0.0.1-SNAPSHOT.jar /opt/unigear/ && sudo systemctl restart unigear
```

Schema changes ship as new statements in `docs/database/unigear.sql`; run only the new statements on an existing
database (for example the `create index` lines at the end of the file).

## 7. Backup

```bash
mysqldump -u unigear -p --single-transaction unigear > unigear-$(date +%F).sql
tar czf uploads-$(date +%F).tar.gz -C /var/lib/unigear uploads     # uploaded product images
```

## Checklist after deploying

- `https://<domain>/unigear/api/v1/categories` returns JSON
- log in with each test account (admin, seller1, customer1; password `Demo123!`)
- the AI advisor answers (otherwise check `OPENAI_*` in the env file and `journalctl -u unigear`)
- no 500 errors in the logs while clicking through the demo
