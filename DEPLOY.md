# راهنمای کامل راه‌اندازی پلنرجو (planerjo) روی سرور `109.70.78.126`

## ۱. تنظیم DNS دامنه
در پنل دامنه (یا کلودفلر / ابر آروان)، رکورد زیر را ثبت کنید:
- **Type:** `A` | **Name:** `planerjo` *(یا `@` برای دامنه اصلی)* | **Value:** `109.70.78.126`

*(دامنه پیش‌فرض داخل `deploy/nginx-planerjo.conf` و `.env.android` روی `planerjo.nonnoqteh.ir` تنظیم شده است.)*

---

## ۲. نصب پیش‌نیازها روی سرور اوبونتو (Ubuntu 22.04 / 24.04)
با SSH به سرور وصل شوید (`ssh root@109.70.78.126`) و دستورات زیر را اجرا کنید:

```bash
apt update && apt upgrade -y
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt install -y nodejs nginx certbot python3-certbot-nginx
npm install -g pm2
```

---

## ۳. انتقال پروژه، ساخت `.env` و بیلد
پروژه را روی سرور در مسیر `/var/www/planerjo` قرار دهید (از طریق `git clone` یا `scp`)، سپس:

```bash
cd /var/www/planerjo
npm install

# ساخت کلید امن JWT و تنظیمات پایه
echo "NODE_ENV=production" > .env
echo "PORT=3000" >> .env
echo "DB_PATH=./data/planerjo.db" >> .env
echo "JWT_SECRET=$(openssl rand -hex 32)" >> .env
echo "ADMIN_USERNAME=root" >> .env
echo "ADMIN_PASSWORD=CHANGE_THIS_ADMIN_PASSWORD" >> .env
echo "OAUTH_PUBLIC_URL=https://planerjo.nonnoqteh.ir" >> .env
# برای فعال‌سازی ورود سریع Google و GitHub، کلیدهای دریافتی را نیز در .env قرار دهید:
# GOOGLE_CLIENT_ID=...
# GOOGLE_CLIENT_SECRET=...
# GITHUB_CLIENT_ID=...
# GITHUB_CLIENT_SECRET=...

# بیلد فرانت‌اند PWA
npm run build
```

---

## ۴. اجرای همیشگی بک‌اند با PM2
برای اینکه `server/index.mjs` همیشه در پس‌زمینه فعال باشد و بعد از ریبوت سرور هم خودکار بالا بیاید، متغیر محیطی `.env` را بارگذاری و با PM2 اجرا کنید:

```bash
set -a; source .env; set +a
pm2 start ecosystem.config.cjs
pm2 save
pm2 startup
```

تست محلی روی خود سرور:
```bash
curl http://127.0.0.1:3000/api/health
```

---

## ۵. اتصال دامنه با Nginx و فعال‌سازی HTTPS (ضروری برای PWA)
> قابلیت نصب روی موبایل (PWA) و نوتیفیکیشن‌ها فقط روی **HTTPS** فعال می‌شوند.

```bash
cp /var/www/planerjo/deploy/nginx-planerjo.conf /etc/nginx/sites-available/planerjo
# اگر دامنه شما .ir نیست، فایل زیر را ویرایش کنید:
# nano /etc/nginx/sites-available/planerjo

ln -s /etc/nginx/sites-available/planerjo /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx

# باز کردن فایروال (در صورت فعال بودن UFW)
ufw allow 'Nginx Full'
ufw allow OpenSSH

# صدور SSL رایگان Let's Encrypt
certbot --nginx -d planerjo.nonnoqteh.ir
```

---

## ۶. جایگزین سریع: اجرا با Docker
اگر روی سرور Docker نصب دارید، فقط کافیست:
```bash
JWT_SECRET=$(openssl rand -hex 32) docker compose up -d --build
```
دیتابیس SQLite به صورت خودکار در پوشه `./data/planerjo.db` روی سرور ذخیره می‌شود.
