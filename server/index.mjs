import './env.mjs';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { db, mapUserRow } from './db.mjs';
import {
  createRateLimiter,
  escapeHtml,
  isAllowedWebReturnOrigin as checkAllowedWebReturnOrigin,
  signAdminToken,
  signUserToken,
  timingSafeStringEqual,
  verifyAdminToken,
  verifyUserToken,
} from './security.mjs';
import {
  getVapidPublicKey,
  hasUserSubscription,
  removeSubscription,
  saveSubscription,
  sendTestPush,
  startPushScheduler,
} from './push.mjs';

const app = express();
app.set('trust proxy', 1);
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';
const rawJwtSecret = (process.env.JWT_SECRET || '').trim();
const rawAdminPassword = (process.env.ADMIN_PASSWORD || '').trim();

if (isProduction && (!rawJwtSecret || !rawAdminPassword)) {
  console.error(
    'FATAL: JWT_SECRET and ADMIN_PASSWORD environment variables must be set in production.'
  );
  process.exit(1);
}

const JWT_SECRET = rawJwtSecret || 'planerjo-dev-secret-change-in-production';
const ADMIN_USERNAME = (process.env.ADMIN_USERNAME || 'root').trim().toLowerCase();
const ADMIN_PASSWORD = rawAdminPassword || 'dev-admin-password-change-me';
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';
const CAPACITOR_ORIGINS = ['capacitor://localhost', 'https://localhost', 'http://localhost'];

function normalizeDigits(value) {
  return String(value ?? '')
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632));
}

function parseSafeSemester(value, fallback = 1) {
  const num = Number(normalizeDigits(value));
  if (!Number.isFinite(num)) return fallback;
  return Math.max(1, Math.min(20, Math.trunc(num)));
}

function safeParseJsonArray(raw) {
  try {
    const parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

app.use(
  cors({
    origin:
      CORS_ORIGIN === '*'
        ? true
        : (origin, cb) => {
            if (!origin) return cb(null, true);
            const allowed = CORS_ORIGIN.split(',').map((s) => s.trim());
            if (allowed.includes(origin) || CAPACITOR_ORIGINS.includes(origin)) {
              return cb(null, true);
            }
            return cb(new Error('Not allowed by CORS'));
          },
  })
);
app.use(express.json({ limit: '10mb' }));

function signToken(userId) {
  return signUserToken(userId, JWT_SECRET);
}

function authMiddleware(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: 'احراز هویت انجام نشده است.' });
  }
  const userId = verifyUserToken(token, JWT_SECRET);
  if (!userId) {
    return res.status(401).json({ error: 'نشست شما منقضی شده است. لطفاً دوباره وارد شوید.' });
  }
  req.userId = userId;
  return next();
}

const authRateLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 20 });
const adminRateLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 10 });
const ticketRateLimiter = createRateLimiter({ windowMs: 5 * 60 * 1000, max: 30 });

function rateLimit(limiter, errorMessage = 'تعداد درخواست‌ها بیش از حد مجاز است. لطفاً کمی بعد دوباره تلاش کنید.') {
  return (req, res, next) => {
    const key = req.ip || req.socket?.remoteAddress || 'unknown';
    const result = limiter.check(key);
    if (!result.allowed) {
      res.setHeader('Retry-After', String(result.retryAfterSeconds));
      return res.status(429).json({ error: errorMessage });
    }
    return next();
  };
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'planerjo-api', time: new Date().toISOString() });
});

// ================= AUTH =================

app.post('/api/auth/signup', async (req, res) => {
  try {
    const {
      firstName,
      lastName,
      email,
      phone,
      password,
      studentId,
      university,
      major,
      degree,
      semester,
      avatarColor,
      gender,
    } = req.body || {};

    if (!firstName?.trim() || !lastName?.trim() || !email?.trim() || !phone?.trim() || !password) {
      return res.status(400).json({ error: 'تمام فیلدهای ضروری را تکمیل کنید.' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: 'رمز عبور باید حداقل ۶ کاراکتر باشد.' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const normalizedPhone = normalizeDigits(phone).trim();

    if (!normalizedPhone) {
      return res.status(400).json({ error: 'شماره موبایل الزامی است.' });
    }

    const existing = db
      .prepare('SELECT id FROM users WHERE lower(email) = ? OR phone = ?')
      .get(normalizedEmail, normalizedPhone);

    if (existing) {
      return res.status(409).json({
        error: 'کاربری با این ایمیل یا شماره موبایل قبلاً ثبت‌نام کرده است.',
      });
    }

    const id = `stu_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const passwordHash = await bcrypt.hash(String(password), 10);
    const createdAt = new Date().toISOString();

    const cleanGender = gender === 'male' || gender === 'female' ? gender : null;

    db.prepare(
      `INSERT INTO users (
        id, first_name, last_name, email, phone, password_hash,
        student_id, university, major, degree, semester, avatar_color, gender, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      String(firstName).trim(),
      String(lastName).trim(),
      normalizedEmail,
      normalizedPhone,
      passwordHash,
      studentId ? String(studentId).trim() : null,
      String(university || 'دانشگاه').trim(),
      String(major || 'نامشخص').trim(),
      String(degree || 'کارشناسی'),
      parseSafeSemester(semester, 1),
      String(avatarColor || 'indigo'),
      cleanGender,
      createdAt
    );

    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    const token = signToken(id);
    return res.status(201).json({ token, user: mapUserRow(row) });
  } catch (err) {
    console.error('signup error:', err);
    return res.status(500).json({ error: 'خطای سرور در ثبت‌نام.' });
  }
});

app.post('/api/auth/signin', rateLimit(authRateLimiter), async (req, res) => {
  try {
    const { identifier, password } = req.body || {};
    if (!identifier?.trim() || !password) {
      return res.status(400).json({ error: 'ایمیل یا موبایل و رمز عبور الزامی است.' });
    }

    const clean = String(identifier).trim();
    const normalizedPhoneLookup = normalizeDigits(clean);
    const row = db
      .prepare('SELECT * FROM users WHERE lower(email) = ? OR phone = ?')
      .get(clean.toLowerCase(), normalizedPhoneLookup);

    if (!row) {
      return res.status(401).json({ error: 'حساب کاربری با این مشخصات یافت نشد.' });
    }

    const valid = await bcrypt.compare(String(password), row.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'رمز عبور وارد شده نادرست است.' });
    }

    const token = signToken(row.id);
    return res.json({ token, user: mapUserRow(row) });
  } catch (err) {
    console.error('signin error:', err);
    return res.status(500).json({ error: 'خطای سرور در ورود.' });
  }
});

app.get('/api/auth/me', authMiddleware, (req, res) => {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId);
  if (!row) {
    return res.status(404).json({ error: 'کاربر یافت نشد.' });
  }
  return res.json({ user: mapUserRow(row) });
});

app.put('/api/auth/profile', authMiddleware, (req, res) => {
  try {
    const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId);
    if (!existing) {
      return res.status(404).json({ error: 'کاربر یافت نشد.' });
    }

    const {
      firstName,
      lastName,
      phone,
      studentId,
      university,
      major,
      degree,
      semester,
      avatarColor,
      gender,
      bio,
    } = req.body || {};

    const cleanFirstName =
      firstName !== undefined ? String(firstName).trim() : existing.first_name;
    const cleanLastName =
      lastName !== undefined ? String(lastName).trim() : existing.last_name;
    const cleanPhone =
      phone !== undefined ? normalizeDigits(phone).trim() : existing.phone;

    if (!cleanFirstName || !cleanLastName) {
      return res.status(400).json({ error: 'نام و نام خانوادگی الزامی است.' });
    }
    if (!cleanPhone) {
      return res.status(400).json({ error: 'شماره موبایل الزامی است.' });
    }

    const dup = db
      .prepare('SELECT id FROM users WHERE phone = ? AND id != ?')
      .get(cleanPhone, req.userId);
    if (dup) {
      return res.status(409).json({
        error: 'این شماره موبایل برای حساب دیگری ثبت شده است.',
      });
    }

    const nextGender =
      gender !== undefined
        ? gender === 'male' || gender === 'female'
          ? gender
          : null
        : existing.gender;

    db.prepare(
      `UPDATE users SET
        first_name = ?, last_name = ?, phone = ?, student_id = ?,
        university = ?, major = ?, degree = ?, semester = ?,
        avatar_color = ?, gender = ?, bio = ?
      WHERE id = ?`
    ).run(
      cleanFirstName,
      cleanLastName,
      cleanPhone,
      studentId !== undefined ? (studentId ? String(studentId).trim() : null) : existing.student_id,
      university !== undefined ? String(university).trim() : existing.university,
      major !== undefined ? String(major).trim() : existing.major,
      String(degree !== undefined ? String(degree || 'کارشناسی') : existing.degree),
      semester !== undefined ? parseSafeSemester(semester, existing.semester) : existing.semester,
      String(avatarColor !== undefined ? String(avatarColor || 'indigo') : existing.avatar_color),
      nextGender,
      bio !== undefined ? (bio ? String(bio).trim() : null) : existing.bio,
      req.userId
    );

    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId);
    return res.json({ user: mapUserRow(row) });
  } catch (err) {
    console.error('profile update error:', err);
    return res.status(500).json({ error: 'خطا در بروزرسانی پروفایل.' });
  }
});

