import {
  gsap,
  EASE,
  DUR,
  POP_SCALE,
  BP,
  COMMENTS_CFG,
  FILE_PAGES,
  PAGES,
  type PageDef,
  createEl,
  idle,
  moveBefore,
  prefersReduced,
  isLowSpec,
} from './motion';
import { agentInfo, agentLook, applyGait, createBlobDataUri, createBlobEl } from './blob';
import {
  CHAOS_DEFAULT_CURSORS,
  createCursors,
  initPointerTracker,
  pointerState,
  shuffle,
  type FakeCursor,
} from './crew';

const LOADER_KEY = 'pf.loader.v1';
const GRID_STEP = 24;
const AVOID_RADIUS = 120;
const AVOID_PUSH = 44;

const pageFor = (ns: string): PageDef =>
  PAGES.find((p) => p.ns === ns) || PAGES[0];

export function resolveNamespace(pathname: string, fallback = 'home'): string {
  const norm = pathname.endsWith('/') ? pathname : `${pathname}/`;
  if (norm === '/' || norm === '/index.html/') return 'home';
  if (norm === '/work/') return 'work';
  if (norm === '/about/') return 'about';
  const match = PAGES.find((p) => p.path && norm === p.path);
  return match?.ns ?? fallback;
}

// --- Snapshot cache so neighboring frames on the Figma canvas show REAL miniature page art ---

const snapshotCache = new Map<string, HTMLElement>();
const inflightPrefetch = new Set<string>();

function sanitizeSnapshot(el: HTMLElement): HTMLElement {
  const clone = el.cloneNode(true) as HTMLElement;
  clone.removeAttribute('id');
  clone.removeAttribute('data-barba');
  clone.removeAttribute('data-barba-namespace');
  clone.removeAttribute('tabindex');
  clone.classList.add('cv-page');
  clone.classList.remove('is-hero', 'is-dealing');
  clone.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
  clone.querySelectorAll('[tabindex]').forEach((n) => n.removeAttribute('tabindex'));
  clone.querySelectorAll('script').forEach((n) => n.remove());
  clone.querySelectorAll<HTMLImageElement>('img[data-blob]').forEach((img) => {
    if (!img.src && img.dataset.blob) img.src = createBlobDataUri(img.dataset.blob);
  });
  clone.querySelectorAll<HTMLElement>('.team__face').forEach((face) => {
    const card = face.closest<HTMLElement>('[data-agent]');
    if (card && !card.hasAttribute('data-human') && !face.querySelector('svg,img')) {
      face.append(createBlobEl(card.dataset.agent || 'Agent', { look: agentLook(card.dataset.agent || '') }));
    }
  });
  // Ensure work cards and hero stay cleanly visible inside canvas preview
  clone.querySelectorAll<HTMLImageElement>('img').forEach((img, idx) => {
    if (idx < 4) img.setAttribute('loading', 'eager');
    img.setAttribute('decoding', 'sync');
  });
  clone.querySelectorAll<HTMLElement>('.work, .hero__inner > *').forEach((n) => {
    n.style.opacity = '1';
    n.style.visibility = 'visible';
  });
  clone.style.pointerEvents = 'none';
  return clone;
}

export function rememberPageSnapshot(ns: string, container: HTMLElement): void {
  if (!ns || !container) return;
  snapshotCache.set(ns, sanitizeSnapshot(container));
}

function getSnapshot(ns: string): HTMLElement | null {
  const cached = snapshotCache.get(ns);
  return cached ? (cached.cloneNode(true) as HTMLElement) : null;
}

export function prefetchCanvasSnapshots(): void {
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (conn?.saveData || (conn?.effectiveType && /2g|3g/i.test(conn.effectiveType))) return;
  idle(() => {
    const currentNs = document.querySelector<HTMLElement>('[data-barba="container"]')?.dataset.barbaNamespace;
    // On home/about, only warm primary sibling pages; warm case studies once on /work/ or a case page
    const wantCases = currentNs === 'work' || currentNs?.startsWith('project');
    const targets = PAGES.filter(
      (p) => p.path && !snapshotCache.has(p.ns) && (wantCases || p.fp === 'site'),
    );
    targets.forEach((p, idx) => {
      if (!p.path || inflightPrefetch.has(p.ns)) return;
      inflightPrefetch.add(p.ns);
      window.setTimeout(() => {
        fetch(p.path!, { credentials: 'same-origin', priority: 'low' } as RequestInit)
          .then((res) => (res.ok ? res.text() : null))
          .then((html) => {
            if (!html) return;
            const doc = new DOMParser().parseFromString(html, 'text/html');
            const c = doc.querySelector<HTMLElement>('[data-barba="container"]');
            if (c) snapshotCache.set(p.ns, sanitizeSnapshot(c));
          })
          .catch(() => {
            /* offline */
          });
      }, 900 + idx * 350);
    });
  });
}

function makePlaceholder(page: PageDef): HTMLElement {
  return createEl(
    'div',
    { class: 'cv-ph' },
    createEl('div', { class: 'cv-ph__title' }, page.title),
    createEl('div', { class: 'cv-ph__rect' }),
    createEl(
      'div',
      { class: 'cv-ph__row' },
      createEl('div', { class: 'cv-ph__rect' }),
      createEl('div', { class: 'cv-ph__rect' }),
      createEl('div', { class: 'cv-ph__rect' }),
    ),
  );
}

// --- FakeCursors choreographed actions (selector / mover / resizer / stroller) ---

type FrameRect = { x: number; y: number; w: number; h: number };
type FrameOffset = { dx: number; dy: number; dw: number; dh: number };
type ActionCtx = {
  to: FrameRect;
  k: number;
  frame: FrameOffset;
  neighbour: FrameRect | null;
  onSelect: () => void;
};

