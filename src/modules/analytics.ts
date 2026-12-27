import { inject, track } from '@vercel/analytics';

let enabled = false;

export function initAnalytics(): void {
  if (typeof window === 'undefined') return;
  const host = window.location.hostname;
  // Vercel Web Analytics script only exists on Vercel deployments (avoids 404 on Cloudflare Pages)
  if (!import.meta.env.PROD || !host.endsWith('.vercel.app')) return;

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
