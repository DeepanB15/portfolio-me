import { inject, track } from '@vercel/analytics';

let enabled = false;

export function initAnalytics(): void {
  if (typeof window === 'undefined') return;
  const isLocal = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
  if (!import.meta.env.PROD || isLocal) return;

  enabled = true;
  inject({
    beforeSend: (event) => {
      // Strip transient hash/query fragments on SPA pageview tracking
      if (event.type === 'pageview') {
        try {
          const url = new URL(event.url);
          url.hash = '';
          return { ...event, url: url.href };
        } catch {
          return event;
        }
      }
      return event;
    },
  });
}

export function trackEvent(name: string, data?: Record<string, string | number | boolean>): void {
  if (!enabled) return;
  try {
    track(name, data);
  } catch {
    /* ignore analytics errors */
  }
}
