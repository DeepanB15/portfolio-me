import gsap from 'gsap';
import { CustomEase } from 'gsap/CustomEase';
import { MotionPathPlugin } from 'gsap/MotionPathPlugin';
import { Flip } from 'gsap/Flip';
import { Draggable } from 'gsap/Draggable';
import { InertiaPlugin } from 'gsap/InertiaPlugin';
import { ScrollToPlugin } from 'gsap/ScrollToPlugin';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(
  CustomEase,
  MotionPathPlugin,
  Flip,
  Draggable,
  InertiaPlugin,
  ScrollToPlugin,
  ScrollTrigger,
);

CustomEase.create('ui.out', '.22,1,.36,1');
CustomEase.create('ui.in', '.55,0,1,.45');
CustomEase.create('ui.move', '.65,0,.35,1');
CustomEase.create('ui.spring', '.34,1.56,.64,1');
CustomEase.create('figmaZoomOut', 'M0,0 C0.55,0 0.18,1 1,1');
CustomEase.create('figmaZoomIn', 'M0,0 C0.75,0 0.12,1 1,1');
CustomEase.create('home.flick', '.55,0,.85,.4');
CustomEase.create('home.deal', '.22,1,.36,1');
CustomEase.create('home.push', '.65,0,.35,1');

export {
  gsap,
  CustomEase,
  MotionPathPlugin,
  Flip,
  Draggable,
  InertiaPlugin,
  ScrollToPlugin,
  ScrollTrigger,
};

export const EASE = {
  out: 'ui.out',
  in: 'ui.in',
  move: 'ui.move',
  spring: 'ui.spring',
  pop: 'back.out(2.2)',
  zoomOut: 'figmaZoomOut',
  zoomIn: 'figmaZoomIn',
} as const;

export const DUR = {
  press: 0.12,
  fast: 0.16,
  base: 0.24,
  slow: 0.4,
  show: 0.6,
} as const;

export const POP_SCALE = 0.8;

const MOTION_KEYS = ['x', 'y', 'xPercent', 'yPercent', 'scale', 'scaleX', 'scaleY', 'rotate'] as const;

export function motionVars<T extends gsap.TweenVars>(vars: T): T {
  if (!prefersReduced()) return vars;
  const copy = { ...vars } as Record<string, unknown>;
  for (const key of MOTION_KEYS) {
    delete copy[key];
  }
  return copy as T;
}

export const COMMENTS_CFG = {
  showPinsInBrowse: false,
  maxLength: 500,
  counterFrom: 400,
  rateLimitPerHour: 5,
  transitionSpeed: 1,
  shortTransitionAfter: 0,
  introOnLoad: false,
  loaderMaxWait: 4,
  owner: {
    name: 'Quentin',
    color: '#0D0D0D',
    css: 'var(--owner)',
    avatar: '/me/quentin.webp',
  },
  showOwnerPinsInBrowse: true,
  customEmojiManifest: '/emoji/custom/manifest.json',
} as const;

export const PIN_COLORS = [
  '#3D8BE8',
  '#9747FF',
  '#F24822',
  '#FFA629',
  '#14AE5C',
  '#0FA9E8',
  '#FF24BD',
  '#667799',
] as const;

export interface FilePageDef {
  id: 'site' | 'cases';
  title: string;
}

export interface PageDef {
  ns: string;
  title: string;
  path?: string;
  fp: 'site' | 'cases';
  col: number;
  row: number;
  color?: string;
  icon?: string;
  card?: string;
  role?: string;
  year?: string;
}

export const FILE_PAGES: FilePageDef[] = [
  { id: 'site', title: 'Site' },
  { id: 'cases', title: 'Case studies' },
];

export const PAGES: PageDef[] = [
  { ns: 'home', title: 'Home', path: '/', fp: 'site', col: 0, row: 0 },
  { ns: 'work', title: 'Work', path: '/work/', fp: 'site', col: 1, row: 0 },
  { ns: 'about', title: 'About', path: '/about/', fp: 'site', col: 2, row: 0 },
  {
    ns: 'project',
    title: 'Kura',
    path: '/work/kura/',
    fp: 'cases',
    col: 0,
    row: 0,
    color: 'var(--kura)',
    icon: '/work/kura/nav.webp',
    card: '/work/kura/card.webp',
    role: 'Product · Development',
    year: '2026',
  },
  {
    ns: 'project-withings',
    title: 'Withings Design System',
    path: '/work/withings/',
    fp: 'cases',
    col: 1,
    row: 0,
    color: 'var(--withings)',
    icon: '/work/withings/nav.webp',
    card: '/work/withings/card.webp',
    role: 'Design Ops',
    year: '2026',
  },
  {
    ns: 'project-cgl',
    title: 'CGL 94 et 77',
    path: '/work/cgl/',
    fp: 'cases',
    col: 2,
    row: 0,
    color: 'var(--cgl)',
    icon: '/work/cgl/nav.webp',
    card: '/work/cgl/card.webp',
    role: 'Web · Brand',
    year: '2026',
  },
  {
    ns: 'project-neomind',
    title: 'Neomind Advisory',
    path: '/work/neomind/',
    fp: 'cases',
    col: 3,
    row: 0,
    color: 'var(--neomind)',
    icon: '/work/neomind/nav.webp',
    card: '/work/neomind/card.webp',
    role: 'Web · Brand',
    year: '2025',
  },
  {
    ns: 'project-neurora',
    title: 'Neurora',
    fp: 'cases',
    col: 4,
    row: 0,
    color: 'var(--neurora)',
  },
  {
    ns: 'project-gentour',
    title: 'Gentour',
    fp: 'cases',
    col: 5,
    row: 0,
    color: 'var(--gentour)',
    icon: '/work/gentour/nav.webp',
  },
];