const CURSOR_ACTIONS = {
  selector(c: FakeCursor, { to, k, onSelect }: ActionCtx) {
    const pt = {
      x: to.x + to.w * gsap.utils.random(0.35, 0.6),
      y: to.y + to.h * gsap.utils.random(0.3, 0.55),
    };
    return gsap
      .timeline()
      .set(c.p, { x: pt.x - 520 * k, y: pt.y + 320 * k })
      .to(c, { alpha: 1, duration: 0.12 }, 0)
      .to(
        c.p,
        applyGait(
          c.name,
          {
            motionPath: { path: [{ x: pt.x - 200 * k, y: pt.y + 60 * k }, pt], curviness: 1.2 },
            duration: 0.42,
            ease: 'power2.out',
          },
          { k },
        ),
        0,
      )
      .to(c, { press: 0.82, duration: 0.06, yoyo: true, repeat: 1 }, '+=0.04')
      .add(onSelect, '<');
  },
  mover(c: FakeCursor, { to, k, frame }: ActionCtx) {
    const pt = { x: to.x + to.w * 0.5, y: to.y + 10 * k };
    return gsap
      .timeline()
      .set(c.p, { x: pt.x + 600 * k, y: pt.y - 260 * k })
      .to(c, { alpha: 1, duration: 0.12 }, 0)
      .to(
        c.p,
        applyGait(
          c.name,
          {
            motionPath: { path: [{ x: pt.x + 220 * k, y: pt.y - 70 * k }, pt], curviness: 1.2 },
            duration: 0.36,
            ease: 'power2.out',
          },
          { k },
        ),
        0,
      )
      .to(c, { press: 0.82, duration: 0.06 })
      .addLabel('drag')
      .to(c.p, { x: `+=${12 * k}`, duration: 0.16, ease: 'power2.inOut' }, 'drag+=0.03')
      .to(frame, { dx: 12 * k, duration: 0.16, ease: 'power2.inOut' }, 'drag+=0.03')
      .to(c.p, { x: `-=${12 * k}`, duration: 0.16, ease: 'power2.inOut' }, '+=0.05')
      .to(frame, { dx: 0, duration: 0.16, ease: 'power2.inOut' }, '<')
      .to(c, { press: 1, duration: 0.06 });
  },
  resizer(c: FakeCursor, { to, k, frame }: ActionCtx) {
    const pt = { x: to.x + to.w, y: to.y + to.h };
    return gsap
      .timeline()
      .set(c.p, { x: pt.x + 420 * k, y: pt.y + 300 * k })
      .to(c, { alpha: 1, duration: 0.12 }, 0)
      .to(
        c.p,
        applyGait(
          c.name,
          {
            motionPath: { path: [{ x: pt.x + 160 * k, y: pt.y + 40 * k }, pt], curviness: 1.2 },
            duration: 0.38,
            ease: 'power2.out',
          },
          { k },
        ),
        0,
      )
      .to(c, { press: 0.82, duration: 0.06 })
      .to(c.p, { x: `+=${10 * k}`, y: `+=${7 * k}`, duration: 0.16, ease: 'power2.out' })
      .to(frame, { dw: 10 * k, dh: 7 * k, duration: 0.16, ease: 'power2.out' }, '<')
      .to(c, { press: 1, duration: 0.05 })
      .to(c.p, { x: `-=${10 * k}`, y: `-=${7 * k}`, duration: 0.3, ease: 'elastic.out(1, 0.45)' })
      .to(frame, { dw: 0, dh: 0, duration: 0.3, ease: 'elastic.out(1, 0.45)' }, '<');
  },
  stroller(c: FakeCursor, { to, neighbour, k }: ActionCtx) {
    const nb = neighbour || { x: to.x + to.w + 240, y: to.y, w: to.w, h: to.h };
    const pt = { x: nb.x + nb.w * 0.4, y: nb.y + nb.h * 0.6 };
    return gsap
      .timeline()
      .set(c.p, { x: to.x + to.w * 0.2, y: to.y + to.h + 380 * k })
      .to(c, { alpha: 1, duration: 0.12 }, 0)
      .to(
        c.p,
        applyGait(
          c.name,
          {
            motionPath: {
              path: [
                { x: to.x + to.w * 0.6, y: to.y + to.h + 60 * k },
                { x: pt.x - 80 * k, y: pt.y + 40 * k },
                pt,
              ],
              curviness: 1.2,
            },
            duration: 0.62,
            ease: 'power1.inOut',
          },
          { k },
        ),
        0,
      );
  },
};

function pickActions() {
  const extras = shuffle(['mover', 'resizer', 'stroller'] as const).slice(0, Math.random() < 0.5 ? 1 : 2);
  return ['selector' as const, ...extras].map((k) => CURSOR_ACTIONS[k]);
}

type StageCursor = FakeCursor & {
  o?: { x: number; y: number };
  v?: { x: number; y: number };
  last?: { x: number; y: number };
  dir?: { x: number; y: number } | null;
};

interface StageFrame {
  page: PageDef;
  rect: FrameRect;
  el: HTMLElement;
  label: HTMLElement;
}

