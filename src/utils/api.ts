const TOKEN_KEY = 'planerjo-auth-token';
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path) || !API_BASE_URL) return path;
  return `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

export function getAuthToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null) {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export interface ApiResult<T> {
  ok: boolean;
  status: number;
  data?: T;
  error?: string;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<ApiResult<T>> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timeoutMs = 12_000;
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  const callerSignal = options.signal;
  if (callerSignal) {
    if (callerSignal.aborted) {
      controller.abort();
    } else {
      callerSignal.addEventListener('abort', () => controller.abort(), { once: true });
    }
  }

  try {
    const res = await fetch(resolveApiUrl(path), {
      ...options,
      headers,
      signal: controller.signal,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        error: json?.error || 'خطا در ارتباط با سرور.',
      };
    }
    return { ok: true, status: res.status, data: json as T };
  } catch (err) {
    const isAbort = err instanceof DOMException && err.name === 'AbortError';
    return {
      ok: false,
      status: 0,
      error: isAbort
        ? 'زمان پاسخ‌گویی سرور به پایان رسید. اتصال اینترنت را بررسی کنید.'
        : 'امکان برقراری ارتباط با سرور وجود ندارد.',
    };
  } finally {
    window.clearTimeout(timer);
  }
}

export async function syncResourceToServer(
  resource: 'courses' | 'blocks' | 'tasks' | 'exams' | 'sessions',
  items: unknown[]
): Promise<ApiResult<unknown>> {
  if (!getAuthToken()) {
    return { ok: false, status: 401, error: 'توکن احراز هویت یافت نشد.' };
  }
  return apiRequest(`/api/sync/${resource}`, {
    method: 'PUT',
    body: JSON.stringify({ items }),
  });
}
