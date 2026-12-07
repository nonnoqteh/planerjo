import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../utils/api';
import { useAuth } from './useAuth';

async function getReadyRegistration(
  timeoutMs = 5000
): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  const existing = await navigator.serviceWorker.getRegistration();
  if (!existing) return null;
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise<null>((resolve) => window.setTimeout(() => resolve(null), timeoutMs)),
  ]);
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function useWebPush() {
  const { user } = useAuth();
  const supported =
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window;

  const [permission, setPermission] = useState<NotificationPermission>(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'default'
  );
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const isGuest = !user || user.isGuest;

  useEffect(() => {
    if (!supported || isGuest) {
      setIsSubscribed(false);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const reg = await navigator.serviceWorker.ready;
        const existing = await reg.pushManager.getSubscription();
        if (!existing) {
          if (!cancelled) {
            setIsSubscribed(false);
            setPermission(Notification.permission);
          }
          return;
        }
        const statusRes = await apiRequest<{ subscribed?: boolean }>('/api/push/status');
        if (!cancelled) {
          setIsSubscribed(Boolean(statusRes.ok && statusRes.data?.subscribed));
          setPermission(Notification.permission);
        }
      } catch {
        // Ignore if SW not ready yet
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [supported, isGuest, user?.id]);

  const subscribe = useCallback(async () => {
    setMessage(null);
    if (!supported) {
      setMessage('مرورگر شما از اعلان پس‌زمینه پشتیبانی نمی‌کند.');
      return false;
    }
    if (isGuest) {
      setMessage('برای دریافت اعلان وقتی تب بسته است، ابتدا وارد حساب کاربری شوید.');
      return false;
    }

    setLoading(true);
    try {
      const perm = await Notification.requestPermission();
      setPermission(perm);
      if (perm !== 'granted') {
        setMessage('اجازه نمایش نوتیفیکیشن توسط مرورگر داده نشد.');
        return false;
      }

      const keyRes = await apiRequest<{ publicKey: string }>(
        '/api/push/vapid-public-key'
      );
      if (!keyRes.ok || !keyRes.data?.publicKey) {
        setMessage('دریافت کلید اعلان از سرور ناموفق بود.');
        return false;
      }

      const reg = await getReadyRegistration();
      if (!reg) {
        setMessage('سرویس‌ورکر اعلان آماده نیست؛ صفحه را یک بار رفرش کنید.');
        return false;
      }
      const existing = await reg.pushManager.getSubscription();
      const subscription =
        existing ||
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(keyRes.data.publicKey),
        }));

      const saveRes = await apiRequest<{ ok: boolean }>('/api/push/subscribe', {
        method: 'POST',
        body: JSON.stringify({ subscription: subscription.toJSON() }),
      });

      if (!saveRes.ok) {
        setMessage(saveRes.error || 'ثبت اشتراک اعلان روی سرور ناموفق بود.');
        return false;
      }

      setIsSubscribed(true);
      setMessage('اعلان پس‌زمینه با موفقیت فعال شد.');
      return true;
    } catch {
      setMessage('خطا در فعال‌سازی نوتیفیکیشن مرورگر.');
      return false;
    } finally {
      setLoading(false);
    }
  }, [supported, isGuest]);

  const unsubscribe = useCallback(async () => {
    setMessage(null);
    if (!supported) return false;
    setLoading(true);
    try {
      const reg = await getReadyRegistration();
      if (!reg) {
        setMessage('سرویس‌ورکر اعلان آماده نیست؛ صفحه را یک بار رفرش کنید.');
        return false;
      }
      const existing = await reg.pushManager.getSubscription();
      const endpoint = existing?.endpoint;
      if (existing) {
        await existing.unsubscribe();
      }
      if (!isGuest) {
        await apiRequest('/api/push/unsubscribe', {
          method: 'DELETE',
          body: JSON.stringify({ endpoint }),
        });
      }
      setIsSubscribed(false);
      setMessage('اعلان پس‌زمینه غیرفعال شد.');
      return true;
    } catch {
      setMessage('خطا در غیرفعال‌سازی اعلان.');
      return false;
    } finally {
      setLoading(false);
    }
  }, [supported, isGuest]);

  const sendTest = useCallback(async () => {
    setMessage(null);
    setLoading(true);
    try {
      const res = await apiRequest<{ ok: boolean }>('/api/push/test', {
        method: 'POST',
      });
      if (!res.ok) {
        setMessage(res.error || 'ارسال اعلان آزمایشی ناموفق بود.');
        return false;
      }
      setMessage('اعلان آزمایشی ارسال شد!');
      return true;
    } catch {
      setMessage('خطا در ارتباط با سرور.');
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    supported,
    isGuest,
    permission,
    isSubscribed,
    loading,
    message,
    subscribe,
    unsubscribe,
    sendTest,
  };
}