class CanvasStage {
  root: HTMLElement;
  bg!: HTMLElement;
  grid!: HTMLElement;
  camera!: HTMLElement;
  ui!: HTMLElement;
  W = innerWidth;
  H = innerHeight;
  cross = false;
  fpFrom: 'site' | 'cases' = 'site';
  fpTo: 'site' | 'cases' = 'site';
  pageAlpha: Record<'site' | 'cases', number> = { site: 1, cases: 1 };
  frames = new Map<string, StageFrame>();
  edges: HTMLElement[] = [];
  handles: HTMLElement[] = [];
  selParts: HTMLElement[] = [];
  dim!: HTMLElement;
  dimW = 0;
  cursors: StageCursor[] = [];
  selOnTo = false;
  from?: StageFrame;
  to!: StageFrame;
  cam = { fx: 0, fy: 0, z: 0, zr: 0 };
  sel = { x: 0, y: 0, w: 0, h: 0, alpha: 0, pulse: 0 };
  toFrame: FrameOffset = { dx: 0, dy: 0, dw: 0, dh: 0 };
  uiAlpha = { v: 1 };
  avatars: HTMLElement | null = null;
  private measuredW: number | null = null;

  constructor(root: HTMLElement) {
    this.root = root;
  }

  measure(): void {
    this.measuredW = document.documentElement.offsetWidth || innerWidth;
  }

  build(opts: {
    from: string | null;
    to: string;
    fromContainer: HTMLElement | null;
    toContainer: HTMLElement | null;
    fromScroll: number;
    toScroll: number;
    solo?: boolean;
  }): void {
    const W = this.measuredW ?? (document.documentElement.offsetWidth || innerWidth);
    this.measuredW = null;
    const H = innerHeight;
    this.W = W;
    this.H = H;

    this.root.replaceChildren();
    this.bg = createEl('div', { class: 'cv-bg' });
    this.grid = createEl('div', { class: 'cv-grid' });
    this.camera = createEl('div', { class: 'cv-camera' });
    this.ui = createEl('div', { class: 'cv-ui' });
    this.root.append(this.bg, this.grid, this.camera, this.ui);

    const toPage = pageFor(opts.to);
    const fromPage = opts.from ? pageFor(opts.from) : toPage;
    this.fpFrom = fromPage.fp;
    this.fpTo = toPage.fp;
    this.cross = this.fpFrom !== this.fpTo;
    this.pageAlpha = {
      site: this.fpFrom === 'site' || !this.cross ? 1 : 0,
      cases: this.fpFrom === 'cases' || !this.cross ? 1 : 0,
    };

    this.frames.clear();
    for (const p of PAGES) {
      if (opts.solo && p.ns !== opts.to) continue;
      if ((p.fp !== this.fpFrom && p.fp !== this.fpTo) || !p.path) continue;
      const rect: FrameRect = { x: p.col * (W + 240), y: p.row * (H + 240), w: W, h: H };
      const el = createEl('div', {
        class: 'cv-frame',
        'data-ns': p.ns,
        style: { left: `${rect.x}px`, top: `${rect.y}px`, width: `${W}px`, height: `${H}px` },
      });
      if (p.ns !== opts.from && !(p.ns === opts.to && opts.toContainer)) {
        el.append(getSnapshot(p.ns) || makePlaceholder(p));
      }
      const label = createEl('div', { class: 'cv-label' }, p.title);
      this.ui.append(label);
      this.camera.append(el);
      this.frames.set(p.ns, { page: p, rect, el, label });
    }

    const fromFrame = opts.from ? this.frames.get(opts.from) : undefined;
    if (fromFrame && opts.fromContainer) {
      fromFrame.el.append(opts.fromContainer);
      Object.assign(opts.fromContainer.style, {
        top: `${-opts.fromScroll}px`,
        width: `${W}px`,
        position: 'absolute',
      });
    }

    const toFrame = this.frames.get(opts.to) || [...this.frames.values()][0];
    if (opts.toContainer) {
      toFrame.el.append(opts.toContainer);
      Object.assign(opts.toContainer.style, {
        top: `${-opts.toScroll}px`,
        width: `${W}px`,
        position: 'absolute',
        visibility: 'visible',
        opacity: '1',
      });
    }

    this.edges = Array.from({ length: 4 }, () => createEl('div', { class: 'cv-edge' }));
    this.handles = Array.from({ length: 4 }, () => createEl('div', { class: 'cv-handle' }));
    this.selParts = [...this.edges, ...this.handles];
    this.dim = createEl('div', { class: 'cv-dim' }, `${W} × ${H}`);
    this.ui.append(...this.edges, ...this.handles, this.dim);

    this.cursors = [];
    this.selOnTo = false;
    this.from = fromFrame;
    this.to = toFrame;
    const base = (fromFrame || toFrame).rect;
    this.cam = { fx: base.x + W / 2, fy: base.y + H / 2, z: 0, zr: 0 };
    this.sel = { ...base, alpha: 0, pulse: 0 };
    this.toFrame = { dx: 0, dy: 0, dw: 0, dh: 0 };
    this.uiAlpha = { v: 1 };
    this.dimW = 0;

    this.root.classList.add('is-active');
    this.camera.style.willChange = this.grid.style.willChange = 'transform';
    this.render();
  }

  project() {
    const s = Math.exp(this.cam.z + this.cam.zr);
    return { s, x: this.W / 2 - this.cam.fx * s, y: this.H / 2 - this.cam.fy * s };
  }