app.put('/api/auth/password', authMiddleware, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword || String(newPassword).length < 6) {
      return res.status(400).json({ error: 'رمز عبور جدید باید حداقل ۶ کاراکتر باشد.' });
    }

    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.userId);
    if (!row) return res.status(404).json({ error: 'کاربر یافت نشد.' });

    const ok = await bcrypt.compare(String(currentPassword), row.password_hash);
    if (!ok) {
      return res.status(400).json({ error: 'رمز عبور فعلی اشتباه است.' });
    }

    const nextHash = await bcrypt.hash(String(newPassword), 10);
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(nextHash, req.userId);
    return res.json({ ok: true });
  } catch (err) {
    console.error('password error:', err);
    return res.status(500).json({ error: 'خطا در تغییر رمز عبور.' });
  }
});

// ================= OAUTH (GOOGLE & GITHUB) =================

const OAUTH_TICKETS = new Map();
const OAUTH_TICKET_TTL_MS = 2 * 60 * 1000;

function getOAuthConfig(provider) {
  if (provider === 'google') {
    const clientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
    const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || '').trim();
    return clientId && clientSecret ? { clientId, clientSecret } : null;
  }
  if (provider === 'github') {
    const clientId = (process.env.GITHUB_CLIENT_ID || '').trim();
    const clientSecret = (process.env.GITHUB_CLIENT_SECRET || '').trim();
    return clientId && clientSecret ? { clientId, clientSecret } : null;
  }
  return null;
}

function resolveRequestOrigin(req) {
  const configured = (process.env.OAUTH_PUBLIC_URL || '').trim().replace(/\/+$/, '');
  if (configured) return configured;
  let protoHeader = String(req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0].trim();
  const cfVisitor = String(req.headers['cf-visitor'] || '');
  if (cfVisitor.includes('"https"')) {
    protoHeader = 'https';
  }
  const hostHeader = String(req.headers['x-forwarded-host'] || req.get('host') || `localhost:${PORT}`).split(',')[0].trim();
  const isLocalHost = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(hostHeader);
  if (!isLocalHost && protoHeader === 'http') {
    protoHeader = 'https';
  }
  return `${protoHeader}://${hostHeader}`;
}

function isAllowedWebReturnOrigin(candidateOrigin, fallbackOrigin) {
  return checkAllowedWebReturnOrigin(candidateOrigin, fallbackOrigin, {
    isProduction,
    corsOrigin: CORS_ORIGIN,
    publicUrl: process.env.OAUTH_PUBLIC_URL || '',
    capacitorOrigins: CAPACITOR_ORIGINS,
  });
}

function normalizeClientReturnOrigin(rawOrigin, fallbackOrigin) {
  if (!rawOrigin) return fallbackOrigin;
  try {
    const parsed = new URL(String(rawOrigin));
    if (parsed.protocol === 'ir.nonnoqteh.planerjo:' && parsed.hostname === 'oauth') {
      return 'ir.nonnoqteh.planerjo://oauth';
    }
    if (['http:', 'https:', 'capacitor:'].includes(parsed.protocol)) {
      if (isAllowedWebReturnOrigin(parsed.origin, fallbackOrigin)) {
        return parsed.origin;
      }
    }
  } catch {
    // ignore invalid origin
  }
  return fallbackOrigin;
}

function buildOAuthTicketRedirectUrl(returnOrigin, ticket) {
  try {
    const url = new URL(returnOrigin);
    url.searchParams.set('oauth_ticket', ticket);
    return url.toString();
  } catch {
    const sep = returnOrigin.includes('?') ? '&' : '?';
    return `${returnOrigin}${sep}oauth_ticket=${encodeURIComponent(ticket)}`;
  }
}

function splitDisplayName(fullName, fallbackHandle = '') {
  const clean = String(fullName || '').trim();
  if (!clean) {
    return {
      firstName: String(fallbackHandle || 'دانشجو').trim() || 'دانشجو',
      lastName: 'پلنرجو',
    };
  }
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) {
    return { firstName: parts[0], lastName: '' };
  }
  return { firstName: parts[0], lastName: parts.slice(1).join(' ') };
}

function storeOAuthTicket(payload) {
  const now = Date.now();
  for (const [key, entry] of OAUTH_TICKETS.entries()) {
    if (entry.expiresAt <= now) OAUTH_TICKETS.delete(key);
  }
  const ticket = crypto.randomBytes(24).toString('base64url');
  OAUTH_TICKETS.set(ticket, { payload, expiresAt: now + OAUTH_TICKET_TTL_MS });
  return ticket;
}

function buildAndroidIntentRedirectUrl(ticket) {
  return `intent://oauth?oauth_ticket=${encodeURIComponent(ticket)}#Intent;scheme=ir.nonnoqteh.planerjo;package=ir.nonnoqteh.planerjo;end`;
}

function renderAndroidOAuthReturnHtml({ ticket, isError = false, errorMessage = '' }) {
  const schemeUrl = buildOAuthTicketRedirectUrl('ir.nonnoqteh.planerjo://oauth', ticket);
  const intentUrl = buildAndroidIntentRedirectUrl(ticket);
  const safeError = escapeHtml(errorMessage);

  return `<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>بازگشت به PlanerJo</title>
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0;
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #0B0B0B;
    color: #FFFFFF;
    font-family: Tahoma, system-ui, -apple-system, sans-serif;
    padding: 20px;
  }
  .card {
    width: 100%;
    max-width: 390px;
    background: #1A1A1A;
    border: 1px solid rgba(255, 255, 255, 0.12);
    border-radius: 24px;
    padding: 28px 22px;
    text-align: center;
    box-shadow: 0 20px 50px rgba(0, 0, 0, 0.45);
  }
  .badge {
    width: 56px;
    height: 56px;
    margin: 0 auto 14px;
    border-radius: 16px;
    background: #0B0B0B;
    border: 1px solid rgba(255, 255, 255, 0.16);
    display: grid;
    place-items: center;
    font-size: 26px;
    font-weight: 800;
  }
  h1 { margin: 0 0 8px; font-size: 17px; color: #FFFFFF; }
  p { margin: 0 0 20px; font-size: 13px; line-height: 1.7; color: #D9D9D9; }
  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    padding: 13px 18px;
    border-radius: 14px;
    background: #FFFFFF;
    color: #0B0B0B;
    text-decoration: none;
    font-weight: 800;
    font-size: 14px;
    margin-bottom: 10px;
  }
  .btn-secondary {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    padding: 10px 16px;
    border-radius: 12px;
    background: transparent;
    border: 1px solid rgba(255, 255, 255, 0.2);
    color: #D9D9D9;
    text-decoration: none;
    font-weight: 700;
    font-size: 12px;
  }
</style>
</head>
<body>
  <div class="card">
    <div class="badge">پ</div>
    <h1>${isError ? 'خطا در احراز هویت' : 'ورود تایید شد'}</h1>
    <p>${isError ? safeError : 'برای تکمیل ثبت‌نام و ورود به حساب، به اپلیکیشن PlanerJo برگردید.'}</p>
    <a id="open-intent" class="btn" href="${intentUrl}">بازگشت به اپلیکیشن PlanerJo</a>
    <a id="open-scheme" class="btn-secondary" href="${schemeUrl}">باز کردن با لینک مستقیم</a>
  </div>
  <script>
  (function () {
    var schemeUrl = ${JSON.stringify(schemeUrl)};
    var intentUrl = ${JSON.stringify(intentUrl)};
    try {
      window.location.href = schemeUrl;
    } catch (e) {}
    setTimeout(function () {
      try {
        if (document.visibilityState === 'visible') {
          window.location.href = intentUrl;
        }
      } catch (e) {}
    }, 350);
  })();
  </script>
</body>
</html>`;
}

