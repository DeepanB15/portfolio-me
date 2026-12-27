import { gsap, EASE, DUR, createEl, prefersReduced } from './motion';
import { applyGait } from './blob';
import { createCursors } from './crew';
import { trackEvent } from './analytics';

const THEME_KEY = 'pf.theme.v1';

interface VarSpec {
  name: string;
  css: string;
  phone?: boolean;
  follow?: string[];
}

const VAR_SPECS: VarSpec[] = [
  { name: 'color/bg', css: '--bg', phone: true },
  { name: 'color/text', css: '--text', phone: true },
  { name: 'color/text-2', css: '--text-2', phone: true },
  { name: 'color/text-3', css: '--text-3', phone: true },
  {
    name: 'color/surface',
    css: '--surface',
    follow: ['--edge', '--shadow-ink', '--glossy-top', '--glossy-bottom', '--glossy-icon-a', '--glossy-icon-b', '--glossy-icon-c', '--glossy-hl', '--glossy-sh'],
  },
  { name: 'color/fill', css: '--fill', follow: ['--media-2'] },
  { name: 'color/line', css: '--line' },
  { name: 'color/canvas', css: '--canvas-bg' },
  {
    phone: true,
    name: 'agent/purple',
    css: '--agent-purple',
    follow: ['--agent-slate', '--agent-purple-bg', '--agent-slate-bg'],
  },
  {
    phone: true,
    name: 'agent/orange',
    css: '--agent-orange',
    follow: ['--agent-amber', '--agent-orange-bg', '--agent-amber-bg'],
  },
  {
    name: 'agent/green',
    css: '--agent-green',
    follow: ['--agent-cyan', '--agent-green-bg', '--agent-cyan-bg'],
  },
  { name: 'agent/pink', css: '--agent-pink', follow: ['--agent-pink-bg'] },
  { phone: true, name: 'accent/primary', css: '--accent' },
  { name: 'accent/owner', css: '--owner' },
];

const ALL_VARS = VAR_SPECS.flatMap((v) => [v.css, ...(v.follow || [])]);

type TokenMap = Record<string, { light?: string; dark?: string }>;
let cachedTokens: TokenMap | null = null;