  private avoid(c: StageCursor, sx: number, sy: number) {
    const o = (c.o ??= { x: 0, y: 0 });
    const v = (c.v ??= { x: 0, y: 0 });
    const k = 1 - 0.7 ** gsap.ticker.deltaRatio();
    if (c.last) {
      v.x += (sx - c.last.x - v.x) * k;
      v.y += (sy - c.last.y - v.y) * k;
    }
    c.last = { x: sx, y: sy };
    let tx = 0;
    let ty = 0;
    const dx = sx - pointerState.x;
    const dy = sy - pointerState.y;
    const dist = Math.hypot(dx, dy);
    if (pointerState.on && dist < AVOID_RADIUS) {
      if (!c.dir) {
        const sp = Math.hypot(v.x, v.y);
        if (sp > 0.5) {
          const side = Math.sign(v.x * dy - v.y * dx) || 1;
          c.dir = { x: (-v.y / sp) * side, y: (v.x / sp) * side };
        } else {
          c.dir = { x: dx / (dist || 1), y: dy / (dist || 1) };
        }
      }
      const u = 1 - dist / AVOID_RADIUS;
      const w = u * u * (3 - 2 * u);
      tx = c.dir.x * AVOID_PUSH * w;
      ty = c.dir.y * AVOID_PUSH * w;
    } else {
      c.dir = null;
    }
    o.x += (tx - o.x) * k;
    o.y += (ty - o.y) * k;
  }

  render = (): void => {
    const { s, x, y } = this.project();
    const dpr = devicePixelRatio || 1;
    const snap = (n: number) => Math.round(n * dpr) / dpr;
    this.camera.style.transform = `translate3d(${snap(x)}px, ${snap(y)}px, 0) scale(${s})`;
    const gx = (((x % GRID_STEP) + GRID_STEP) % GRID_STEP) - GRID_STEP;
    const gy = (((y % GRID_STEP) + GRID_STEP) % GRID_STEP) - GRID_STEP;
    this.grid.style.transform = `translate3d(${snap(gx)}px, ${snap(gy)}px, 0)`;

    const ua = this.uiAlpha.v;
    for (const f of this.frames.values()) {
      const pa = this.pageAlpha[f.page.fp];
      f.label.style.transform = `translate3d(${Math.round(x + f.rect.x * s)}px, ${Math.round(y + f.rect.y * s - 20)}px, 0)`;
      f.label.style.opacity = String(ua * pa);
      f.el.style.opacity = String(pa);
      f.el.style.visibility = pa > 0.001 ? 'visible' : 'hidden';
    }

    const tf = this.toFrame;
    this.to.el.style.transform =
      tf.dx || tf.dy || tf.dw || tf.dh
        ? `translate(${tf.dx}px, ${tf.dy}px) scale(${(this.W + tf.dw) / this.W}, ${(this.H + tf.dh) / this.H})`
        : '';

    const o = this.selOnTo ? tf : { dx: 0, dy: 0, dw: 0, dh: 0 };
    const sx = Math.round(x + (this.sel.x + o.dx) * s);
    const sy = Math.round(y + (this.sel.y + o.dy) * s);
    const sw = Math.round((this.sel.w + o.dw) * s);
    const sh = Math.round((this.sel.h + o.dh) * s);
    const ma = this.sel.alpha * ua;

    const [eT, eR, eB, eL] = this.edges;
    eT.style.transform = `translate3d(${sx}px, ${sy}px, 0) scale(${sw}, 1)`;
    eB.style.transform = `translate3d(${sx}px, ${sy + sh - 1}px, 0) scale(${sw}, 1)`;
    eL.style.transform = `translate3d(${sx}px, ${sy}px, 0) scale(1, ${sh})`;
    eR.style.transform = `translate3d(${sx + sw - 1}px, ${sy}px, 0) scale(1, ${sh})`;

    const hs = 1 + this.sel.pulse * 0.5;
    const [h0, h1, h2, h3] = this.handles;
    h0.style.transform = `translate3d(${sx - 4}px, ${sy - 4}px, 0) scale(${hs})`;
    h1.style.transform = `translate3d(${sx + sw - 4}px, ${sy - 4}px, 0) scale(${hs})`;
    h2.style.transform = `translate3d(${sx - 4}px, ${sy + sh - 4}px, 0) scale(${hs})`;
    h3.style.transform = `translate3d(${sx + sw - 4}px, ${sy + sh - 4}px, 0) scale(${hs})`;

    for (const part of this.selParts) part.style.opacity = String(ma);
    if (!this.dimW && ma > 0) this.dimW = this.dim.offsetWidth;
    this.dim.style.transform = `translate3d(${Math.round(sx + sw / 2 - this.dimW / 2)}px, ${sy + sh + 8}px, 0)`;
    this.dim.style.opacity = String(ma);

    const active = this.selOnTo ? this.to : this.from;
    for (const f of this.frames.values()) {
      f.label.classList.toggle('is-selected', ma > 0.01 && f === active);
    }

    for (const c of this.cursors) {
      this.avoid(c, x + c.p.x * s, y + c.p.y * s);
      c.el.style.transform = `translate3d(${x + c.p.x * s + (c.o?.x ?? 0)}px, ${y + c.p.y * s + (c.o?.y ?? 0)}px, 0) scale(${c.press})`;
      c.el.style.opacity = String(c.alpha * ua);
    }
  };

  private neighbourOf(f: StageFrame): FrameRect | null {
    for (const other of this.frames.values()) {
      if (other !== f && other !== this.from && other.page.row === f.page.row && Math.abs(other.page.col - f.page.col) === 1) {
        return other.rect;
      }
    }
    return null;
  }

