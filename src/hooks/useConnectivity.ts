import { useCallback, useEffect, useRef, useState } from 'react';

const PROBE_TIMEOUT_MS = 1200;

export function useConnectivity() {
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const activeControllerRef = useRef<AbortController | null>(null);

  const checkConnectivity = useCallback(async () => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setIsOnline(false);
      return;
    }

    if (activeControllerRef.current) {
      activeControllerRef.current.abort();
    }

    const controller = new AbortController();
    activeControllerRef.current = controller;
    const timer = window.setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);

    try {
      const response = await fetch(`/icon.svg?__netcheck=${Date.now()}`, {
        method: 'HEAD',
        cache: 'no-store',
        signal: controller.signal,
      });
      if (activeControllerRef.current === controller) {
        setIsOnline(response.ok);
      }
    } catch {
      if (activeControllerRef.current === controller) {
        setIsOnline(false);
      }
    } finally {
      window.clearTimeout(timer);
      if (activeControllerRef.current === controller) {
        activeControllerRef.current = null;
      }
    }
  }, []);

  useEffect(() => {
    void checkConnectivity();

    const handleOnline = () => {
      void checkConnectivity();
    };
    const handleOffline = () => {
      if (activeControllerRef.current) {
        activeControllerRef.current.abort();
      }
      setIsOnline(false);
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void checkConnectivity();
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      if (activeControllerRef.current) {
        activeControllerRef.current.abort();
      }
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [checkConnectivity]);

  return isOnline;
}
