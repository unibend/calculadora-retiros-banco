import { clientsClaim } from 'workbox-core';
import {
  cleanupOutdatedCaches,
  matchPrecache,
  precacheAndRoute,
  type PrecacheEntry,
} from 'workbox-precaching';
import { registerRoute } from 'workbox-routing';

declare const self: {
  __WB_MANIFEST: Array<PrecacheEntry | string>;
  skipWaiting: () => Promise<void>;
  addEventListener: (type: string, listener: (event: unknown) => void) => void;
};

const SHELL_CACHE_NAME = 'retiro-offline-shell-v1';
const SHELL_KEY = '/index.html';
const CONNECTIVITY_TIMEOUT_MS = 1200;

self.addEventListener('install', () => {
  void self.skipWaiting();
});

clientsClaim();
cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST || []);

async function fetchWithTimeout(
  request: Request | string,
  timeoutMs: number,
  init?: RequestInit
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(request, {
      ...init,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

async function getCachedShell(): Promise<Response | undefined> {
  const precached = await matchPrecache(SHELL_KEY);
  if (precached) return precached;

  const shellCache = await caches.open(SHELL_CACHE_NAME);
  const runtimeCached = await shellCache.match(SHELL_KEY);
  if (runtimeCached) return runtimeCached;

  return (await caches.match(SHELL_KEY)) ?? (await caches.match('/'));
}

// Live connectivity probe route: never read from cache, fail fast after 1.2s
registerRoute(
  ({ url }) => url.searchParams.has('__netcheck'),
  async ({ request }) => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return new Response(null, { status: 503, statusText: 'Offline' });
    }
    try {
      const response = await fetchWithTimeout(request, CONNECTIVITY_TIMEOUT_MS, {
        cache: 'no-store',
      });
      return response;
    } catch {
      return new Response(null, { status: 503, statusText: 'Offline' });
    }
  }
);

// Navigation route: short connectivity check (0ms if navigator.onLine is false,
// max 1.2s wait on flaky/lie-fi networks) before dropping straight to cached shell
registerRoute(
  ({ request }) => request.mode === 'navigate',
  async ({ request }) => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      const cached = await getCachedShell();
      if (cached) return cached;
    }

    try {
      const networkResponse = await fetchWithTimeout(
        request,
        CONNECTIVITY_TIMEOUT_MS
      );
      if (networkResponse.ok) {
        const clone = networkResponse.clone();
        caches
          .open(SHELL_CACHE_NAME)
          .then((cache) => cache.put(SHELL_KEY, clone))
          .catch(() => {});
        return networkResponse;
      }
      const cached = await getCachedShell();
      return cached ?? networkResponse;
    } catch {
      const cached = await getCachedShell();
      if (cached) return cached;
      return new Response(
        '<!doctype html><html lang="es"><meta charset="utf-8"><title>Sin conexión</title><body style="background:#0b0f14;color:#f1f5f9;font-family:system-ui;padding:2rem"><h1>Sin conexión</h1><p>Recarga la página cuando recuperes internet por primera vez para guardar la versión offline.</p></body></html>',
        {
          status: 503,
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        }
      );
    }
  }
);