function renderOAuthCallbackHtml({ payload, targetOrigin, ticket }) {
  const serializedPayload = JSON.stringify({ source: 'planerjo-oauth', payload }).replace(/</g, '\\u003c');
  const serializedOrigin = JSON.stringify(targetOrigin);
  const redirectUrl = JSON.stringify(buildOAuthTicketRedirectUrl(targetOrigin, ticket));

  return `<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<title>PlanerJo OAuth</title>
<style>
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #0B0B0B; color: #FFFFFF; font-family: Tahoma, system-ui, sans-serif; text-align: center; padding: 24px; }
  p { color: #D9D9D9; font-size: 14px; }
</style>
</head>
<body>
<div>
  <p>در حال انتقال به PlanerJo...</p>
</div>
<script>
(function () {
  var message = ${serializedPayload};
  var targetOrigin = ${serializedOrigin};
  var fallbackUrl = ${redirectUrl};
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      var bc = new BroadcastChannel('planerjo-oauth');
      bc.postMessage(message);
      bc.close();
    }
  } catch (e) {}
  try {
    if (window.opener && !window.opener.closed) {
      window.opener.postMessage(message, targetOrigin);
      window.close();
      setTimeout(function () { window.location.replace(fallbackUrl); }, 400);
      return;
    }
  } catch (e) {}
  window.location.replace(fallbackUrl);
})();
</script>
</body>
</html>`;
}

app.get('/api/auth/oauth/providers', (_req, res) => {
  return res.json({
    google: Boolean(getOAuthConfig('google')),
    github: Boolean(getOAuthConfig('github')),
  });
});

app.get('/api/auth/oauth/:provider/start', (req, res) => {
  const provider = String(req.params.provider || '').toLowerCase();
  if (provider !== 'google' && provider !== 'github') {
    return res.status(400).json({ error: 'ارائه‌دهنده ورود پشتیبانی نمی‌شود.' });
  }

  const cfg = getOAuthConfig(provider);
  if (!cfg) {
    return res.status(503).json({
      error:
        provider === 'google'
          ? 'کلیدهای ورود با گوگل (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET) هنوز روی سرور تنظیم نشده‌اند.'
          : 'کلیدهای ورود با گیت‌هاب (GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET) هنوز روی سرور تنظیم نشده‌اند.',
    });
  }

  const serverOrigin = resolveRequestOrigin(req);
  const returnOrigin = normalizeClientReturnOrigin(req.query.returnOrigin, serverOrigin);
  const redirectUri = `${serverOrigin}/api/auth/oauth/${provider}/callback`;
  const wantsJson = String(req.query.format || '') === 'json';
  const usePopup = String(req.query.popup || '') === '1';

  const state = jwt.sign(
    {
      purpose: 'oauth-state',
      provider,
      nonce: crypto.randomBytes(12).toString('hex'),
      returnOrigin,
      serverOrigin,
      popup: usePopup,
    },
    JWT_SECRET,
    { expiresIn: '10m' }
  );

  let authUrl;
  if (provider === 'google') {
    authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    authUrl.searchParams.set('client_id', cfg.clientId);
    authUrl.searchParams.set('redirect_uri', redirectUri);
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('scope', 'openid email profile');
    authUrl.searchParams.set('state', state);
    authUrl.searchParams.set('prompt', 'select_account');
  } else {
    authUrl = new URL('https://github.com/login/oauth/authorize');
    authUrl.searchParams.set('client_id', cfg.clientId);
    authUrl.searchParams.set('redirect_uri', redirectUri);
    authUrl.searchParams.set('scope', 'read:user user:email');
    authUrl.searchParams.set('state', state);
  }

  if (wantsJson) {
    return res.json({ url: authUrl.toString() });
  }
  return res.redirect(authUrl.toString());
});