  loaderTimeline(): gsap.core.Timeline {
    const { W, H } = this;
    const to = this.to.rect;
    const z0 = W < BP.tablet ? 0.6 : 0.52;
    const z1 = W < BP.tablet ? 0.65 : 0.57;
    const k = 1 / z0;
    const tl = gsap.timeline({ paused: true, defaults: { overwrite: false } });
    const holdEnd = 2.45;
    // Allow carried elements and selection badges to enter from outside the Home frame edge,
    // while keeping below-the-fold sections hidden so only the Hero frame shows on the canvas
    this.to.el.style.overflow = 'visible';
    this.to.el.style.contain = 'none';
    this.to.el.querySelectorAll<HTMLElement>('.works, .big-footer').forEach((sec) => {
      sec.style.display = 'none';
    });

    tl.set(this.bg, { autoAlpha: 1 }, 0)
      .set(this.cam, { fx: to.x + W / 2, fy: to.y + H / 2, z: Math.log(z0) }, 0)
      .fromTo(this.uiAlpha, { v: 0 }, { v: 1, duration: 0.2, ease: 'none' }, 0.05)
      .to(this.cam, { z: Math.log(z1), duration: holdEnd, ease: 'sine.inOut' }, 0);

    // Use all 5 Spider-Verse agents (top-right presence bar shows Deepan + 3 + "+2")
    const names = CHAOS_DEFAULT_CURSORS.slice(0, 5);
    this.cursors = createCursors(
      this.ui,
      names.length,
      names.map((n) => ({ name: n, color: agentInfo(n)?.color, face: createBlobEl(n, { look: agentLook(n) }) })),
    );

    const visAv = innerWidth <= BP.phone ? 2 : 3;
    this.avatars = createEl(
      'div',
      { class: 'ab-presence ui-panel cv-avatars', 'aria-hidden': 'true' },
      createEl(
        'span',
        { class: 'ab-av ab-av--me', style: { '--c': 'var(--accent)' } },
        createEl('img', { src: COMMENTS_CFG.owner.avatar, alt: '', width: 26, height: 26, decoding: 'async' }),
      ),
      ...this.cursors.slice(0, visAv).map((c) =>
        createEl(
          'span',
          { class: 'ab-av', style: { '--c': c.el.style.getPropertyValue('--c') } },
          createBlobEl(c.name, { look: agentLook(c.name) }),
        ),
      ),
      this.cursors.length > visAv
        ? createEl('span', { class: 'ab-av ab-av--more' }, `+${this.cursors.length - visAv}`)
        : null,
    );
    this.root.append(this.avatars);
    tl.from(this.avatars, { autoAlpha: 0, duration: DUR.base, ease: EASE.out }, 0.08).from(
      this.avatars.children,
      { scale: POP_SCALE, opacity: 0, duration: DUR.base, ease: EASE.pop, stagger: 0.05 },
      0.12,
    );

    const [noir, punk, miles, india, peter] = this.cursors;

    // Step 1: Spider-Man Noir selects the Home frame (blue border + W × H pill)
    const corner = { x: to.x + 18 * k, y: to.y - 8 * k };
    this.selOnTo = true;
    tl.set(noir.p, { x: corner.x - 240 * k, y: corner.y - 100 * k }, 0)
      .to(noir, { alpha: 1, duration: 0.1 }, 0)
      .to(
        noir.p,
        {
          motionPath: { path: [{ x: corner.x - 70 * k, y: corner.y - 26 * k }, corner], curviness: 1.2 },
          duration: 0.24,
          ease: 'power2.out',
        },
        0,
      )
      .to(noir, { press: 0.82, duration: 0.05, yoyo: true, repeat: 1 }, 0.24)
      .add(() => {
        gsap
          .timeline()
          .to(this.sel, { alpha: 1, duration: 0.12, ease: 'none' })
          .to(this.sel, { pulse: 1, duration: 0.08, yoyo: true, repeat: 1, ease: 'power1.inOut' });
      }, 0.26);

    // Measure unscaled element rects relative to this.to.el before camera transform updates
    const frameRect = this.to.el.getBoundingClientRect();
    const scaleX = frameRect.width > 0 ? frameRect.width / W : 1;
    const localBox = (el: HTMLElement) => {
      const r = el.getBoundingClientRect();
      return {
        x: (r.left - frameRect.left) / scaleX,
        y: (r.top - frameRect.top) / scaleX,
        w: r.width / scaleX,
        h: r.height / scaleX,
      };
    };

    const makeLoaderSel = (cur: StageCursor, box: { x: number; y: number; w: number; h: number }) => {
      const color = agentInfo(cur.name)?.color || 'var(--accent)';
      const badgeFont = Math.round(11 * k);
      const padX = Math.round(6 * k);
      const padY = Math.round(2 * k);
      const hs = Math.round(8 * k);
      const sel = createEl(
        'div',
        {
          class: 'chaos-sel',
          style: {
            position: 'absolute',
            left: `${box.x}px`,
            top: `${box.y}px`,
            width: `${box.w}px`,
            height: `${box.h}px`,
            '--c': color,
            borderWidth: `${Math.max(1.5, Math.round(1.5 * k * 10) / 10)}px`,
            opacity: '0',
            pointerEvents: 'none',
            zIndex: '4',
          },
        },
        createEl(
          'span',
          {
            style: {
              fontSize: `${badgeFont}px`,
              padding: `${padY}px ${padX}px`,
              borderRadius: `${Math.round(5 * k)}px`,
              top: `${Math.round(-badgeFont - padY * 2 - 4 * k)}px`,
              left: '0px',
            },
          },
          cur.name,
        ),
        ...(['tl', 'tr', 'bl', 'br'] as const).map((pos) =>
          createEl('i', {
            class: `chaos-sel__h chaos-sel__h--${pos}`,
            style: { width: `${hs}px`, height: `${hs}px`, margin: `${-hs / 2}px` },
          }),
        ),
      );
      this.to.el.append(sel);
      return sel;
    };

    // Hide hero parts initially and carry them into place with live agent selection boxes
    const carry = (
      cur: StageCursor,
      el: HTMLElement | null,
      startAt: number,
      dur: number,
      dx: number,
      dy: number,
      linger = 0.28,
      firstAppear = false,
      grabFx = 0.55,
      grabFy = 0.75,
    ) => {
      if (!el) return;
      const box = localBox(el);
      if (box.w < 4 || box.h < 4) return;
      const sel = makeLoaderSel(cur, box);
      gsap.set(el, { opacity: 0, x: dx, y: dy, scale: 1.06 });
      gsap.set(sel, { opacity: 0, x: dx, y: dy });

      const grabX = to.x + box.x + box.w * grabFx;
      const grabY = to.y + box.y + box.h * grabFy;
      const startX = grabX + dx;
      const startY = grabY + dy;

      if (firstAppear) {
        tl.set(cur.p, { x: startX, y: startY }, 0)
          .to(cur, { alpha: 1, duration: 0.1 }, startAt);
      } else {
        tl.to(cur.p, { x: startX, y: startY, duration: Math.min(0.28, Math.max(0.18, startAt * 0.45)), ease: 'power2.out' }, Math.max(0, startAt - 0.24));
      }

      tl.to(el, { opacity: 1, duration: 0.12, ease: 'none' }, startAt)
        .to(sel, { opacity: 1, duration: 0.12, ease: 'none' }, startAt)
        .to(cur, { press: 0.85, duration: 0.06 }, startAt)
        .to(
          el,
          { x: 0, y: 0, scale: 1, duration: dur, ease: 'power3.out' },
          startAt,
        )
        .to(sel, { x: 0, y: 0, duration: dur, ease: 'power3.out' }, startAt)
        .to(cur.p, { x: grabX, y: grabY, duration: dur, ease: 'power3.out' }, startAt)
        .to(cur, { press: 1, duration: 0.08 }, startAt + dur)
        .to(sel, { opacity: 0, duration: 0.22, ease: 'power1.in' }, startAt + dur + linger);
    };

    const floatObjs = [...this.to.el.querySelectorAll<HTMLElement>('.hero__objects .float-obj')];
    const heroTitle = this.to.el.querySelector<HTMLElement>('.hero__title');
    const heroCta = this.to.el.querySelector<HTMLElement>('.hero__cta');
    const isNarrow = W < BP.tablet;
    const d = isNarrow ? 0.55 : 1;

    // 1. Spider-Man Noir places keyboard (top-left) right after selecting the frame
    carry(noir, floatObjs[0] || null, 0.36, 0.58, -110 * d, -70 * d, 0.35, false, 0.58, 0.8);
    // 2. Spider-Punk carries in the hero title (amber selection box)
    carry(punk, heroTitle, 0.22, 0.62, -160 * d, 30 * d, 1.05, true, 0.65, 0.6);
    // 3. Spider-Man India flies in Antigravity (top-center)
    carry(india, floatObjs[1] || null, 0.42, 0.64, 150 * d, -140 * d, 0.45, true, 0.5, 0.85);
    // 4. Miles Morales drops in the CTA buttons (cyan selection box)
    carry(miles, heroCta, 0.54, 0.58, 120 * d, 110 * d, 0.9, true, 0.78, 0.55);
    // 5. Peter Parker swings in Headphones (bottom-right)
    carry(peter, floatObjs[4] || null, 0.72, 0.66, 170 * d, 120 * d, 0.42, true, 0.45, 0.82);
    // 6. Spider-Man Noir slides down and drops Claude Code (bottom-left)
    carry(noir, floatObjs[3] || null, 1.18, 0.58, -150 * d, 110 * d, 0.45, false, 0.5, 0.8);
    // 7. Spider-Man India zips across with Spotify (mid-right)
    carry(india, floatObjs[2] || null, 1.32, 0.58, 180 * d, -40 * d, 0.45, false, 0.48, 0.82);

    // Scatter cursors off frame just before zooming in
    this.cursors.forEach((c, i) => {
      tl.to(
        c.p,
        {
          x: `+=${(i % 2 ? 1 : -1) * 180 * k}`,
          y: `+=${(i < 2 ? -1 : 1) * 130 * k}`,
          duration: 0.42,
          ease: 'power2.in',
        },
        holdEnd - 0.34,
      );
    });

    tl.to(this.cam, { z: 0, zr: 0, fx: to.x + W / 2, fy: to.y + H / 2, duration: 0.7, ease: EASE.zoomIn }, holdEnd)
      .to(this.uiAlpha, { v: 0, duration: 0.2, ease: 'power1.in' }, holdEnd)
      .to(this.avatars, { opacity: 0, duration: 0.2 }, holdEnd);

    gsap.ticker.add(this.render);
    return tl;
  }