function readTokens(): TokenMap {
  if (cachedTokens) return cachedTokens;
  const map: TokenMap = Object.fromEntries(ALL_VARS.map((k) => [k, {}]));
  for (const sheet of document.styleSheets) {
    let rules: CSSRuleList;
    try {
      rules = sheet.cssRules;
    } catch {
      continue;
    }
    for (const rule of rules) {
      if (!(rule instanceof CSSStyleRule)) continue;
      const mode: 'light' | 'dark' | null = /^:root\b/.test(rule.selectorText || '')
        ? 'light'
        : /html\[data-theme=['"]?dark['"]?\]/.test(rule.selectorText || '')
          ? 'dark'
          : null;
      if (!mode) continue;
      for (const name of ALL_VARS) {
        const val = rule.style.getPropertyValue(name).trim();
        if (val) map[name][mode] = val;
      }
    }
  }
  for (const entry of Object.values(map)) {
    for (const mode of ['light', 'dark'] as const) {
      let val: string | undefined = entry[mode];
      if (!val) continue;
      for (let i = 0; i < 4; i++) {
        if (!val) break;
        const match: RegExpMatchArray | null = val.match(/^var\((--[\w-]+)\)$/);
        if (!match) break;
        const resolved: string | undefined = map[match[1]]?.[mode];
        if (!resolved) break;
        val = resolved;
      }
      entry[mode] = val;
    }
  }
  cachedTokens = map;
  return map;
}

const ICONS = {
  sidebar:
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M9 5v14"/></svg>',
  expand:
    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/></svg>',
  close:
    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 5l14 14M19 5L5 19"/></svg>',
  filter:
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 3v8M8 15v6M16 3v2M16 9v12"/><circle cx="8" cy="13" r="2"/><circle cx="16" cy="7" r="2"/></svg>',
  plus:
    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  collection:
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/></svg>',
} as const;

function makeIcon(key: keyof typeof ICONS, extra = ''): HTMLElement {
  const el = createEl('span', { class: `vp-ico ${extra}`.trim(), 'aria-hidden': 'true' });
  el.innerHTML = ICONS[key];
  return el;
}

function buildPanel(tokens: TokenMap) {
  const head = createEl(
    'div',
    { class: 'vp-row vp-row--head' },
    createEl('span', { class: 'vp-cell vp-cell--name' }, 'Name'),
    createEl('span', { class: 'vp-cell', 'data-mode': 'light' }, 'Light'),
    createEl('span', { class: 'vp-cell', 'data-mode': 'dark' }, 'Dark'),
  );
  const rows = VAR_SPECS.map((spec) =>
    createEl(
      'div',
      { class: `vp-row${spec.phone ? '' : ' vp-row--extra'}`, 'data-css': spec.css },
      createEl('span', { class: 'vp-cell vp-cell--name' }, spec.name),
      ...(['light', 'dark'] as const).map((mode) => {
        const val = tokens[spec.css]?.[mode] || '';
        return createEl(
          'span',
          { class: 'vp-cell', 'data-mode': mode },
          createEl('i', { class: 'vp-swatch', style: { background: val } }),
          val.replace('#', '').toUpperCase(),
        );
      }),
    ),
  );
  const active = createEl('span', { class: 'vp-active', 'aria-hidden': 'true' });
  const table = createEl('div', { class: 'vp-table' }, active, head, ...rows);
  const panel = createEl(
    'div',
    { class: 'vp ui-panel ui-panel--lg cm-ui', 'aria-hidden': 'true' },
    createEl(
      'div',
      { class: 'vp-side' },
      createEl('div', { class: 'vp-title' }, createEl('b', {}, 'Variables'), makeIcon('sidebar')),
      createEl(
        'div',
        { class: 'vp-sub' },
        createEl('span', {}, 'Collections'),
        makeIcon('filter'),
        makeIcon('plus'),
      ),
      createEl(
        'div',
        { class: 'vp-collection' },
        makeIcon('collection'),
        createEl('span', {}, 'Theme'),
        createEl('small', {}, '2 modes'),
      ),
    ),
    createEl(
      'div',
      { class: 'vp-main' },
      createEl(
        'div',
        { class: 'vp-bar' },
        makeIcon('expand'),
        createEl('span', { class: 'vp-close' }, makeIcon('close')),
      ),
      table,
    ),
  );
  return {
    panel,
    table,
    active,
    rows,
    cells: (mode: 'light' | 'dark') =>
      [head, ...rows].map((row) => row.querySelector<HTMLElement>(`[data-mode="${mode}"]`)!),
  };
}

export interface ThemeHandoffResult {
  who: string;
  x: number;
  y: number;
}

export interface ThemeHandoffHook {
  fetch: (btn: HTMLElement) => Promise<ThemeHandoffResult>;
  back: (pos: { x: number; y: number }) => void;
}

let handoffHook: ThemeHandoffHook | null = null;

export function registerThemeHandoff(hook: ThemeHandoffHook): () => void {
  handoffHook = hook;
  return () => {
    if (handoffHook === hook) handoffHook = null;
  };
}

function playVariablesPanel(opts: {
  button: HTMLElement;
  to: 'light' | 'dark';
  onVariable: (css: string, value: string) => void;
  onDone: () => void;
  from?: ThemeHandoffResult | null;
  onLeave?: ((pos: { x: number; y: number }) => void) | null;
}): gsap.core.Timeline & { cleanup: () => void } {
  const { button, to, onVariable, onDone, from = null, onLeave = null } = opts;
  const tokens = readTokens();
  const prevMode: 'light' | 'dark' = to === 'dark' ? 'light' : 'dark';
  const fx = createEl('div', { class: 'theme-fx', 'aria-hidden': 'true' });
  const cursorLayer = createEl('div', { class: 'cv-ui' });
  const { panel, table, active, rows, cells } = buildPanel(tokens);
  fx.append(panel, cursorLayer);
  document.body.append(fx);

  const btnRect = button.getBoundingClientRect();
  const width =
    innerWidth < 600 ? Math.min(220, innerWidth - 24) : Math.min(560, innerWidth - 24);
  Object.assign(panel.style, {
    width: `${width}px`,
    right: `${Math.max(12, innerWidth - btnRect.right)}px`,
    top: `${btnRect.bottom + 10}px`,
  });

  const measureCol = (mode: 'light' | 'dark') => {
    const tr = table.getBoundingClientRect();
    const list = cells(mode).filter((c) => c && c.getClientRects().length);
    const first = list[0].getBoundingClientRect();
    const firstRow = list[0].parentElement!.getBoundingClientRect();
    const lastRow = list[list.length - 1].parentElement!.getBoundingClientRect();
    return {
      x: first.left - tr.left - 2,
      y: firstRow.top - tr.top + 3,
      w: first.width - 4,
      h: lastRow.bottom - firstRow.top + 2,
    };
  };

  const fromBox = measureCol(prevMode);
  const toBox = measureCol(to);
  gsap.set(active, { x: fromBox.x, y: fromBox.y, width: fromBox.w, height: fromBox.h });

  const panelRect = panel.getBoundingClientRect();
  const targetCell = cells(to)[0].getBoundingClientRect();
  const closeRect = panel.querySelector<HTMLElement>('.vp-close')!.getBoundingClientRect();
  const cursor = createCursors(cursorLayer, 1, [from?.who ?? 'Spider-Man Noir'])[0];
  const btnMid = { x: btnRect.left + btnRect.width / 2, y: btnRect.top + btnRect.height / 2 };
  const colPt = {
    x: targetCell.left + targetCell.width * 0.45,
    y: targetCell.top + targetCell.height * 0.55,
  };
  const closePt = { x: closeRect.left + closeRect.width / 2, y: closeRect.top + closeRect.height / 2 };

  const renderCursor = () => {
    cursor.el.style.transform = `translate3d(${cursor.p.x}px, ${cursor.p.y}px, 0) scale(${cursor.press})`;
    cursor.el.style.opacity = String(cursor.alpha);
  };

  gsap.set(cursor.p, from ? { x: from.x, y: from.y } : btnMid);
  gsap.set(panel, { transformOrigin: `${btnMid.x - panelRect.left}px -10px` });

  const cleanup = () => fx.remove();
  const tl = gsap.timeline({ onUpdate: renderCursor, onComplete: cleanup }) as gsap.core.Timeline & {
    cleanup: () => void;
  };
  tl.cleanup = cleanup;

  if (from) {
    tl.set(cursor, { alpha: 1, press: 1 }, 0);
  } else {
    tl.fromTo(
      cursor,
      { alpha: 0, press: 0.2 },
      { alpha: 1, press: 1, duration: DUR.base, ease: EASE.pop },
      0,
    );
  }

  tl.fromTo(button, { scale: 0.92 }, { scale: 1, duration: DUR.base, ease: EASE.pop }, 0)
    .fromTo(
      panel,
      { opacity: 0, scale: 0.5, y: -8 },
      { opacity: 1, scale: 1, y: 0, duration: DUR.base, ease: EASE.out },
      0.12,
    )
    .to(
      cursor.p,
      { x: btnMid.x - 40, y: btnMid.y + 70, duration: 0.25, ease: 'power2.out' },
      0.12,
    )
    .to(
      cursor.p,
      applyGait(cursor.name, {
        motionPath: { path: [{ x: colPt.x + 60, y: colPt.y + 50 }, colPt], curviness: 1.2 },
        duration: 0.32,
        ease: 'power2.inOut',
      }),
      0.42,
    )
    .to(cursor, { press: 0.8, duration: 0.05, yoyo: true, repeat: 1 }, 0.76)
    .to(active, { x: toBox.x, width: toBox.w, duration: DUR.base, ease: EASE.move }, 0.8);

  const hex = (tokens['--accent']?.[to] || '#3d8be8').match(/[0-9a-f]{2}/gi) || ['3d', '8b', 'e8'];
  const [rr, gg, bb] = hex.map((h) => parseInt(h, 16));
  const tint = (a: number) => `rgba(${rr},${gg},${bb},${a})`;

  rows.forEach((row, idx) => {
    const t = 0.86 + idx * 0.05;
    const spec = VAR_SPECS.find((s) => s.css === row.dataset.css);
    if (!spec) return;
    tl.call(
      () => {
        for (const css of [spec.css, ...(spec.follow || [])]) {
          const val = tokens[css]?.[to];
          if (val) onVariable(css, val);
        }
      },
      undefined,
      t,
    ).fromTo(
      row,
      { backgroundColor: tint(0.35) },
      { backgroundColor: tint(0), duration: 0.35, ease: EASE.out, immediateRender: false },
      t,
    );
  });

  const endT = 0.86 + rows.length * 0.05 + 0.05;
  tl.call(onDone, undefined, endT)
    .to(
      cursor.p,
      applyGait(cursor.name, { x: closePt.x, y: closePt.y, duration: 0.26, ease: 'power2.inOut' }),
      endT + 0.02,
    )
    .to(cursor, { press: 0.8, duration: 0.05, yoyo: true, repeat: 1 }, endT + 0.3)
    .to(
      panel,
      { opacity: 0, scale: 0.5, y: -8, duration: DUR.fast, ease: EASE.in },
      endT + 0.34,
    )
    .to(cursor.p, { x: '+=120', y: '-=60', duration: 0.3, ease: 'power2.in' }, endT + 0.4)
    .to(cursor, { alpha: 0, duration: 0.2 }, endT + 0.5);

  if (onLeave) {
    tl.getChildren(false, true, false)
      .filter((ch) => ch.startTime() >= endT + 0.4)
      .forEach((ch) => ch.kill());
    tl.call(
      () => {
        cursor.alpha = 0;
        renderCursor();
        onLeave({ x: cursor.p.x, y: cursor.p.y });
      },
      undefined,
      endT + 0.4,
    );
  }

  return tl;
}

function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return Boolean(target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
}

function isDark(): boolean {
  return document.documentElement.dataset.theme === 'dark';
}

export function syncThemeButton(): void {
  const html = document.documentElement;
  const btn = document.querySelector<HTMLButtonElement>('.theme-btn');
  const dark = html.dataset.theme === 'dark';
  if (btn) {
    const label = btn.querySelector('.theme-btn__label');
    if (label) label.textContent = dark ? 'Dark' : 'Light';
    btn.setAttribute('aria-pressed', String(dark));
    btn.setAttribute('aria-label', `Dark mode ${dark ? 'on' : 'off'} (D)`);
  }
  const bg = getComputedStyle(html).getPropertyValue('--bg').trim();
  if (bg) {
    document
      .querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
      .forEach((m) => m.setAttribute('content', bg));
  }
}

let activeTl: (gsap.core.Timeline & { cleanup: () => void }) | { progress: (v: number, s?: boolean) => void } | null = null;
let colorTransition = '';

function commitTheme(next: 'light' | 'dark', persist = true): void {
  const html = document.documentElement;
  html.dataset.theme = next;
  ALL_VARS.forEach((k) => html.style.removeProperty(k));
  html.style.removeProperty('color-scheme');
  if (persist) {
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      /* ignore */
    }
  }
  syncThemeButton();
  window.setTimeout(() => {
    html.classList.remove('is-varswitch');
    html.style.removeProperty('transition');
  }, 320);
}

export function setTheme(next: 'light' | 'dark', persist = true): void {
  const html = document.documentElement;
  const btn = document.querySelector<HTMLButtonElement>('.theme-btn');
  if (activeTl) {
    activeTl.progress(1, false);
    return;
  }
  if (html.dataset.theme === next || html.classList.contains('is-transitioning')) return;
  if (persist) trackEvent('theme_toggle', { theme: next });
  if (prefersReduced() || !btn) {
    commitTheme(next, persist);
    return;
  }

  const start = (hook: ThemeHandoffHook | null, from: ThemeHandoffResult | null) => {
    html.classList.add('is-varswitch');
    if (colorTransition) html.style.transition = colorTransition;
    const tl = playVariablesPanel({
      button: btn,
      to: next,
      from,
      onVariable: (css, value) => {
        html.style.setProperty(css, value);
        if (css === '--bg') html.style.colorScheme = next;
      },
      onDone: () => commitTheme(next, persist),
      onLeave: from && hook ? (pos) => hook.back(pos) : null,
    });
    activeTl = tl;
    tl.eventCallback('onComplete', () => {
      tl.cleanup();
      activeTl = null;
    });
  };

  if (!handoffHook) {
    start(null, null);
    return;
  }

  const hook = handoffHook;
  activeTl = { progress: () => {} };
  let timer = 0;
  const guard = new Promise<never>((_, reject) => {
    timer = window.setTimeout(() => reject(new Error('handoff timeout')), 2500);
  });
  Promise.race([hook.fetch(btn), guard])
    .finally(() => clearTimeout(timer))
    .then(
      (res) => {
        activeTl = null;
        start(hook, res);
      },
      () => {
        activeTl = null;
        start(null, null);
      },
    );
}

export function toggleTheme(): void {
  setTheme(isDark() ? 'light' : 'dark', true);
}

export function initTheme(): void {
  const html = document.documentElement;
  // Light mode default when no explicit user choice is saved in localStorage
  if (!html.dataset.theme) {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(THEME_KEY);
    } catch {
      /* ignore */
    }
    html.dataset.theme = saved === 'dark' ? 'dark' : 'light';
  }
  syncThemeButton();

  const tokens = readTokens();
  colorTransition = ALL_VARS.filter((name) => {
    const val = tokens[name]?.light;
    if (!val || !CSS.supports('color', val)) return false;
    try {
      CSS.registerProperty({
        name,
        syntax: '<color>',
        inherits: true,
        initialValue: val,
      });
    } catch {
      /* already registered */
    }
    return true;
  })
    .map((name) => `${name} .28s`)
    .join(', ');

  document.addEventListener('click', (event) => {
    const target = event.target as HTMLElement | null;
    if (target?.closest('.theme-btn')) toggleTheme();
  });
  document.addEventListener('keydown', (event) => {
    if (
      event.key.toLowerCase() !== 'd' ||
      event.repeat ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      isEditable(event.target)
    ) {
      return;
    }
    event.preventDefault();
    toggleTheme();
  });
}