app.get('/api/auth/oauth/:provider/callback', async (req, res) => {
  const provider = String(req.params.provider || '').toLowerCase();
  const cfg = getOAuthConfig(provider);
  const fallbackOrigin = resolveRequestOrigin(req);
  let usePopup = false;
  let stateOrigin = fallbackOrigin;

  const { code, state, error: oauthErr } = req.query;
  let decodedState = null;
  if (state) {
    try {
      const verified = jwt.verify(String(state), JWT_SECRET);
      if (verified?.purpose === 'oauth-state' && verified?.provider === provider) {
        decodedState = verified;
        usePopup = Boolean(verified.popup);
        const sOrigin = verified.serverOrigin || fallbackOrigin;
        stateOrigin = normalizeClientReturnOrigin(verified.returnOrigin, sOrigin);
      }
    } catch {
      decodedState = null;
    }
  }

  const sendResult = (payload, returnOrigin = stateOrigin) => {
    const ticket = storeOAuthTicket(payload);
    if (String(returnOrigin).startsWith('ir.nonnoqteh.planerjo://')) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      return res.send(
        renderAndroidOAuthReturnHtml({
          ticket,
          isError: payload?.status === 'error',
          errorMessage: payload?.error,
        })
      );
    }
    if (!usePopup) {
      return res.redirect(buildOAuthTicketRedirectUrl(returnOrigin, ticket));
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.send(renderOAuthCallbackHtml({ payload, targetOrigin: returnOrigin, ticket }));
  };

  if ((provider !== 'google' && provider !== 'github') || !cfg) {
    return sendResult({ status: 'error', error: 'پیکربندی ورود خارجی کامل نیست.' });
  }

  if (oauthErr) {
    return sendResult({ status: 'error', error: 'ورود توسط کاربر لغو شد یا با خطا مواجه گردید.' });
  }
  if (!code || !state) {
    return sendResult({ status: 'error', error: 'پارامترهای بازگشت احراز هویت ناقص هستند.' });
  }
  if (!decodedState) {
    return sendResult({ status: 'error', error: 'توکن امنیتی نشست نامعتبر یا منقضی است.' });
  }

  const serverOrigin = decodedState.serverOrigin || fallbackOrigin;
  const returnOrigin = normalizeClientReturnOrigin(decodedState.returnOrigin, serverOrigin);
  const redirectUri = `${serverOrigin}/api/auth/oauth/${provider}/callback`;

  try {
    let providerId = '';
    let email = '';
    let firstName = '';
    let lastName = '';

    if (provider === 'google') {
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code: String(code),
          client_id: cfg.clientId,
          client_secret: cfg.clientSecret,
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
        }),
      });
      const tokenData = await tokenRes.json();
      if (!tokenRes.ok || !tokenData.access_token) {
        return sendResult(
          { status: 'error', error: 'دریافت توکن دسترسی از گوگل ناموفق بود.' },
          returnOrigin
        );
      }

      const profileRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      });
      const profile = await profileRes.json();
      if (!profileRes.ok || !profile.sub || !profile.email) {
        return sendResult(
          { status: 'error', error: 'اطلاعات حساب گوگل به‌درستی دریافت نشد.' },
          returnOrigin
        );
      }
      providerId = String(profile.sub);
      const emailVerified = profile.email_verified !== false;
      email = String(profile.email).trim().toLowerCase();
      const split = splitDisplayName(profile.name, email.split('@')[0]);
      firstName = String(profile.given_name || split.firstName || '').trim();
      lastName = String(profile.family_name || split.lastName || '').trim();

      let existing = db
        .prepare('SELECT * FROM users WHERE oauth_provider = ? AND oauth_id = ?')
        .get(provider, providerId);

      if (!existing && email && emailVerified) {
        existing = db.prepare('SELECT * FROM users WHERE lower(email) = ?').get(email);
        if (existing && (!existing.oauth_provider || existing.oauth_provider === provider)) {
          db.prepare('UPDATE users SET oauth_provider = ?, oauth_id = ? WHERE id = ?').run(
            provider,
            providerId,
            existing.id
          );
          existing = db.prepare('SELECT * FROM users WHERE id = ?').get(existing.id);
        }
      }

      if (existing) {
        const token = signToken(existing.id);
        return sendResult(
          { status: 'authenticated', token, user: mapUserRow(existing) },
          returnOrigin
        );
      }
    } else {
      const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          client_id: cfg.clientId,
          client_secret: cfg.clientSecret,
          code: String(code),
          redirect_uri: redirectUri,
        }),
      });
      const tokenData = await tokenRes.json();
      if (!tokenRes.ok || !tokenData.access_token) {
        return sendResult(
          { status: 'error', error: 'دریافت توکن دسترسی از گیت‌هاب ناموفق بود.' },
          returnOrigin
        );
      }

      const ghHeaders = {
        Authorization: `Bearer ${tokenData.access_token}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'Planerjo-OAuth',
      };
      const userRes = await fetch('https://api.github.com/user', { headers: ghHeaders });
      const ghUser = await userRes.json();
      if (!userRes.ok || !ghUser?.id) {
        return sendResult(
          { status: 'error', error: 'اطلاعات پروفایل گیت‌هاب دریافت نشد.' },
          returnOrigin
        );
      }

      providerId = String(ghUser.id);
      let emailVerified = false;
      email = '';
      const emailsRes = await fetch('https://api.github.com/user/emails', { headers: ghHeaders });
      if (emailsRes.ok) {
        const emailsList = await emailsRes.json();
        if (Array.isArray(emailsList)) {
          const verifiedPreferred =
            emailsList.find((e) => e.primary && e.verified) ||
            emailsList.find((e) => e.verified);
          if (verifiedPreferred?.email) {
            email = String(verifiedPreferred.email).trim().toLowerCase();
            emailVerified = true;
          } else if (emailsList[0]?.email) {
            email = String(emailsList[0].email).trim().toLowerCase();
          }
        }
      }
      if (!email && ghUser.email) {
        email = String(ghUser.email).trim().toLowerCase();
      }

      const split = splitDisplayName(ghUser.name, ghUser.login);
      firstName = split.firstName;
      lastName = split.lastName;

      let existing = db
        .prepare('SELECT * FROM users WHERE oauth_provider = ? AND oauth_id = ?')
        .get(provider, providerId);

      if (!existing && email && emailVerified) {
        existing = db.prepare('SELECT * FROM users WHERE lower(email) = ?').get(email);
        if (existing && (!existing.oauth_provider || existing.oauth_provider === provider)) {
          db.prepare('UPDATE users SET oauth_provider = ?, oauth_id = ? WHERE id = ?').run(
            provider,
            providerId,
            existing.id
          );
          existing = db.prepare('SELECT * FROM users WHERE id = ?').get(existing.id);
        }
      }

      if (existing) {
        const token = signToken(existing.id);
        return sendResult(
          { status: 'authenticated', token, user: mapUserRow(existing) },
          returnOrigin
        );
      }
    }

    // New user -> generate short-lived onboarding token so user completes student registration
    const pendingToken = jwt.sign(
      {
        purpose: 'oauth-onboarding',
        provider,
        providerId,
        email,
        firstName,
        lastName,
      },
      JWT_SECRET,
      { expiresIn: '20m' }
    );

    return sendResult(
      {
        status: 'needs_completion',
        pendingToken,
        profile: { provider, email, firstName, lastName },
      },
      returnOrigin
    );
  } catch (err) {
    console.error('OAuth callback error:', err);
    return sendResult(
      { status: 'error', error: 'خطا در ارتباط با سرویس ورود خارجی.' },
      returnOrigin
    );
  }
});

app.post('/api/auth/oauth/ticket', rateLimit(ticketRateLimiter), (req, res) => {
  const ticket = String(req.body?.ticket || '').trim();
  if (!ticket) {
    return res.status(400).json({ error: 'کد انتقال یافت نشد.' });
  }
  const entry = OAUTH_TICKETS.get(ticket);
  OAUTH_TICKETS.delete(ticket);
  if (!entry || entry.expiresAt <= Date.now()) {
    return res.status(404).json({ error: 'نشست انتقال منقضی شده است. دوباره تلاش کنید.' });
  }
  return res.json(entry.payload);
});

app.post('/api/auth/oauth/complete', async (req, res) => {
  try {
    const {
      pendingToken,
      firstName,
      lastName,
      email: submittedEmail,
      phone,
      studentId,
      university,
      major,
      degree,
      semester,
      avatarColor,
      gender,
    } = req.body || {};

    if (!pendingToken) {
      return res.status(400).json({ error: 'توکن تکمیل ثبت‌نام یافت نشد.' });
    }

    let decoded;
    try {
      decoded = jwt.verify(String(pendingToken), JWT_SECRET);
      if (decoded?.purpose !== 'oauth-onboarding' || !decoded?.provider || !decoded?.providerId) {
        throw new Error('invalid token');
      }
    } catch {
      return res.status(401).json({
        error: 'مهلت تکمیل ثبت‌نام به پایان رسید. لطفاً دوباره با گوگل یا گیت‌هاب وارد شوید.',
      });
    }

    const cleanFirstName = String(firstName || decoded.firstName || '').trim();
    const cleanLastName = String(lastName || decoded.lastName || '').trim();
    const cleanEmail = String(decoded.email || submittedEmail || '')
      .trim()
      .toLowerCase();
    const cleanPhone = normalizeDigits(phone).trim();

    if (!cleanFirstName || !cleanLastName || !cleanEmail || !cleanPhone) {
      return res.status(400).json({ error: 'نام، نام خانوادگی، ایمیل و شماره موبایل الزامی هستند.' });
    }

    // Re-check if already registered under this OAuth account
    const alreadyOAuth = db
      .prepare('SELECT * FROM users WHERE oauth_provider = ? AND oauth_id = ?')
      .get(decoded.provider, decoded.providerId);
    if (alreadyOAuth) {
      const token = signToken(alreadyOAuth.id);
      return res.json({ token, user: mapUserRow(alreadyOAuth) });
    }

    const existingConflict = db
      .prepare('SELECT id FROM users WHERE lower(email) = ? OR phone = ?')
      .get(cleanEmail, cleanPhone);
    if (existingConflict) {
      return res.status(409).json({
        error: 'کاربری با این ایمیل یا شماره موبایل قبلاً ثبت‌نام کرده است.',
      });
    }

    const id = `stu_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const randomPass = crypto.randomBytes(24).toString('hex');
    const passwordHash = await bcrypt.hash(randomPass, 10);
    const createdAt = new Date().toISOString();
    const cleanGender = gender === 'male' || gender === 'female' ? gender : null;

    db.prepare(
      `INSERT INTO users (
        id, first_name, last_name, email, phone, password_hash,
        student_id, university, major, degree, semester, avatar_color, gender,
        oauth_provider, oauth_id, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      cleanFirstName,
      cleanLastName,
      cleanEmail,
      cleanPhone,
      passwordHash,
      studentId ? String(studentId).trim() : null,
      String(university || 'دانشگاه').trim(),
      String(major || 'نامشخص').trim(),
      String(degree || 'کارشناسی'),
      parseSafeSemester(semester, 1),
      String(avatarColor || 'indigo'),
      cleanGender,
      decoded.provider,
      decoded.providerId,
      createdAt
    );

    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    const token = signToken(id);
    return res.status(201).json({ token, user: mapUserRow(row) });
  } catch (err) {
    console.error('OAuth complete error:', err);
    return res.status(500).json({ error: 'خطای سرور در تکمیل ثبت‌نام.' });
  }
});

// ================= SYNC =================

function parseSubtasksJson(raw) {
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

app.get('/api/sync', authMiddleware, (req, res) => {
  const userId = req.userId;

  const courses = db
    .prepare('SELECT * FROM courses WHERE user_id = ?')
    .all(userId)
    .map((r) => ({
      id: r.id,
      name: r.name,
      professor: r.professor || undefined,
      location: r.location || undefined,
      units: r.units ?? undefined,
      color: r.color,
      absences: r.absences ?? 0,
      maxAbsences: r.max_absences ?? 3,
      targetGrade: r.target_grade ?? undefined,
      notes: r.notes || undefined,
      link: r.link || undefined,
    }));

  const blocks = db
    .prepare('SELECT * FROM timetable_blocks WHERE user_id = ?')
    .all(userId)
    .map((r) => ({
      id: r.id,
      day: r.day,
      startMinutes: r.start_minutes,
      endMinutes: r.end_minutes,
      title: r.title,
      category: r.category,
      courseId: r.course_id || undefined,
      taskId: r.task_id || undefined,
      location: r.location || undefined,
      notes: r.notes || undefined,
      reminderEnabled: r.reminder_enabled !== 0,
      isRecurringWeekly: r.is_recurring_weekly !== 0,
    }));

  const tasks = db
    .prepare('SELECT * FROM tasks WHERE user_id = ?')
    .all(userId)
    .map((r) => ({
      id: r.id,
      title: r.title,
      description: r.description || undefined,
      courseId: r.course_id || undefined,
      priority: r.priority,
      dueDate: r.due_date,
      dueTime: r.due_time || undefined,
      reminderEnabled: Boolean(r.reminder_enabled),
      reminderMinutesBefore: r.reminder_minutes_before,
      reminderFired: Boolean(r.reminder_fired),
      recurrence: r.recurrence || 'none',
      subtasks: parseSubtasksJson(r.subtasks_json),
      completed: Boolean(r.completed),
      completedAt: r.completed_at || undefined,
      createdAt: r.created_at,
    }));

  const exams = db
    .prepare('SELECT * FROM exams WHERE user_id = ?')
    .all(userId)
    .map((r) => ({
      id: r.id,
      title: r.title,
      courseId: r.course_id || undefined,
      examDate: r.exam_date,
      examTime: r.exam_time || undefined,
      location: r.location || undefined,
    }));

  const sessions = db
    .prepare('SELECT * FROM study_sessions WHERE user_id = ?')
    .all(userId)
    .map((r) => ({
      id: r.id,
      durationMinutes: r.duration_minutes,
      courseId: r.course_id || undefined,
      taskId: r.task_id || undefined,
      completedAt: r.completed_at,
    }));

  res.json({ courses, blocks, tasks, exams, sessions });
});

function replaceUserRows(table, userId, items, insertFn) {
  const seen = new Set();
  const deduped = [];
  for (const item of items) {
    if (!item || typeof item !== 'object') {
      const err = new Error('INVALID_SYNC_ITEM');
      err.statusCode = 400;
      throw err;
    }
    const id = String(item.id || '').trim();
    if (!id) {
      const err = new Error('MISSING_SYNC_ID');
      err.statusCode = 400;
      throw err;
    }
    if (seen.has(id)) continue;
    seen.add(id);
    deduped.push({ ...item, id });
  }

  db.exec('BEGIN');
  try {
    db.prepare(`DELETE FROM ${table} WHERE user_id = ?`).run(userId);
    for (const item of deduped) {
      insertFn(item);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

function handleSyncPut(req, res, fn) {
  if (!Array.isArray(req.body?.items)) {
    return res.status(400).json({ error: 'فرمت داده‌های همگام‌سازی نامعتبر است.' });
  }
  try {
    fn(req.body.items);
    return res.json({ ok: true });
  } catch (err) {
    if (err?.statusCode === 400) {
      return res.status(400).json({ error: 'برخی آیتم‌های همگام‌سازی ساختار معتبر ندارند.' });
    }
    console.error('sync error:', err);
    return res.status(500).json({ error: 'خطا در همگام‌سازی داده‌ها.' });
  }
}

app.put('/api/sync/courses', authMiddleware, (req, res) =>
  handleSyncPut(req, res, (items) => {
    const stmt = db.prepare(
      `INSERT INTO courses (
        id, user_id, name, professor, location, units, color,
        absences, max_absences, target_grade, notes, link
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    replaceUserRows('courses', req.userId, items, (c) => {
      if (!String(c.name || '').trim()) {
        const err = new Error('INVALID_COURSE');
        err.statusCode = 400;
        throw err;
      }
      stmt.run(
        c.id,
        req.userId,
        String(c.name).trim(),
        c.professor ?? null,
        c.location ?? null,
        c.units ?? null,
        String(c.color || 'slate'),
        Number.isFinite(Number(c.absences)) ? Number(c.absences) : 0,
        Number.isFinite(Number(c.maxAbsences)) ? Number(c.maxAbsences) : 3,
        c.targetGrade ?? null,
        c.notes ?? null,
        c.link ?? null
      );
    });
  })
);