  transitionTimeline(opts: { onNavSwitch?: () => void }): gsap.core.Timeline {
    if (this.cross) return this.pageSwitchTimeline(opts);
    const { W, H } = this;
    const zoomFloor = W < BP.tablet ? 0.42 : 0.28;
    const zOut = Math.log(zoomFloor);
    const zDip = Math.log((zoomFloor * 0.24) / 0.28) - zOut;
    const to = this.to.rect;
    const k = 1 / zoomFloor;
    const tl = gsap.timeline({ paused: true, defaults: { overwrite: false } });

    const tOut = 0.55;
    const tPanAt = 0.45;
    const tPan = 0.6;
    const tZoomAt = 1.25;
    const tZoom = 0.6;

    tl.fromTo(this.bg, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.1, ease: 'power1.out' }, 0);
    if (this.from) {
      tl.fromTo(this.cam, { z: 0 }, { z: zOut, duration: tOut, ease: EASE.zoomOut }, 0)
        .to(this.sel, { alpha: 1, duration: 0.12, ease: 'none' }, 0.35)
        .fromTo(this.uiAlpha, { v: 0 }, { v: 1, duration: 0.15, ease: 'none' }, 0.3);
    } else {
      tl.set(this.cam, { z: zOut }, 0);
    }

    tl.to(this.cam, { fx: to.x + W / 2, fy: to.y + H / 2, duration: tPan, ease: 'power2.inOut' }, tPanAt)
      .to(this.cam, { zr: zDip, duration: tPan / 2, ease: 'sine.out' }, tPanAt)
      .to(this.cam, { zr: 0, duration: tPan / 2, ease: 'sine.in' }, tPanAt + tPan / 2);

