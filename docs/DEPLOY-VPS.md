# Deploy to a Hostinger VPS (Nginx + PM2)

```
Browser ─ HTTPS ─> Nginx ─┬─ /      static files in /var/www/alberoinnovation/live
                          └─ /api/  PM2 app "alberoinnovation-api" on 127.0.0.1:3001 ─> Firestore, Gemini, Razorpay, SES
```

Differences from the standard VPS guide:

- **Keep the whole repository together.** `frontend/` and `backend/` both import from `shared/`, so uploading only those two folders fails.
- **Node 22.13+ is required**, not Node 20 (`firebase-admin` and `pdfjs-dist` need it).
- **No MongoDB.** Data is stored in Firebase Firestore.
- **Nginx serves `live/`, not `frontend/dist`**, so the site stays up while a build runs, or if one fails.

Run everything as the user that already owns your PM2 apps (check that `pm2 status` lists them).

## First deployment

### 1. DNS

Point the `A` records for `albero-innovation.in` and `www.albero-innovation.in` to the VPS IP. Remove `AAAA` records unless they point to this VPS. If the domain currently serves another host, visitors move to the VPS when DNS changes.

### 2. Node 22 alongside the existing version

nvm leaves the system Node alone, so the other apps on the server are unaffected.

```bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash
source ~/.bashrc
nvm install 22
nvm alias default system    # new logins keep the system Node for the other apps
nvm use 22
node -v
pm2 -v
```

If Nginx, PM2 or Certbot is missing:

```bash
sudo apt install -y nginx certbot python3-certbot-nginx
npm install -g pm2
pm2 startup    # then run the command it prints
```

### 3. Code

```bash
sudo mkdir -p /var/www/alberoinnovation
sudo chown "$USER" /var/www/alberoinnovation
git clone <repository-url> /var/www/alberoinnovation
cd /var/www/alberoinnovation
```

### 4. Environment files

```bash
cp deploy/backend.env.example backend/.env
cp deploy/frontend.env.example frontend/.env.production.local
chmod 600 backend/.env
nano backend/.env
nano frontend/.env.production.local
```

- Port 3001 must be free: `sudo ss -ltnp | grep 3001` should print nothing. Otherwise choose another port in both `backend/.env` and the Nginx file.
- Leave `VITE_API_BASE_URL` empty. Vite bakes `VITE_*` values into the build, so rerun the deploy script after changing one.
- For email, create an AWS IAM user allowed to `ses:SendEmail` and set its key. Without it, payments work but receipts and contact notifications are not sent.
- For the admin hash, run `npm --prefix backend run admin:hash-password`.

### 5. Build and start

```bash
bash deploy/deploy.sh
```

It ends with `Deployed. API is healthy`. On a VPS with 1 GB of RAM the build can be killed for lack of memory; add swap if that happens.

### 6. Nginx

```bash
sudo cp deploy/nginx.conf /etc/nginx/sites-available/alberoinnovation
sudo ln -s /etc/nginx/sites-available/alberoinnovation /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

### 7. SSL

Run this once DNS points to the VPS:

```bash
sudo certbot --nginx --redirect -d albero-innovation.in -d www.albero-innovation.in
sudo certbot renew --dry-run
```

Certbot edits the copy in `sites-available`. Do not copy `deploy/nginx.conf` over it again, or HTTPS is lost until Certbot is rerun.

### 8. Firebase

In Firebase Console → Authentication → Settings → Authorized domains, add `albero-innovation.in` and `www.albero-innovation.in`. Social sign-in fails without this. If you have not done so before, also publish `firestore.rules`.

### 9. Check

```bash
curl -I https://www.albero-innovation.in/                    # 200
curl -I https://albero-innovation.in/                        # 301 to www
curl https://www.albero-innovation.in/api/jobs/sources       # JSON: AUTH_REQUIRED
```

Then, in a browser: sign in, upload a PDF resume, run one AI feature, send a contact message, and make a payment with Razorpay test keys before switching to live ones.

## Updates

```bash
cd /var/www/alberoinnovation
nvm use 22
git pull
bash deploy/deploy.sh
```

After changing only `backend/.env`: `pm2 restart alberoinnovation-api`.

To roll back: `git checkout <previous-commit>`, then `bash deploy/deploy.sh`. Return with `git checkout main`.

## Problems

| Symptom | Check |
| --- | --- |
| 502 on `/api/` | `pm2 logs alberoinnovation-api`; `PORT` must match `proxy_pass` |
| 403 or 500 on every page | `live/` exists and Nginx can read it; `sudo tail /var/log/nginx/error.log` |
| "This website is not allowed to access the API" | `CORS_ALLOWED_ORIGINS` and the Nginx `Host` header |
| Sign-in unavailable | `VITE_FIREBASE_*` values, then rebuild; Firebase authorized domains |
| "not configured" errors | The matching key in `backend/.env`, then restart |
| No emails | SES key, verified sender, and SES sandbox status |