app.put('/api/sync/blocks', authMiddleware, (req, res) =>
  handleSyncPut(req, res, (items) => {
    const stmt = db.prepare(
      `INSERT INTO timetable_blocks (
        id, user_id, day, start_minutes, end_minutes, title,
        category, course_id, task_id, location, notes, reminder_enabled, is_recurring_weekly
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    replaceUserRows('timetable_blocks', req.userId, items, (b) => {
      const startMins = Number.isFinite(Number(b.startMinutes)) ? Number(b.startMinutes) : 480;
      const endMins = Number.isFinite(Number(b.endMinutes)) ? Number(b.endMinutes) : 540;
      if (
        !String(b.day || '').trim() ||
        !String(b.title || '').trim() ||
        startMins < 0 ||
        endMins > 1440 ||
        startMins >= endMins
      ) {
        const err = new Error('INVALID_BLOCK');
        err.statusCode = 400;
        throw err;
      }
      stmt.run(
        b.id,
        req.userId,
        String(b.day),
        startMins,
        endMins,
        String(b.title).trim(),
        String(b.category || 'class'),
        b.courseId ?? null,
        b.taskId ?? null,
        b.location ?? null,
        b.notes ?? null,
        b.reminderEnabled === false ? 0 : 1,
        b.isRecurringWeekly === false ? 0 : 1
      );
    });
  })
);

app.put('/api/sync/tasks', authMiddleware, (req, res) =>
  handleSyncPut(req, res, (items) => {
    const stmt = db.prepare(
      `INSERT INTO tasks (
        id, user_id, title, description, course_id, priority, due_date, due_time,
        reminder_enabled, reminder_minutes_before, reminder_fired, recurrence,
        subtasks_json, completed, completed_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    replaceUserRows('tasks', req.userId, items, (t) => {
      if (!String(t.title || '').trim()) {
        const err = new Error('INVALID_TASK');
        err.statusCode = 400;
        throw err;
      }
      stmt.run(
        t.id,
        req.userId,
        String(t.title).trim(),
        t.description ?? null,
        t.courseId ?? null,
        t.priority || 'medium',
        t.dueDate ?? '',
        t.dueTime ?? null,
        t.reminderEnabled ? 1 : 0,
        Number.isFinite(Number(t.reminderMinutesBefore)) ? Number(t.reminderMinutesBefore) : 10,
        t.reminderFired ? 1 : 0,
        t.recurrence ?? 'none',
        t.subtasks ? JSON.stringify(t.subtasks) : null,
        t.completed ? 1 : 0,
        t.completedAt ?? null,
        t.createdAt || new Date().toISOString()
      );
    });
  })
);

app.put('/api/sync/exams', authMiddleware, (req, res) =>
  handleSyncPut(req, res, (items) => {
    const stmt = db.prepare(
      `INSERT INTO exams (
        id, user_id, title, course_id, exam_date, exam_time, location
      ) VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    replaceUserRows('exams', req.userId, items, (e) => {
      if (!String(e.title || '').trim() || !String(e.examDate || '').trim()) {
        const err = new Error('INVALID_EXAM');
        err.statusCode = 400;
        throw err;
      }
      stmt.run(
        e.id,
        req.userId,
        String(e.title).trim(),
        e.courseId ?? null,
        String(e.examDate),
        e.examTime ?? null,
        e.location ?? null
      );
    });
  })
);

app.put('/api/sync/sessions', authMiddleware, (req, res) =>
  handleSyncPut(req, res, (items) => {
    const stmt = db.prepare(
      `INSERT INTO study_sessions (
        id, user_id, duration_minutes, course_id, task_id, completed_at
      ) VALUES (?, ?, ?, ?, ?, ?)`
    );
    replaceUserRows('study_sessions', req.userId, items, (s) => {
      const dur = Number(s.durationMinutes);
      if (!Number.isFinite(dur) || dur <= 0 || !String(s.completedAt || '').trim()) {
        const err = new Error('INVALID_SESSION');
        err.statusCode = 400;
        throw err;
      }
      stmt.run(
        s.id,
        req.userId,
        Math.trunc(dur),
        s.courseId ?? null,
        s.taskId ?? null,
        String(s.completedAt)
      );
    });
  })
);

// ================= PUBLIC ANNOUNCEMENTS =================

app.get('/api/announcements', (_req, res) => {
  const rows = db
    .prepare(
      'SELECT id, title, message, type, created_at FROM announcements WHERE is_active = 1 ORDER BY created_at DESC LIMIT 5'
    )
    .all();
  return res.json({
    announcements: rows.map((r) => ({
      id: r.id,
      title: r.title,
      message: r.message,
      type: r.type,
      createdAt: r.created_at,
    })),
  });
});

// ================= ADMIN PANEL RBAC API =================

const ALL_ADMIN_PERMISSIONS = [
  'view_stats',
  'view_users',
  'manage_users',
  'delete_users',
  'manage_announcements',
  'view_logs',
];

function logAdminAction(adminName, action, target = null) {
  try {
    db.prepare(
      'INSERT INTO audit_logs (id, admin_name, action, target, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(
      `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      adminName,
      action,
      target,
      new Date().toISOString()
    );
  } catch {
    // Ignore logging failures
  }
}

function adminMiddleware(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: 'احراز هویت مدیر انجام نشده است.' });
  }
  const decoded = verifyAdminToken(token, JWT_SECRET);
  if (!decoded) {
    return res.status(401).json({ error: 'نشست مدیر منقضی شده است.' });
  }
  if (decoded.role === 'super_admin') {
    req.admin = {
      id: 'super_admin',
      name: 'ادمین اصلی',
      username: ADMIN_USERNAME,
      role: 'super_admin',
      permissions: ALL_ADMIN_PERMISSIONS,
    };
    return next();
  }

  if (decoded.role === 'admin' && decoded.adminId) {
    const row = db
      .prepare('SELECT * FROM admins WHERE id = ?')
      .get(decoded.adminId);
    if (!row || !row.is_active) {
      return res.status(403).json({ error: 'حساب مدیریت شما غیرفعال یا برکنار شده است.' });
    }
    req.admin = {
      id: row.id,
      name: row.name,
      username: row.username,
      role: 'admin',
      permissions: safeParseJsonArray(row.permissions_json),
    };
    return next();
  }

  return res.status(403).json({ error: 'دسترسی غیرمجاز.' });
}

function requirePermission(perm) {
  return (req, res, next) => {
    if (
      req.admin?.role === 'super_admin' ||
      req.admin?.permissions?.includes(perm)
    ) {
      return next();
    }
    return res.status(403).json({ error: 'شما مجوز دسترسی به این بخش را ندارید.' });
  };
}

function requireSuperAdmin(req, res, next) {
  if (req.admin?.role === 'super_admin') {
    return next();
  }
  return res.status(403).json({ error: 'این بخش فقط مخصوص ادمین اصلی است.' });
}