export const BP = { phone: 600, tablet: 760 } as const;

export const prefersReduced = (): boolean =>
  matchMedia('(prefers-reduced-motion: reduce)').matches;

export const isCoarse = (): boolean =>
  matchMedia('(pointer: coarse)').matches;

export const isLowSpec = (): boolean => {
  const nav = navigator as Navigator & {
    connection?: { saveData?: boolean };
    deviceMemory?: number;
  };
  return Boolean(nav.connection?.saveData) || (nav.hardwareConcurrency || 8) <= 4 || (nav.deviceMemory || 8) <= 4;
};

export function createEl<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, unknown> = {},
  ...children: Array<Node | string | null | undefined | false>
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') {
      el.className = String(v);
    } else if (k === 'style' && typeof v === 'object') {
      for (const [sk, sv] of Object.entries(v as Record<string, string | number>)) {
        if (sk.startsWith('--')) el.style.setProperty(sk, String(sv));
        else (el.style as unknown as Record<string, string>)[sk] = String(sv);
      }
    } else if (k.startsWith('on') && typeof v === 'function') {
      el.addEventListener(k.slice(2).toLowerCase(), v as EventListener);
    } else if (k === 'text') {
      el.textContent = String(v);
    } else {
      el.setAttribute(k, v === true ? '' : String(v));
    }
  }
  for (const child of children.flat()) {
    if (child != null && child !== false) el.append(child);
  }
  return el;
}

export const normPath = (path: string = location.pathname): string =>
  path.endsWith('/') ? path : `${path}/`;

const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

export function timeAgo(iso: string | number | Date): string {
  const diff = (new Date(iso).getTime() - Date.now()) / 1000;
  const units: Array<[Intl.RelativeTimeFormatUnit, number]> = [
    ['year', 31536000],
    ['month', 2592000],
    ['week', 604800],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
  ];
  for (const [unit, secs] of units) {
    if (Math.abs(diff) >= secs) return rtf.format(Math.round(diff / secs), unit);
  }
  return 'just now';
}

export const formatDate = (iso: string | number | Date): string =>
  new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });

export function announce(text: string): void {
  const live = document.getElementById('live');
  if (!live) return;
  live.textContent = '';
  requestAnimationFrame(() => {
    live.textContent = text;
  });
}

let activeToast: HTMLElement | null = null;
let activeToastTl: gsap.core.Timeline | null = null;

export function toast(content: string | Node, hold = 2.2): void {
  activeToastTl?.kill();
  activeToast?.remove();
  const el = createEl('div', { class: 'cm-toast', role: 'status' });
  if (typeof content === 'string') el.textContent = content;
  else el.append(content);
  document.body.append(el);
  activeToast = el;
  activeToastTl = gsap
    .timeline({
      onComplete: () => {
        el.remove();
        if (activeToast === el) activeToast = null;
      },
    })
    .fromTo(
      el,
      motionVars({ autoAlpha: 0, y: 8 }),
      { autoAlpha: 1, y: 0, duration: DUR.base, ease: EASE.out },
    )
    .to(
      el,
      motionVars({ autoAlpha: 0, y: 4, duration: DUR.fast, ease: EASE.in }),
      `+=${hold}`,
    );
}

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]):not([tabindex="-1"]), select, [tabindex]:not([tabindex="-1"])';

export function trapFocus(container: HTMLElement): () => void {
  const onKey = (ev: KeyboardEvent) => {
    if (ev.key !== 'Tab') return;
    const list = [...container.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
      (el) => el.offsetParent !== null,
    );
    if (!list.length) return;
    const first = list[0];
    const last = list[list.length - 1];
    if (ev.shiftKey && document.activeElement === first) {
      ev.preventDefault();
      last.focus();
    } else if (!ev.shiftKey && document.activeElement === last) {
      ev.preventDefault();
      first.focus();
    }
  };
  container.addEventListener('keydown', onKey);
  return () => container.removeEventListener('keydown', onKey);
}

export function debounce<T extends (...args: never[]) => void>(fn: T, ms: number): T {
  let timer: number | undefined;
  return ((...args: Parameters<T>) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => fn(...args), ms);
  }) as T;
}

export const store = {
  get(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      // ignore storage quota / privacy errors
    }
  },
  remove(key: string): void {
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore
    }
  },
};

export function idle(fn: () => void): void {
  const w = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  };
  if (w.requestIdleCallback) w.requestIdleCallback(() => fn(), { timeout: 3000 });
  else window.setTimeout(fn, 1200);
}

export function moveBefore(parent: Node, node: Node, before: Node | null = null): void {
  try {
    const p = parent as Node & { moveBefore?: (n: Node, ref: Node | null) => void };
    if (node.isConnected && parent.isConnected && p.moveBefore) {
      p.moveBefore(node, before);
      return;
    }
  } catch {
    // fallback
  }
  parent.insertBefore(node, before);
}

export function docBox(el: Element) {
  const r = el.getBoundingClientRect();
  return {
    left: r.left + scrollX,
    top: r.top + scrollY,
    right: r.right + scrollX,
    bottom: r.bottom + scrollY,
    width: r.width,
    height: r.height,
    x: r.left + scrollX + r.width / 2,
    y: r.top + scrollY + r.height / 2,
  };
}
