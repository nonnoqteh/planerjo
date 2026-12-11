import { describe, expect, it } from 'vitest';
import jwt from 'jsonwebtoken';
import {
  createRateLimiter,
  escapeHtml,
  isAllowedWebReturnOrigin,
  signAdminToken,
  signUserToken,
  timingSafeStringEqual,
  verifyAdminToken,
  verifyUserToken,
} from '../server/security.mjs';

const TEST_SECRET = 'unit-test-secret-do-not-use-in-prod';

describe('JWT purpose and subject isolation', () => {
  it('accepts a valid user-session token and rejects oauth-state or admin tokens', () => {
    const validUserToken = signUserToken('usr_123', TEST_SECRET);
    expect(verifyUserToken(validUserToken, TEST_SECRET)).toBe('usr_123');

    const oauthStateToken = jwt.sign(
      { purpose: 'oauth-state', provider: 'google' },
      TEST_SECRET,
      { expiresIn: '10m' }
    );
    expect(verifyUserToken(oauthStateToken, TEST_SECRET)).toBeNull();

    const adminToken = signAdminToken({ role: 'super_admin' }, TEST_SECRET);
    expect(verifyUserToken(adminToken, TEST_SECRET)).toBeNull();
  });

  it('accepts valid admin-session tokens and rejects user-session tokens', () => {
    const adminToken = signAdminToken({ role: 'admin', adminId: 'adm_1' }, TEST_SECRET);
    expect(verifyAdminToken(adminToken, TEST_SECRET)).toMatchObject({
      role: 'admin',
      adminId: 'adm_1',
    });

    const userToken = signUserToken('usr_123', TEST_SECRET);
    expect(verifyAdminToken(userToken, TEST_SECRET)).toBeNull();
  });
});

describe('OAuth returnOrigin validation', () => {
  const baseOpts = {
    isProduction: true,
    corsOrigin: 'https://planerjo.example.com',
    publicUrl: 'https://planerjo.example.com',
    capacitorOrigins: ['capacitor://localhost', 'https://localhost', 'http://localhost'],
  };

  it('rejects arbitrary localhost ports in production', () => {
    expect(
      isAllowedWebReturnOrigin('http://localhost:9999', 'https://planerjo.example.com', baseOpts)
    ).toBe(false);
    expect(
      isAllowedWebReturnOrigin('http://127.0.0.1:4321', 'https://planerjo.example.com', baseOpts)
    ).toBe(false);
  });

  it('allows localhost in development and configured origins in production', () => {
    expect(
      isAllowedWebReturnOrigin('http://localhost:5173', 'http://localhost:3000', {
        ...baseOpts,
        isProduction: false,
      })
    ).toBe(true);
    expect(
      isAllowedWebReturnOrigin('https://planerjo.example.com', 'https://planerjo.example.com', baseOpts)
    ).toBe(true);
    expect(
      isAllowedWebReturnOrigin('capacitor://localhost', 'https://planerjo.example.com', baseOpts)
    ).toBe(true);
  });
});

describe('timingSafeStringEqual', () => {
  it('returns true only for exact string matches regardless of length', () => {
    expect(timingSafeStringEqual('super-secret-pass', 'super-secret-pass')).toBe(true);
    expect(timingSafeStringEqual('super-secret-pass', 'super-secret-pas')).toBe(false);
    expect(timingSafeStringEqual('short', 'much-longer-string')).toBe(false);
  });
});

describe('createRateLimiter', () => {
  it('blocks requests exceeding max within window and resets after window expires', () => {
    const limiter = createRateLimiter({ windowMs: 60_000, max: 2 });
    expect(limiter.check('1.2.3.4', 1000).allowed).toBe(true);
    expect(limiter.check('1.2.3.4', 2000).allowed).toBe(true);
    const blocked = limiter.check('1.2.3.4', 3000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    // Different IP is unaffected
    expect(limiter.check('5.6.7.8', 3000).allowed).toBe(true);

    // Window expired
    expect(limiter.check('1.2.3.4', 62_000).allowed).toBe(true);
  });
});

describe('escapeHtml', () => {
  it('escapes all HTML special characters', () => {
    expect(escapeHtml(`<script>"a'&b</script>`)).toBe(
      '&lt;script&gt;&quot;a&#39;&amp;b&lt;/script&gt;'
    );
  });
});