app.post('/api/admin/login', rateLimit(adminRateLimiter), async (req, res) => {
  try {
    const { username, password } = req.body || {};
    const cleanUser = String(username || '').trim().toLowerCase();

    if (!cleanUser || !password) {
      return res.status(400).json({ error: 'نام کاربری و رمز عبور الزامی است.' });
    }

    // Super Admin login
    if (cleanUser === ADMIN_USERNAME) {
      if (!timingSafeStringEqual(String(password), ADMIN_PASSWORD)) {
        return res.status(401).json({ error: 'نام کاربری یا رمز عبور ادمین اصلی اشتباه است.' });
      }
      const adminInfo = {
        id: 'super_admin',
        name: 'ادمین اصلی',
        username: ADMIN_USERNAME,
        role: 'super_admin',
        permissions: ALL_ADMIN_PERMISSIONS,
      };
      const token = signAdminToken({ role: 'super_admin' }, JWT_SECRET);
      logAdminAction('ادمین اصلی', 'ورود به پنل مدیریت');
      return res.json({ token, admin: adminInfo });
    }

    // Sub-admin login
    const row = db
      .prepare('SELECT * FROM admins WHERE lower(username) = ?')
      .get(cleanUser);
    if (!row) {
      return res.status(401).json({ error: 'نام کاربری یا رمز عبور اشتباه است.' });
    }
    if (!row.is_active) {
      return res.status(403).json({ error: 'این حساب مدیریت غیرفعال شده است.' });
    }
    const ok = await bcrypt.compare(String(password), row.password_hash);
    if (!ok) {
      return res.status(401).json({ error: 'نام کاربری یا رمز عبور اشتباه است.' });
    }

    const adminInfo = {
      id: row.id,
      name: row.name,
      username: row.username,
      role: 'admin',
      permissions: safeParseJsonArray(row.permissions_json),
    };
    const token = signAdminToken({ role: 'admin', adminId: row.id }, JWT_SECRET);
    logAdminAction(row.name, 'ورود به پنل مدیریت');
    return res.json({ token, admin: adminInfo });
  } catch (err) {
    console.error('admin login error:', err);
    return res.status(500).json({ error: 'خطای سرور در ورود مدیر.' });
  }
});

app.get('/api/admin/me', adminMiddleware, (req, res) => {
  return res.json({ admin: req.admin });
});

app.get('/api/admin/overview', adminMiddleware, requirePermission('view_stats'), (_req, res) => {
  const usersCount = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
  const coursesCount = db.prepare('SELECT COUNT(*) AS c FROM courses').get().c;
  const blocksCount = db.prepare('SELECT COUNT(*) AS c FROM timetable_blocks').get().c;
  const tasksTotal = db.prepare('SELECT COUNT(*) AS c FROM tasks').get().c;
  const tasksCompleted = db
    .prepare('SELECT COUNT(*) AS c FROM tasks WHERE completed = 1')
    .get().c;
  const examsCount = db.prepare('SELECT COUNT(*) AS c FROM exams').get().c;
  const sessionsCount = db.prepare('SELECT COUNT(*) AS c FROM study_sessions').get().c;

  const topUniversities = db
    .prepare(
      `SELECT university AS name, COUNT(*) AS count
       FROM users GROUP BY university ORDER BY count DESC LIMIT 5`
    )
    .all();

  const topMajors = db
    .prepare(
      `SELECT major AS name, COUNT(*) AS count
       FROM users GROUP BY major ORDER BY count DESC LIMIT 5`
    )
    .all();

  return res.json({
    stats: {
      usersCount,
      coursesCount,
      blocksCount,
      tasksTotal,
      tasksCompleted,
      examsCount,
      sessionsCount,
    },
    topUniversities,
    topMajors,
  });
});

app.get('/api/admin/users', adminMiddleware, requirePermission('view_users'), (_req, res) => {
  const rows = db
    .prepare(
      `SELECT
        u.*,
        (SELECT COUNT(*) FROM courses c WHERE c.user_id = u.id) AS courses_count,
        (SELECT COUNT(*) FROM timetable_blocks b WHERE b.user_id = u.id) AS blocks_count,
        (SELECT COUNT(*) FROM tasks t WHERE t.user_id = u.id) AS tasks_count,
        (SELECT COUNT(*) FROM exams e WHERE e.user_id = u.id) AS exams_count
       FROM users u
       ORDER BY u.created_at DESC`
    )
    .all();

  const users = rows.map((r) => ({
    ...mapUserRow(r),
    coursesCount: r.courses_count,
    blocksCount: r.blocks_count,
    tasksCount: r.tasks_count,
    examsCount: r.exams_count,
  }));

  return res.json({ users });
});

app.get('/api/admin/users/:id/details', adminMiddleware, requirePermission('view_users'), (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!user) return res.status(404).json({ error: 'کاربر یافت نشد.' });

  const courses = db.prepare('SELECT id, name, professor, units, absences, max_absences, target_grade FROM courses WHERE user_id = ?').all(req.params.id);
  const tasks = db.prepare('SELECT id, title, priority, due_date, completed FROM tasks WHERE user_id = ? ORDER BY due_date DESC LIMIT 20').all(req.params.id);
  const exams = db.prepare('SELECT id, title, exam_date, exam_time, location FROM exams WHERE user_id = ? ORDER BY exam_date ASC').all(req.params.id);

  return res.json({ user: mapUserRow(user), courses, tasks, exams });
});

app.put('/api/admin/users/:id', adminMiddleware, requirePermission('manage_users'), (req, res) => {
  try {
    const existing = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'کاربر یافت نشد.' });

    const { firstName, lastName, phone, university, major, degree, semester } = req.body || {};
    const resolvedFirstName = String(firstName ?? existing.first_name).trim();
    const resolvedLastName = String(lastName ?? existing.last_name).trim();
    const resolvedPhone = normalizeDigits(phone ?? existing.phone).trim();

    if (!resolvedFirstName || !resolvedLastName || !resolvedPhone) {
      return res.status(400).json({ error: 'نام، نام خانوادگی و شماره موبایل الزامی است.' });
    }

    const dup = db
      .prepare('SELECT id FROM users WHERE phone = ? AND id != ?')
      .get(resolvedPhone, req.params.id);
    if (dup) {
      return res.status(409).json({ error: 'این شماره موبایل برای کاربر دیگری ثبت شده است.' });
    }

    db.prepare(
      `UPDATE users SET first_name = ?, last_name = ?, phone = ?, university = ?, major = ?, degree = ?, semester = ? WHERE id = ?`
    ).run(
      resolvedFirstName,
      resolvedLastName,
      resolvedPhone,
      String(university ?? existing.university).trim(),
      String(major ?? existing.major).trim(),
      String(degree ?? existing.degree),
      parseSafeSemester(semester ?? existing.semester, existing.semester),
      req.params.id
    );

    logAdminAction(
      req.admin.name,
      'ویرایش اطلاعات دانشجو',
      `${resolvedFirstName} ${resolvedLastName}`
    );
    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
    return res.json({ user: mapUserRow(updated) });
  } catch (err) {
    console.error('admin user update error:', err);
    return res.status(500).json({ error: 'خطا در ویرایش اطلاعات کاربر.' });
  }
});

app.post('/api/admin/users/:id/reset-password', adminMiddleware, requirePermission('manage_users'), async (req, res) => {
  try {
    const { newPassword } = req.body || {};
    if (!newPassword || String(newPassword).length < 6) {
      return res.status(400).json({ error: 'رمز عبور جدید باید حداقل ۶ کاراکتر باشد.' });
    }
    const existing = db.prepare('SELECT first_name, last_name FROM users WHERE id = ?').get(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'کاربر یافت نشد.' });
    }
    const hash = await bcrypt.hash(String(newPassword), 10);
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hash, req.params.id);
    logAdminAction(req.admin.name, 'بازنشانی رمز کاربر', `${existing.first_name} ${existing.last_name}`);
    return res.json({ ok: true });
  } catch (err) {
    console.error('admin reset password error:', err);
    return res.status(500).json({ error: 'خطا در بازنشانی رمز عبور.' });
  }
});

app.delete('/api/admin/users/:id', adminMiddleware, requirePermission('delete_users'), (req, res) => {
  const existing = db.prepare('SELECT first_name, last_name FROM users WHERE id = ?').get(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: 'کاربر یافت نشد.' });
  }
  db.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);
  logAdminAction(req.admin.name, 'حذف حساب دانشجو', `${existing.first_name} ${existing.last_name}`);
  return res.json({ ok: true });
});

// ================= ANNOUNCEMENTS (ADMIN) =================

app.get('/api/admin/announcements', adminMiddleware, requirePermission('manage_announcements'), (_req, res) => {
  const rows = db.prepare('SELECT * FROM announcements ORDER BY created_at DESC').all();
  return res.json({
    announcements: rows.map((r) => ({
      id: r.id,
      title: r.title,
      message: r.message,
      type: r.type,
      isActive: Boolean(r.is_active),
      createdBy: r.created_by,
      createdAt: r.created_at,
    })),
  });
});

