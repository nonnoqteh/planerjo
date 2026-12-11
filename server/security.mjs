import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';

/**
 * Sign a user session JWT scoped exclusively to user-session purpose.
 */
export function signUserToken(userId, jwtSecret) {
  return jwt.sign({ sub: userId, purpose: 'user-session' }, jwtSecret, {
    expiresIn: '30d',
  });
}

/**
 * Verify a user session JWT and return the subject userId, or null if invalid.
 */
export function verifyUserToken(token, jwtSecret) {
  try {
    const decoded = jwt.verify(token, jwtSecret);
    if (decoded?.purpose !== 'user-session' || typeof decoded?.sub !== 'string' || !decoded.sub) {
      return null;
    }
    return decoded.sub;
  } catch {
    return null;
  }
}

/**
 * Sign an admin session JWT scoped exclusively to admin-session purpose.
 */
export function signAdminToken(payload, jwtSecret) {
  return jwt.sign({ ...payload, purpose: 'admin-session' }, jwtSecret, {
    expiresIn: '12h',
  });
}

/**
 * Verify an admin session JWT and return the decoded payload, or null if invalid.
 */
export function verifyAdminToken(token, jwtSecret) {
  try {
    const decoded = jwt.verify(token, jwtSecret);
    if (decoded?.purpose !== 'admin-session') {
      return null;
    }
    if (decoded?.role !== 'super_admin' && !(decoded?.role === 'admin' && decoded?.adminId)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

/**
 * Validate whether an OAuth web returnOrigin is permitted.
 * Arbitrary localhost ports are only allowed outside production.
 */
export function isAllowedWebReturnOrigin(
  candidateOrigin,
  fallbackOrigin,
  { isProduction = false, corsOrigin = '*', publicUrl = '', capacitorOrigins = [] } = {}
) {
  if (candidateOrigin === fallbackOrigin) return true;
  if (capacitorOrigins.includes(candidateOrigin)) return true;
  try {
    const parsed = new URL(candidateOrigin);
    if (!isProduction && /^(localhost|127\.0\.0\.1|\[::1\])$/i.test(parsed.hostname)) {
      return true;
    }
    const configuredPublic = String(publicUrl || '').trim().replace(/\/+$/, '');
    if (configuredPublic && candidateOrigin === configuredPublic) return true;
    if (corsOrigin && corsOrigin !== '*') {
      const allowed = corsOrigin.split(',').map((s) => s.trim().replace(/\/+$/, ''));
      if (allowed.includes(candidateOrigin)) return true;
    }
    const fallbackUrl = new URL(fallbackOrigin);
    if (parsed.hostname === fallbackUrl.hostname) return true;
  } catch {
    return false;
  }
  return false;
}

/**
 * Constant-time string comparison using SHA-256 digests so length differences do not leak timing.
 */
export function timingSafeStringEqual(a, b) {
  const hashA = crypto.createHash('sha256').update(String(a ?? ''), 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(String(b ?? ''), 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

/**
 * Create a bounded in-memory sliding/fixed-window rate limiter.
 */
export function createRateLimiter({ windowMs, max }) {
  const hits = new Map();

  return {
    check(key, now = Date.now()) {
      for (const [k, entry] of hits.entries()) {
        if (entry.resetAt <= now) hits.delete(k);
      }
      const existing = hits.get(key);
      if (!existing || existing.resetAt <= now) {
        hits.set(key, { count: 1, resetAt: now + windowMs });
        return { allowed: true, retryAfterSeconds: 0 };
      }
      if (existing.count >= max) {
        const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
        return { allowed: false, retryAfterSeconds };
      }
      existing.count += 1;
      return { allowed: true, retryAfterSeconds: 0 };
    },
  };
}

/**
 * Escape HTML special characters for safe interpolation in HTML templates.
 */
export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