    const selectTo = () => {
      const prev = { ...this.sel };
      this.selOnTo = true;
      gsap
        .timeline()
        .fromTo(
          this.sel,
          { x: prev.x, y: prev.y, w: prev.w, h: prev.h },
          { x: to.x, y: to.y, w: to.w, h: to.h, alpha: 1, duration: 0.28, ease: 'power3.inOut' },
        )
        .to(this.sel, { pulse: 1, duration: 0.08, yoyo: true, repeat: 1, ease: 'power1.inOut' });
    };

    const actions = pickActions().slice(0, isLowSpec() ? 1 : undefined);
    this.cursors = createCursors(
      this.ui,
      actions.length,
      shuffle(CHAOS_DEFAULT_CURSORS).slice(0, actions.length).map((n) => ({
        name: n,
        color: agentInfo(n)?.color,
        face: createBlobEl(n, { look: agentLook(n) }),
      })),
    );
    let selected = false;
    const ctx: ActionCtx = {
      to,
      k,
      frame: this.toFrame,
      neighbour: this.neighbourOf(this.to),
      onSelect: () => {
        if (!selected) {
          selected = true;
          selectTo();
        }
      },
    };
    actions.forEach((act, i) => tl.add(act(this.cursors[i], ctx), 0.5 + i * 0.12));
    tl.add(() => ctx.onSelect(), 1);
    this.cursors.forEach((c, i) => {
      tl.to(c.p, { x: `+=${(i % 2 ? -1 : 1) * 160 * k}`, y: `+=${120 * k}`, duration: 0.35, ease: 'power2.in' }, tZoomAt - 0.02);
    });

    if (opts.onNavSwitch) tl.call(opts.onNavSwitch, undefined, tPanAt + tPan * 0.55);

    tl.to(this.toFrame, { dx: 0, dy: 0, dw: 0, dh: 0, duration: 0.12 }, tZoomAt)
      .to(this.cam, { z: 0, zr: 0, fx: to.x + W / 2, fy: to.y + H / 2, duration: tZoom, ease: EASE.zoomIn }, tZoomAt)
      .to(this.uiAlpha, { v: 0, duration: 0.2, ease: 'power1.in' }, tZoomAt);

    gsap.ticker.add(this.render);
    return tl;
  }

  private pageSwitchTimeline(opts: { onNavSwitch?: () => void }): gsap.core.Timeline {
    const { W, H } = this;
    const zoomFloor = W < BP.tablet ? 0.42 : 0.28;
    const zOut = Math.log(zoomFloor);
    const to = this.to;
    const tl = gsap.timeline({ paused: true, defaults: { overwrite: false } });

    const layerRows = (fp: 'site' | 'cases') =>
      PAGES.filter((p) => p.fp === fp && p.path).map((p) =>
        createEl('div', { class: 'cv-pages__layer' }, createEl('i', { 'aria-hidden': 'true' }, '#'), p.title),
      );
    const pageRows = new Map(
      FILE_PAGES.map((fp) => [
        fp.id,
        createEl('div', { class: `cv-pages__page${fp.id === this.fpFrom ? ' is-on' : ''}` }, fp.title),
      ]),
    );
    const layersHost = createEl('div', { class: 'cv-pages__layers' }, ...layerRows(this.fpFrom));
    const sidebar = createEl(
      'div',
      { class: 'cv-pages ui-panel ui-panel--lg', 'aria-hidden': 'true' },
      createEl('div', { class: 'cv-pages__file' }, createEl('b', {}, 'Folio26_27 ', createEl('span', {}, '▾')), createEl('small', {}, 'Perso')),
      createEl('div', { class: 'cv-pages__head' }, 'Pages', createEl('span', {}, '+')),
      ...pageRows.values(),
      createEl('div', { class: 'cv-pages__head cv-pages__head--layers' }, 'Layers'),
      layersHost,
    );
    const handLayer = createEl('div', { class: 'cv-ui cv-pages__hand' });
    this.root.append(sidebar, handLayer);
    const [hand] = createCursors(handLayer, 1);
    gsap.set(hand.el, { opacity: 0 });
    const targetRow = pageRows.get(this.fpTo)!;

    tl.fromTo(this.bg, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.1 }, 0)
      .fromTo(this.cam, { z: 0 }, { z: zOut, duration: 0.55, ease: EASE.zoomOut }, 0)
      .to(this.sel, { alpha: 1, duration: 0.12, ease: 'none' }, 0.3)
      .fromTo(this.uiAlpha, { v: 0 }, { v: 1, duration: 0.15, ease: 'none' }, 0.25)
      .fromTo(sidebar, { xPercent: -105 }, { xPercent: 0, duration: 0.35, ease: 'power3.out' }, 0.3)
      .call(() => {
        const r = targetRow.getBoundingClientRect();
        gsap.set(hand.el, { x: W * 0.55, y: H * 0.7, opacity: 0 });
        gsap
          .timeline()
          .to(hand.el, { opacity: 1, duration: 0.12 })
          .to(hand.el, { x: r.left + r.width * 0.35, y: r.top + r.height * 0.45, duration: 0.42, ease: 'power2.inOut' }, 0)
          .to(hand.el, { scale: 0.82, duration: 0.05, yoyo: true, repeat: 1 }, 0.46);
      }, undefined, 0.5)
      .call(() => {
        pageRows.forEach((el, id) => el.classList.toggle('is-on', id === this.fpTo));
        layersHost.replaceChildren(...layerRows(this.fpTo));
      }, undefined, 0.98)
      .to(this.pageAlpha, { [this.fpFrom]: 0, [this.fpTo]: 1, duration: 0.18, ease: 'power1.inOut' }, 1)
      .set(this.sel, { alpha: 0 }, 1)
      .to(this.cam, { fx: to.rect.x + W / 2, fy: to.rect.y + H / 2, duration: 0.3, ease: 'power2.inOut' }, 1)
      .call(() => {
        this.selOnTo = true;
        Object.assign(this.sel, to.rect);
      }, undefined, 1.18)
      .to(this.sel, { alpha: 1, duration: 0.12 }, 1.18)
      .to(this.sel, { pulse: 1, duration: 0.08, yoyo: true, repeat: 1, ease: 'power1.inOut' }, 1.3);

    if (opts.onNavSwitch) tl.call(opts.onNavSwitch, undefined, 1.05);

    tl.to(sidebar, { xPercent: -105, duration: 0.3, ease: 'power2.in' }, 1.3)
      .to(hand.el, { opacity: 0, x: '+=80', duration: 0.25, ease: 'power2.in' }, 1.3)
      .to(this.cam, { z: 0, zr: 0, fx: to.rect.x + W / 2, fy: to.rect.y + H / 2, duration: 0.6, ease: EASE.zoomIn }, 1.5)
      .to(this.uiAlpha, { v: 0, duration: 0.2, ease: 'power1.in' }, 1.5);

    gsap.ticker.add(this.render);
    return tl;
  }

  destroy(): void {
    gsap.ticker.remove(this.render);
    this.camera.style.willChange = this.grid.style.willChange = '';
    this.root.classList.remove('is-active');
    this.root.replaceChildren();
    this.frames.clear();
  }
}