app.post('/api/admin/announcements', adminMiddleware, requirePermission('manage_announcements'), (req, res) => {
  const { title, message, type } = req.body || {};
  if (!title?.trim() || !message?.trim()) {
    return res.status(400).json({ error: 'عنوان و متن اطلاعیه الزامی است.' });
  }
  const id = `ann_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  db.prepare(
    'INSERT INTO announcements (id, title, message, type, is_active, created_by, created_at) VALUES (?, ?, ?, ?, 1, ?, ?)'
  ).run(id, title.trim(), message.trim(), type || 'info', req.admin.name, new Date().toISOString());

  logAdminAction(req.admin.name, 'انتشار اطلاعیه سراسری', title.trim());
  return res.status(201).json({ ok: true, id });
});

app.patch('/api/admin/announcements/:id', adminMiddleware, requirePermission('manage_announcements'), (req, res) => {
  const row = db.prepare('SELECT is_active, title FROM announcements WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'اطلاعیه یافت نشد.' });
  const nextActive = row.is_active ? 0 : 1;
  db.prepare('UPDATE announcements SET is_active = ? WHERE id = ?').run(nextActive, req.params.id);
  logAdminAction(req.admin.name, nextActive ? 'فعال‌سازی اطلاعیه' : 'غیرفعال‌سازی اطلاعیه', row.title);
  return res.json({ ok: true });
});

app.delete('/api/admin/announcements/:id', adminMiddleware, requirePermission('manage_announcements'), (req, res) => {
  const row = db.prepare('SELECT title FROM announcements WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'اطلاعیه یافت نشد.' });
  db.prepare('DELETE FROM announcements WHERE id = ?').run(req.params.id);
  logAdminAction(req.admin.name, 'حذف اطلاعیه', row.title);
  return res.json({ ok: true });
});

// ================= SUB-ADMINS MANAGEMENT (SUPER ADMIN ONLY) =================

app.get('/api/admin/admins', adminMiddleware, requireSuperAdmin, (_req, res) => {
  const rows = db.prepare('SELECT * FROM admins ORDER BY created_at DESC').all();
  return res.json({
    admins: rows.map((r) => ({
      id: r.id,
      name: r.name,
      username: r.username,
      role: r.role,
      permissions: safeParseJsonArray(r.permissions_json),
      isActive: Boolean(r.is_active),
      createdAt: r.created_at,
    })),
  });
});

app.post('/api/admin/admins', adminMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const { name, username, password, permissions } = req.body || {};
    const cleanUser = String(username || '').trim().toLowerCase();

    if (!name?.trim() || !cleanUser || !password) {
      return res.status(400).json({ error: 'نام، نام کاربری و رمز عبور الزامی هستند.' });
    }
    if (cleanUser === ADMIN_USERNAME || cleanUser === 'superadmin') {
      return res.status(400).json({ error: 'این نام کاربری برای ادمین اصلی رزرو شده است.' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ error: 'رمز عبور باید حداقل ۶ کاراکتر باشد.' });
    }

    const dup = db.prepare('SELECT id FROM admins WHERE lower(username) = ?').get(cleanUser);
    if (dup) {
      return res.status(409).json({ error: 'این نام کاربری قبلاً ثبت شده است.' });
    }

    const id = `adm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const hash = await bcrypt.hash(String(password), 10);
    const perms = Array.isArray(permissions)
      ? permissions.filter((p) => ALL_ADMIN_PERMISSIONS.includes(p))
      : [];

    db.prepare(
      'INSERT INTO admins (id, name, username, password_hash, role, permissions_json, is_active, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?)'
    ).run(id, name.trim(), cleanUser, hash, 'admin', JSON.stringify(perms), new Date().toISOString());

    logAdminAction('ادمین اصلی', 'انتصاب ادمین جدید', `${name.trim()} (${cleanUser})`);
    return res.status(201).json({ ok: true, id });
  } catch (err) {
    console.error('create sub-admin error:', err);
    return res.status(500).json({ error: 'خطا در ایجاد ادمین جدید.' });
  }
});

app.put('/api/admin/admins/:id', adminMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const row = db.prepare('SELECT * FROM admins WHERE id = ?').get(req.params.id);
    if (!row) return res.status(404).json({ error: 'ادمین یافت نشد.' });

    const { name, permissions, isActive, newPassword } = req.body || {};
    if (newPassword !== undefined && String(newPassword).length > 0 && String(newPassword).length < 6) {
      return res.status(400).json({ error: 'رمز عبور جدید باید حداقل ۶ کاراکتر باشد.' });
    }

    const perms = Array.isArray(permissions)
      ? permissions.filter((p) => ALL_ADMIN_PERMISSIONS.includes(p))
      : safeParseJsonArray(row.permissions_json);
    const nextActive = typeof isActive === 'boolean' ? (isActive ? 1 : 0) : row.is_active;

    db.prepare(
      'UPDATE admins SET name = ?, permissions_json = ?, is_active = ? WHERE id = ?'
    ).run(String(name ?? row.name).trim(), JSON.stringify(perms), nextActive, req.params.id);

    if (newPassword && String(newPassword).length >= 6) {
      const hash = await bcrypt.hash(String(newPassword), 10);
      db.prepare('UPDATE admins SET password_hash = ? WHERE id = ?').run(hash, req.params.id);
    }

    logAdminAction('ادمین اصلی', 'بروزرسانی دسترسی ادمین', row.name);
    return res.json({ ok: true });
  } catch (err) {
    console.error('update sub-admin error:', err);
    return res.status(500).json({ error: 'خطا در بروزرسانی ادمین.' });
  }
});