// --- Public API used by main.ts ---

export function runBootCanvas(): Promise<void> {
  initPointerTracker();
  const html = document.documentElement;
  const host = document.getElementById('canvas-transition');
  const shouldBoot = html.classList.contains('is-booting') && !prefersReduced() && Boolean(host);

  if (!shouldBoot || !host) {
    html.classList.remove('is-booting', 'is-pending');
    return Promise.resolve();
  }

  try {
    sessionStorage.setItem(LOADER_KEY, '1');
  } catch {
    /* ignore */
  }

  const live = document.querySelector<HTMLElement>('[data-barba="container"]');
  const ns = live?.dataset.barbaNamespace || 'home';
  if (live) rememberPageSnapshot(ns, live);

  const stage = new CanvasStage(host);
  stage.measure();
  stage.build({
    from: null,
    to: ns,
    fromContainer: null,
    toContainer: live ? getSnapshot(ns) : null,
    fromScroll: 0,
    toScroll: 0,
    solo: true,
  });

  const tl = stage.loaderTimeline();
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(safety);
      tl.kill();
      stage.destroy();
      html.classList.remove('is-booting', 'is-pending');
      resolve();
    };
    const safety = window.setTimeout(finish, 4600);
    tl.eventCallback('onComplete', finish);
    tl.play(0);
  });
}

export async function runCanvasRouteTransition(opts: {
  fromContainer: HTMLElement;
  toContainer: HTMLElement;
  fromPath: string;
  toPath: string;
  fromScroll: number;
  toScroll: number;
  onCleanupOld: () => void;
  onNavSwitch: () => void;
  onMountNew: () => void;
}): Promise<void> {
  initPointerTracker();
  const host = document.getElementById('canvas-transition');
  const fromNs = resolveNamespace(opts.fromPath, opts.fromContainer.dataset.barbaNamespace || 'home');
  const toNs = resolveNamespace(opts.toPath, opts.toContainer.dataset.barbaNamespace || 'home');

  rememberPageSnapshot(fromNs, opts.fromContainer);
  rememberPageSnapshot(toNs, opts.toContainer);

  if (!host || prefersReduced()) {
    opts.onCleanupOld();
    opts.fromContainer.remove();
    opts.onNavSwitch();
    opts.onMountNew();
    return;
  }

  const wrapper = opts.toContainer.parentNode as HTMLElement;
  const fromSnap = getSnapshot(fromNs);
  const toSnap = getSnapshot(toNs);

  const stage = new CanvasStage(host);
  stage.measure();
  stage.build({
    from: fromNs,
    to: toNs,
    fromContainer: fromSnap,
    toContainer: toSnap,
    fromScroll: opts.fromScroll,
    toScroll: opts.toScroll,
  });

  // Hide real containers briefly while CanvasStage renders the exact 1:1 miniature world
  opts.fromContainer.style.visibility = 'hidden';
  opts.toContainer.style.visibility = 'hidden';

  const tl = stage.transitionTimeline({
    onNavSwitch: () => opts.onNavSwitch(),
  });

  await new Promise<void>((resolve) => {
    const safety = window.setTimeout(() => {
      tl.kill();
      resolve();
    }, 2800);
    tl.eventCallback('onComplete', () => {
      clearTimeout(safety);
      resolve();
    });
    tl.play(0);
  });

  opts.onCleanupOld();
  if (opts.fromContainer.parentNode) opts.fromContainer.remove();
  opts.toContainer.style.visibility = '';
  opts.toContainer.style.opacity = '';
  opts.toContainer.style.position = '';
  opts.toContainer.style.top = '';
  opts.toContainer.style.width = '';
  if (opts.toContainer.parentNode !== wrapper && wrapper) {
    moveBefore(wrapper, opts.toContainer, null);
  }
  stage.destroy();
  opts.onMountNew();
}