app.delete('/api/admin/admins/:id', adminMiddleware, requireSuperAdmin, (req, res) => {
  const row = db.prepare('SELECT name, username FROM admins WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'ادمین یافت نشد.' });

  db.prepare('DELETE FROM admins WHERE id = ?').run(req.params.id);
  logAdminAction('ادمین اصلی', 'برکناری و حذف ادمین', `${row.name} (${row.username})`);
  return res.json({ ok: true });
});

// ================= AUDIT LOGS =================

app.get('/api/admin/logs', adminMiddleware, requirePermission('view_logs'), (_req, res) => {
  const rows = db
    .prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 100')
    .all();
  return res.json({
    logs: rows.map((r) => ({
      id: r.id,
      adminName: r.admin_name,
      action: r.action,
      target: r.target,
      createdAt: r.created_at,
    })),
  });
});

// ================= ADMIN BACKUP & RESTORE =================

const BACKUP_TABLES = [
  'users',
  'courses',
  'timetable_blocks',
  'tasks',
  'exams',
  'study_sessions',
  'admins',
  'announcements',
  'audit_logs',
  'push_subscriptions',
  'push_sent_log',
];

app.get('/api/admin/backup', adminMiddleware, requireSuperAdmin, (_req, res) => {
  try {
    const tables = {};
    for (const table of BACKUP_TABLES) {
      tables[table] = db.prepare(`SELECT * FROM ${table}`).all();
    }
    logAdminAction('ادمین اصلی', 'دانلود بکاپ کامل دیتابیس', `${tables.users.length} کاربر`);
    return res.json({
      version: 1,
      app: 'planerjo',
      exportedAt: new Date().toISOString(),
      tables,
    });
  } catch (err) {
    console.error('admin backup error:', err);
    return res.status(500).json({ error: 'خطا در تهیه بکاپ دیتابیس.' });
  }
});

app.post('/api/admin/restore', adminMiddleware, requireSuperAdmin, (req, res) => {
  try {
    const { backup, mode = 'merge' } = req.body || {};
    if (!backup || backup.version !== 1 || !backup.tables || typeof backup.tables !== 'object') {
      return res.status(400).json({ error: 'فایل بکاپ معتبر نیست.' });
    }
    if (mode !== 'merge' && mode !== 'replace') {
      return res.status(400).json({ error: 'حالت بازیابی نامعتبر است.' });
    }

    const counts = {};
    db.exec('PRAGMA foreign_keys = ON; BEGIN;');
    try {
      if (mode === 'replace') {
        for (const table of [...BACKUP_TABLES].reverse()) {
          db.prepare(`DELETE FROM ${table}`).run();
        }
      }

      for (const table of BACKUP_TABLES) {
        const rows = Array.isArray(backup.tables[table]) ? backup.tables[table] : [];
        counts[table] = 0;
        if (rows.length === 0) continue;

        const tableCols = db
          .prepare(`PRAGMA table_info(${table})`)
          .all()
          .map((c) => c.name);
        if (tableCols.length === 0) continue;

        const verb = mode === 'replace' ? 'INSERT OR REPLACE' : 'INSERT OR IGNORE';
        const placeholders = tableCols.map(() => '?').join(', ');
        const stmt = db.prepare(
          `${verb} INTO ${table} (${tableCols.join(', ')}) VALUES (${placeholders})`
        );

        for (const row of rows) {
          if (!row || typeof row !== 'object') continue;
          const values = tableCols.map((col) => (row[col] === undefined ? null : row[col]));
          try {
            const info = stmt.run(...values);
            if (info.changes > 0) counts[table] += 1;
          } catch (rowErr) {
            if (mode === 'merge') {
              // Skip orphaned foreign-key rows safely during merge
              continue;
            }
            throw rowErr;
          }
        }
      }

      db.exec('COMMIT;');
    } catch (innerErr) {
      db.exec('ROLLBACK;');
      throw innerErr;
    }

    logAdminAction(
      'ادمین اصلی',
      mode === 'replace' ? 'بازیابی کامل بکاپ' : 'ادغام بکاپ در دیتابیس',
      `${counts.users ?? 0} کاربر`
    );
    return res.json({ ok: true, restored: counts });
  } catch (err) {
    console.error('admin restore error:', err);
    return res.status(500).json({ error: 'خطا در بازیابی فایل بکاپ.' });
  }
});

// ================= WEB PUSH =================

app.get('/api/push/vapid-public-key', (_req, res) => {
  return res.json({ publicKey: getVapidPublicKey() });
});

app.get('/api/push/status', authMiddleware, (req, res) => {
  return res.json({ subscribed: hasUserSubscription(req.userId) });
});

app.post('/api/push/subscribe', authMiddleware, (req, res) => {
  try {
    const subscription = req.body?.subscription;
    const ua = String(req.headers['user-agent'] || '').slice(0, 255);
    saveSubscription(req.userId, subscription, ua);
    return res.json({ ok: true });
  } catch (err) {
    return res.status(400).json({ error: err?.message || 'خطا در ثبت اشتراک اعلان.' });
  }
});

app.delete('/api/push/unsubscribe', authMiddleware, (req, res) => {
  try {
    const endpoint = req.body?.endpoint ? String(req.body.endpoint) : '';
    removeSubscription(req.userId, endpoint);
    return res.json({ ok: true });
  } catch {
    return res.status(500).json({ error: 'خطا در لغو اشتراک اعلان.' });
  }
});

app.post('/api/push/test', authMiddleware, async (req, res) => {
  try {
    const sentCount = await sendTestPush(req.userId);
    if (sentCount === 0) {
      return res.status(400).json({
        error: 'هیچ اشتراک فعالی برای ارسال اعلان یافت نشد. ابتدا اعلان پس‌زمینه را فعال کنید.',
      });
    }
    return res.json({ ok: true, sentCount });
  } catch {
    return res.status(500).json({ error: 'خطا در ارسال اعلان آزمایشی.' });
  }
});

// ================= ANDROID APP RELEASES =================

const __serverFilename = fileURLToPath(import.meta.url);
const SERVER_ROOT_DIR = path.resolve(path.dirname(__serverFilename), '..');
const RELEASES_DIR = path.join(
  path.dirname(path.resolve(SERVER_ROOT_DIR, process.env.DB_PATH || './data/planerjo.db')),
  'releases'
);
const ANDROID_RELEASE_META_PATH = path.join(RELEASES_DIR, 'android-latest.json');
const ANDROID_RELEASE_APK_PATH = path.join(RELEASES_DIR, 'planerjo-latest.apk');

function readAndroidReleaseMeta() {
  try {
    if (!fs.existsSync(ANDROID_RELEASE_META_PATH) || !fs.existsSync(ANDROID_RELEASE_APK_PATH)) {
      return null;
    }
    const raw = JSON.parse(fs.readFileSync(ANDROID_RELEASE_META_PATH, 'utf8'));
    const code = Number(raw?.versionCode);
    if (!raw || !Number.isInteger(code) || code < 1 || !raw.versionName) return null;
    const stat = fs.statSync(ANDROID_RELEASE_APK_PATH);
    return {
      versionCode: code,
      versionName: String(raw.versionName),
      releaseNotes: String(raw.releaseNotes || ''),
      fileName: String(raw.fileName || `planerjo-v${raw.versionName}.apk`),
      fileSize: stat.size,
      updatedAt: String(raw.updatedAt || stat.mtime.toISOString()),
    };
  } catch {
    return null;
  }
}

app.get('/api/app/android/latest', (_req, res) => {
  const meta = readAndroidReleaseMeta();
  if (!meta) {
    return res.json({ available: false });
  }
  return res.json({
    available: true,
    ...meta,
    downloadPath: '/api/app/android/download',
  });
});

app.get('/api/app/android/download', (_req, res) => {
  const meta = readAndroidReleaseMeta();
  if (!meta) {
    return res.status(404).json({ error: 'هنوز نسخه اندروید روی سرور منتشر نشده است.' });
  }
  const safeName = meta.fileName.replace(/[^a-zA-Z0-9._-]/g, '_') || 'planerjo.apk';
  res.setHeader('Content-Type', 'application/vnd.android.package-archive');
  res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
  res.setHeader('Content-Length', String(meta.fileSize));
  res.setHeader('Cache-Control', 'no-cache');
  return res.sendFile(ANDROID_RELEASE_APK_PATH);
});

app.post(
  '/api/admin/android-release',
  adminMiddleware,
  requireSuperAdmin,
  express.raw({
    type: ['application/vnd.android.package-archive', 'application/octet-stream'],
    limit: '120mb',
  }),
  (req, res) => {
    try {
      const versionCode = Number(req.headers['x-version-code'] || 0);
      const versionName = String(req.headers['x-version-name'] || '').trim();
      const rawNotes = String(req.headers['x-release-notes'] || '');
      let releaseNotes = rawNotes;
      try {
        releaseNotes = decodeURIComponent(rawNotes);
      } catch {
        releaseNotes = rawNotes;
      }

      if (!Number.isInteger(versionCode) || versionCode < 1 || !versionName) {
        return res.status(400).json({ error: 'شماره نسخه (Version Name و Version Code) نامعتبر است.' });
      }
      if (!Buffer.isBuffer(req.body) || req.body.length < 4) {
        return res.status(400).json({ error: 'فایل APK دریافت نشد یا خالی است.' });
      }
      // Verify ZIP/APK signature ('PK')
      if (req.body[0] !== 0x50 || req.body[1] !== 0x4b) {
        return res.status(400).json({ error: 'فایل ارسال‌شده فرمت معتبر APK ندارد.' });
      }

      fs.mkdirSync(RELEASES_DIR, { recursive: true });
      const tmpApk = path.join(RELEASES_DIR, 'planerjo-latest.apk.tmp');
      fs.writeFileSync(tmpApk, req.body);
      fs.renameSync(tmpApk, ANDROID_RELEASE_APK_PATH);

      const cleanVersion = versionName.replace(/[^a-zA-Z0-9._-]/g, '_') || String(versionCode);
      const meta = {
        versionCode,
        versionName,
        releaseNotes: releaseNotes.trim(),
        fileName: `planerjo-v${cleanVersion}.apk`,
        fileSize: req.body.length,
        updatedAt: new Date().toISOString(),
      };
      fs.writeFileSync(ANDROID_RELEASE_META_PATH, JSON.stringify(meta, null, 2), 'utf8');

      logAdminAction(
        req.admin.name,
        'انتشار نسخه جدید اندروید',
        `v${versionName} (${versionCode})`
      );

      return res.status(201).json({ ok: true, release: { available: true, ...meta } });
    } catch (err) {
      console.error('android release upload error:', err);
      return res.status(500).json({ error: 'خطا در ذخیره فایل APK روی سرور.' });
    }
  }
);

app.delete('/api/admin/android-release', adminMiddleware, requireSuperAdmin, (req, res) => {
  try {
    if (fs.existsSync(ANDROID_RELEASE_APK_PATH)) fs.unlinkSync(ANDROID_RELEASE_APK_PATH);
    if (fs.existsSync(ANDROID_RELEASE_META_PATH)) fs.unlinkSync(ANDROID_RELEASE_META_PATH);
    logAdminAction(req.admin.name, 'حذف نسخه اندروید منتشرشده', 'android');
    return res.json({ ok: true });
  } catch {
    return res.status(500).json({ error: 'خطا در حذف فایل APK.' });
  }
});

// ================= SERVE FRONTEND IN PRODUCTION =================

const distDir = path.join(SERVER_ROOT_DIR, 'dist');
if (fs.existsSync(distDir)) {
  app.use(
    express.static(distDir, {
      setHeaders(res, filePath) {
        if (filePath.endsWith('sw.js') || filePath.endsWith('manifest.webmanifest')) {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        }
      },
    })
  );
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    return res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Planerjo server running on http://0.0.0.0:${PORT}`);
  startPushScheduler();
});
