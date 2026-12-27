import { gsap, EASE, DUR, POP_SCALE, createEl, prefersReduced, docBox } from './motion';
import { agentInfo, agentLook, applyGait, createBlobEl } from './blob';
import { createCursors, initPointerTracker, pointerState, type FakeCursor } from './crew';
import type Lenis from 'lenis';

const CHAOS_AGENTS = ['Spider-Man Noir', 'Spider-Punk', 'Miles Morales', 'Spider-Man India', 'Peter Parker'];
const CHAOS_AVATAR = '/me/deepan-chaos.webp';
const OBJECT_FILES = [
  'antigravity.webp',
  'claude-code.webp',
  'docker.webp',
  'github.webp',
  'gmail.webp',
  'headphones.webp',
  'keyboard.webp',
  'linkedin.webp',
  'spotify.webp',
  'supabase.webp',
];

type ChaosCursor = FakeCursor & {
  color?: string;
  at: { x: number; y: number };
  free?: number;
  away?: boolean;
  job?: gsap.core.Timeline | null;
};

type Rect = {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
  x: number;
  y: number;
};

type TrackedEl = HTMLDivElement & {
  measure: () => { on: boolean; r: Rect } | Rect | null;
  place: (m: unknown) => void;
  follow: () => void;
  retarget?: (t: Element) => void;
};

const isVisible = (el: Element): boolean => {
  if (!el.isConnected) return false;
  const anyEl = el as Element & { checkVisibility?: (opts: { visibilityProperty: boolean }) => boolean };
  return anyEl.checkVisibility ? anyEl.checkVisibility({ visibilityProperty: true }) : true;
};

const randPt = () => ({
  x: gsap.utils.random(40, innerWidth - 120),
  y: scrollY + gsap.utils.random(70, innerHeight - 140),
});

let lenisRef: Lenis | null = null;
export function setChaosLenis(lenis: Lenis | null): void {
  lenisRef = lenis;
}

function runChaos(container: HTMLElement, onDone: () => void): () => void {
  initPointerTracker();
  const hero = container.querySelector<HTMLElement>('.hero');
  if (!hero) {
    onDone();
    return () => {};
  }
  const q = <T extends HTMLElement = HTMLElement>(sel: string) => container.querySelector<T>(sel);
  const titleEl = q('.hero__title')!;
  const nameText = q('.sel__text')!;
  const ctaRow = q('.hero__cta')!;
  const ledes = [...hero.querySelectorAll<HTMLElement>('.hero__inner .lede')];
  const floatObjs = [...hero.querySelectorAll<HTMLImageElement>('.float-obj')];
  const workCards = [...container.querySelectorAll<HTMLElement>('.work')];
  const footerSpans = [...container.querySelectorAll<HTMLElement>('.big-footer__name span')];
  const dock = document.querySelector<HTMLElement>('.dock');
  const html = document.documentElement;
  let stopped = false;
  const restores: Array<() => void> = [];
  const onRestore = (fn: () => void) => restores.push(fn);
  const saveHtml = (el: HTMLElement) => {
    const prev = el.innerHTML;
    onRestore(() => {
      el.innerHTML = prev;
    });
  };

  html.classList.add('is-chaos', 'is-chaos-hold');

  const heroInner = q('.hero__inner')!;
  {
    const s = heroInner.style;
    const prev = { alignSelf: s.alignSelf, marginTop: s.marginTop };
    s.alignSelf = 'start';
    s.marginTop = `${heroInner.offsetTop}px`;
    onRestore(() => Object.assign(s, prev));
  }

  const safeZone = () => {
    const box = docBox(heroInner);
    const hello = docBox(q('.hero__hello') || heroInner);
    const cta = docBox(ctaRow);
    return {
      left: box.left - 16,
      right: box.right + 16,
      top: hello.top - 12,
      bottom: cta.bottom + 16,
    };
  };
  const area = (r: { left: number; right: number; top: number; bottom: number }) =>
    Math.max(0, r.right - r.left) * Math.max(0, r.bottom - r.top);
  const inter = (
    a: { left: number; right: number; top: number; bottom: number },
    b: { left: number; right: number; top: number; bottom: number },
  ) => ({
    left: Math.max(a.left, b.left),
    right: Math.min(a.right, b.right),
    top: Math.max(a.top, b.top),
    bottom: Math.min(a.bottom, b.bottom),
  });
  const hitsText = (r: { left: number; right: number; top: number; bottom: number }) =>
    [nameText, titleEl].some((t) => t && area(inter(r, docBox(t))) > 0) ||
    area(inter(r, safeZone())) > 0.3 * area(r);
  const shifted = (r: Rect, dx: number, dy: number, s = 1) => ({
    left: r.left + dx,
    top: r.top + dy,
    right: r.left + dx + r.width * s,
    bottom: r.top + dy + r.height * s,
  });
  const insideHero = (r: { left: number; right: number; top: number; bottom: number }) =>
    area(inter(r, docBox(hero))) >= 0.1 * area(r);
  const pickFreeOffset = (r: Rect, rx: number, ry: number, s = 1) => {
    for (let i = 0; i < 24; i++) {
      const dx = gsap.utils.random(-rx, rx);
      const dy = gsap.utils.random(-ry, ry);
      const cand = shifted(r, dx, dy, s);
      if (!hitsText(cand) && insideHero(cand)) return { dx, dy };
    }
    return { dx: 0, dy: 0 };
  };

  const layer = createEl('div', { class: 'chaos', 'aria-hidden': 'true' });
  const uiLayer = createEl('div', { class: 'cv-ui' });
  layer.append(uiLayer);
  document.body.append(layer);

  const syncHeight = () => {
    layer.style.height = `${docBox(container).bottom}px`;
  };
  syncHeight();
  const ro = new ResizeObserver(syncHeight);
  ro.observe(container);

  const liveMsg = createEl(
    'p',
    { class: 'sr-only', role: 'status' },
    'The agents are editing the page on their own. Press Escape to revert.',
  );
  document.body.append(liveMsg);

  const cursors = createCursors(
    uiLayer,
    CHAOS_AGENTS.length,
    CHAOS_AGENTS.map((name) => ({
      name,
      color: agentInfo(name)?.color,
      face: createBlobEl(name, { look: agentLook(name) }),
    })),
  ) as ChaosCursor[];

  const [saruman, dumbledore, merlin, jafar, gandalf] = cursors;
  cursors.forEach((c) => {
    c.name = c.el.querySelector('span')?.textContent || c.name;
    c.color = c.el.style.getPropertyValue('--c');
    c.at = { x: 0, y: 0 };
  });

  const renderCursors = () => {
    cursors.forEach((c) => {
      c.el.style.transform = `translate3d(${c.p.x}px, ${c.p.y}px, 0) scale(${c.press})`;
      c.el.style.opacity = String(c.alpha);
    });
  };
  gsap.ticker.add(renderCursors);

  const master = gsap.timeline();
  const clickAt = (c: ChaosCursor, at: number) =>
    master.to(c, { press: 0.8, duration: 0.05, yoyo: true, repeat: 1 }, at);

  const notes: TrackedEl[] = [];
  const allNotes: HTMLElement[] = [];
  const selSet = new Set<TrackedEl>();
  const batch: Array<TrackedEl | unknown> = [];
  const trackTick = () => {
    selSet.forEach((s) => batch.push(s, s.measure()));
    notes.forEach((n) => batch.push(n, n.measure()));
    for (let i = 0; i < batch.length; i += 2) {
      (batch[i] as TrackedEl).place(batch[i + 1]);
    }
    batch.length = 0;
  };
  gsap.ticker.add(trackTick);

  const makeSel = (c: ChaosCursor, target: Element): TrackedEl => {
    let cur = target;
    const el = createEl(
      'div',
      { class: 'chaos-sel', style: { '--c': c.color } },
      createEl('span', {}, c.name),
      ...(['tl', 'tr', 'bl', 'br'] as const).map((pos) =>
        createEl('i', { class: `chaos-sel__h chaos-sel__h--${pos}` }),
      ),
    ) as TrackedEl;
    let lastSize = '';
    el.style.left = el.style.top = '0';
    el.measure = () => ({ on: isVisible(cur), r: docBox(cur) });
    el.place = (raw) => {
      const m = raw as { on: boolean; r: Rect };
      el.style.visibility = m.on ? '' : 'hidden';
      el.style.translate = `${Math.round(m.r.left - 4)}px ${Math.round(m.r.top - 4)}px`;
      const sizeKey = `${Math.round(m.r.width + 8)},${Math.round(m.r.height + 8)}`;
      if (sizeKey !== lastSize) {
        lastSize = sizeKey;
        el.style.width = `${Math.round(m.r.width + 8)}px`;
        el.style.height = `${Math.round(m.r.height + 8)}px`;
      }
    };
    el.follow = () => el.place(el.measure());
    el.retarget = (t) => {
      cur = t;
      el.follow();
    };
    el.follow();
    layer.append(el);
    selSet.add(el);
    const origRemove = el.remove.bind(el);
    el.remove = () => {
      selSet.delete(el);
      origRemove();
    };
    return el;
  };

  const activeSels: Record<string, TrackedEl> = {};
  const selectEl = (c: ChaosCursor, target: Element, at: number, offAt?: number) => {
    master.call(
      () => {
        const s = activeSels[c.name] ?? (activeSels[c.name] = makeSel(c, target));
        s.retarget?.(target);
        s.classList.toggle('chaos-sel--glide', !floatObjs.includes(target as HTMLImageElement));
      },
      undefined,
      at,
    );
    if (offAt != null) {
      master.call(
        () => {
          activeSels[c.name]?.remove();
          delete activeSels[c.name];
          stopEditing(target as HTMLElement);
        },
        undefined,
        offAt,
      );
    }
  };

  const editing = new Set<HTMLElement>();
  const startEditing = (el: HTMLElement, c: ChaosCursor) => {
    el.style.setProperty('--c', /slate/.test(c.color || '') ? 'var(--accent)' : c.color || '');
    el.classList.add('chaos-editing');
    editing.add(el);
  };
  const stopEditing = (el?: HTMLElement | null) => el?.classList.remove('chaos-editing');

  const isMobile = matchMedia('(max-width: 600px)');
  const placeNote = (el: HTMLElement, r: { left: number; right: number; top: number; y: number; x: number }, side: string) => {
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    let left = side === 'left' ? r.left - w - 14 : side === 'top' ? r.x - w / 2 : r.right + 14;
    let top = side === 'top' ? r.top - h - 14 : r.y - h / 2;
    left = gsap.utils.clamp(12, innerWidth - w - 12, left);
    for (let moved = true, tries = 0; moved && tries < 20; tries++) {
      moved = false;
      for (const other of notes) {
        const ox = parseFloat(other.style.left);
        const oy = parseFloat(other.style.top);
        if (left < ox + other.offsetWidth + 8 && left + w + 8 > ox && top < oy + other.offsetHeight + 8 && top + h + 8 > oy) {
          top = oy + other.offsetHeight + 8;
          moved = true;
        }
      }
    }
    Object.assign(el.style, { left: `${left}px`, top: `${top}px` });
  };

  const addNote = (
    c: ChaosCursor,
    text: string,
    target: Element | (() => Rect),
    side: 'left' | 'right' | 'top' = 'right',
    anchorEl?: Element | null,
  ) => {
    if (isMobile.matches) {
      notes.splice(0, Math.max(0, notes.length - 1)).forEach((old) =>
        gsap.to(old, { opacity: 0, duration: 0.2, onComplete: () => old.remove() }),
      );
    }
    const anchor = anchorEl ?? (typeof target === 'function' ? heroInner : target.closest('.works, .big-footer') ?? heroInner);
    const note = createEl(
      'div',
      { class: `chaos-note chaos-note--${side}`, style: { '--c': c.color } },
      createEl('span', { class: 'chaos-note__who' }, c.name[0]),
      createEl('span', {}, createEl('b', { class: 'chaos-note__name' }, c.name), text),
    ) as TrackedEl;
    layer.append(note);
    placeNote(note, typeof target === 'function' ? target() : docBox(target), side);
    const base = docBox(anchor);
    note.measure = () => (isVisible(anchor) ? docBox(anchor) : null);
    note.place = (raw) => {
      const m = raw as Rect | null;
      note.style.visibility = m ? '' : 'hidden';
      if (m) note.style.translate = `${Math.round(m.left - base.left)}px ${Math.round(m.top - base.top)}px`;
    };
    note.follow = () => note.place(note.measure());
    notes.push(note);
    allNotes.push(note);
    gsap.from(note, {
      scale: POP_SCALE,
      opacity: 0,
      transformOrigin: side === 'left' ? '100% 100%' : '0 100%',
      duration: DUR.base,
      ease: EASE.pop,
    });
  };

  const noteAt = (
    c: ChaosCursor,
    text: string,
    at: number,
    target: Element | (() => Rect),
    side: 'left' | 'right' | 'top' = 'right',
  ) => master.call(() => addNote(c, text, target, side), undefined, at);

  const ptOnly = (p: { x: number; y: number }): Rect => ({
    left: p.x,
    right: p.x,
    top: p.y,
    bottom: p.y,
    width: 0,
    height: 0,
    x: p.x,
    y: p.y,
  });

  const showKey = (c: ChaosCursor, content: string | Node, at: number, hold = 0.65, cls = '') =>
    master.call(
      () => {
        const badge = createEl(
          'div',
          {
            class: `chaos-key ${cls}`.trim(),
            style: { left: `${c.p.x + 18}px`, top: `${c.p.y + 30}px` },
          },
          content,
        );
        layer.append(badge);
        gsap
          .timeline({ onComplete: () => badge.remove() })
          .from(badge, { scale: POP_SCALE, opacity: 0, duration: DUR.base, ease: EASE.pop })
          .to(badge, { opacity: 0, duration: 0.2 }, `+=${hold}`);
      },
      undefined,
      at,
    );

  // Hero elements
  const avatar = q<HTMLImageElement>('.hero__avatar')!;
  const helloEl = q('.hero__hello')!;
  const atEl = q('.hero__at')!;
  const hintEl = q('.hero__hint');
  const [ctaLight, ctaBlue] = [...ctaRow.querySelectorAll<HTMLElement>('a')];
  const atLabel = atEl.querySelector<HTMLElement>(':scope > span')!;
  const selBar = atEl.querySelector<HTMLElement>('.sel-bar')!;
  const selLogo = selBar.querySelector<HTMLElement>('.sel-bar__logo');
  const selCompany = selBar.querySelector<HTMLElement>('.sel-bar__btn span')!;
  const heroGroup = [avatar, helloEl, atEl, titleEl, ...ledes, ctaLight, ctaBlue, hintEl].filter(Boolean) as HTMLElement[];

  const getText = (el: HTMLElement) => {
    const clone = el.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
    return clone.textContent!.replace(/[ \t]*\n[ \t]*/g, '\n').trim();
  };

  const extraCtaLabels = ['Book a call', 'Start free trial'];
  const alBox = createEl('i', { class: 'cv-al' }, createEl('b', { class: 'cv-al__toggle' }, '→'));
  const gapBox = createEl('i', { class: 'cv-gap' });
  const extraCtas = extraCtaLabels.map(() => {
    const clone = ctaLight.cloneNode(true) as HTMLElement;
    clone.removeAttribute('href');
    clone.classList.add('chaos-clone');
    return clone;
  });
  gsap.set([...extraCtas, alBox], { opacity: 0 });

  const splitChars = (text: string, cls = '') =>
    createEl(
      'span',
      { class: cls },
      ...[...text].map((ch) => createEl('span', { class: 'chaos-ch' }, ch)),
    );

  const charStacks = new Map<HTMLElement, HTMLSpanElement[]>();
  const setStack = (el: HTMLElement, ...variants: string[]) => {
    const nodes = variants.map((v, i) => splitChars(v, i ? 'chaos-next' : ''));
    el.replaceChildren(...nodes);
    el.classList.toggle('chaos-stack', nodes.length > 1);
    charStacks.set(el, nodes);
  };
  const flattenText = (el: HTMLElement) => {
    const nodes = charStacks.get(el);
    if (nodes && el.contains(nodes[0])) {
      el.classList.remove('chaos-stack');
      el.textContent = nodes[nodes.length - 1].textContent || '';
    }
  };

  const copySpecs: Array<[HTMLElement, ...string[]]> = [
    [nameText, getText(nameText)],
    [titleEl, getText(titleEl), 'I build AI systems AI systems AI systems AI systems'],
    [
      ledes[0],
      getText(ledes[0]),
      'Deepan trained 400 AI agents at NASA and OpenAI.[1] Currently teaching them to center a div.[2]',
    ],
    [ledes[1], getText(ledes[1])],
    [ctaLight, getText(ctaLight)],
    [ctaBlue, getText(ctaBlue)],
    [atLabel, getText(atLabel)],
    [selCompany, getText(selCompany)],
  ];

  let hintParts: [HTMLSpanElement, HTMLElement, HTMLSpanElement] | null = null;
  const setupDom = () => {
    const saved = copySpecs.map(([el]) => el.innerHTML);
    const cs = ctaRow.style;
    const prevCta = { position: cs.position, flexWrap: cs.flexWrap, gap: cs.gap };
    const prevPad = ctaBlue.style.paddingInline;
    copySpecs.forEach(([el, ...vals]) => setStack(el, ...vals));
    Object.assign(cs, { position: 'relative', flexWrap: 'wrap', gap: '32px' });
    ctaBlue.style.paddingInline = '44px';
    extraCtas.forEach((btn, i) => {
      setStack(btn, extraCtaLabels[i]);
      btn.prepend(createEl('span', { class: 'chaos-old' }, getText(ctaLight)));
    });
    ctaRow.append(...extraCtas, alBox);

    const savedHint = hintEl?.innerHTML ?? '';
    const vis = hintEl && [...hintEl.children].find((c) => c.getClientRects().length);
    if (hintEl && vis?.firstChild?.nodeType === 3 && hintEl.lastChild?.nodeType === 3) {
      const kbd = vis.querySelector<HTMLElement>('kbd');
      if (kbd) {
        hintParts = [createEl('span'), kbd, createEl('span')];
        const aTxt = vis.firstChild.textContent || '';
        const bTxt = hintEl.lastChild.textContent || '';
        vis.firstChild.replaceWith(hintParts[0]);
        hintEl.lastChild.replaceWith(hintParts[2]);
        setStack(hintParts[0], aTxt);
        setStack(hintParts[2], bTxt);
        gsap.set(hintParts[1], { opacity: 0 });
      }
    }

    const top = heroInner.getBoundingClientRect().top;
    const ratio = (ctaRow.getBoundingClientRect().bottom - top) / (innerHeight - top - 104);
    if (ratio > 1) {
      Object.assign(heroInner.style, {
        transformOrigin: '50% 0',
        scale: String(Math.max(0.6, 1 / ratio)),
      });
    }

    return () => {
      Object.assign(heroInner.style, { transformOrigin: '', scale: '' });
      if (hintEl) hintEl.innerHTML = savedHint;
      copySpecs.forEach(([el], i) => {
        el.innerHTML = saved[i];
        el.classList.remove('chaos-stack');
      });
      Object.assign(cs, prevCta);
      ctaBlue.style.paddingInline = prevPad;
      extraCtas.forEach((b) => b.remove());
      alBox.remove();
      gapBox.remove();
    };
  };

  onRestore(setupDom());

  const boxes = new Map<HTMLElement, Rect>();
  const charBoxes = new Map<HTMLSpanElement, Rect[]>();

  gsap.set([...heroGroup, ...floatObjs], { opacity: 0 });
  [ctaLight, ctaBlue, selBar].forEach((el) => el.classList.add('chaos-raw'));
  const selTargets = [selBar, selLogo].filter(Boolean) as HTMLElement[];
  gsap.set(selTargets, { opacity: 0 });
  onRestore(() => {
    selBar.classList.remove('chaos-raw');
    gsap.set(selTargets, { clearProps: 'opacity,transform' });
  });
  onRestore(() => {
    [ctaLight, ctaBlue].forEach((el) => el.classList.remove('chaos-raw'));
    ctaLight.classList.add('glossy--light');
    ctaBlue.classList.remove('glossy--light');
    ctaBlue.classList.add('glossy--blue');
  });

  html.classList.remove('is-chaos-jump');
  [...heroGroup, ctaRow, selBar, ...(selLogo ? [selLogo] : []), ...extraCtas].forEach((el) => boxes.set(el, docBox(el)));
  const scaleK = parseFloat(heroInner.style.scale) || 1;
  charStacks.forEach((list) => list.forEach((s) => charBoxes.set(s, [...s.children].map(docBox))));

  const unionRect = (els: HTMLElement[]) => {
    const rs = els.map((e) => boxes.get(e)!);
    const parent = boxes.get(ctaRow)!;
    const minL = Math.min(...rs.map((r) => r.left));
    const minT = Math.min(...rs.map((r) => r.top));
    const maxR = Math.max(...rs.map((r) => r.right));
    const maxB = Math.max(...rs.map((r) => r.bottom));
    return {
      left: (minL - parent.left) / scaleK - 10,
      top: (minT - parent.top) / scaleK - 10,
      width: (maxR - minL) / scaleK + 20,
      height: (maxB - minT) / scaleK + 20,
    };
  };
  const alStart = unionRect([ctaLight, ctaBlue]);
  const alEnd = unionRect([ctaLight, ctaBlue, ...extraCtas]);
  Object.assign(alBox.style, {
    inset: 'auto',
    left: `${alStart.left}px`,
    top: `${alStart.top}px`,
    width: `${alStart.width}px`,
    height: `${alStart.height}px`,
  });

  onRestore(() => {
    gsap.set(heroGroup, { clearProps: 'opacity,transform,transformOrigin,borderRadius' });
    gsap.set(floatObjs, { clearProps: 'opacity,scale' });
    gsap.set(extraCtas, { clearProps: 'transform' });
  });

  const entryPts = [
    { x: -40, y: innerHeight * 0.3 },
    { x: innerWidth + 40, y: innerHeight * 0.2 },
    { x: innerWidth + 40, y: innerHeight * 0.8 },
    { x: -40, y: innerHeight * 0.75 },
    { x: innerWidth * 0.5, y: innerHeight + 40 },
  ];
  cursors.forEach((c, i) => {
    gsap.set(c.p, entryPts[i]);
    c.at = { ...entryPts[i] };
    master.to(c, { alpha: 1, duration: 0.15 }, 0.05 * i);
  });

  const reserve = (c: ChaosCursor, t: number) => {
    c.free = Math.max(c.free ?? 0, t);
  };
  const moveTo = (c: ChaosCursor, pt: { x: number; y: number }, arriveAt: number) => {
    const dx = pt.x - c.at.x;
    const dy = pt.y - c.at.y;
    const dist = Math.hypot(dx, dy);
    c.at = { x: pt.x, y: pt.y };
    if (dist < 4) return;
    const dur = Math.max(0.16, Math.min(arriveAt - (c.free ?? 0), gsap.utils.clamp(0.24, 0.6, 0.2 + dist / 1500)));
    const arc = Math.min(36, dist * 0.1);
    reserve(c, arriveAt);
    master.to(
      c.p,
      {
        motionPath: {
          path: [
            { x: pt.x - dx / 2 - (dy / dist) * arc, y: pt.y - dy / 2 + (dx / dist) * arc },
            { x: pt.x, y: pt.y },
          ],
          curviness: 1,
        },
        duration: dur,
        ease: 'power2.inOut',
      },
      arriveAt - dur,
    );
  };
  const holdPress = (c: ChaosCursor, t0: number, t1: number) => {
    reserve(c, t1);
    master.to(c, { press: 0.85, duration: 0.06 }, t0).to(c, { press: 1, duration: 0.1 }, t1);
  };
  const mid = (r: Rect) => ({ x: r.x, y: r.y });
  const rightMid = (r: Rect) => ({ x: r.right - 6, y: r.y });
  const afterChar = (r: Rect) => ({ x: r.right + 4, y: r.bottom + 2 });

  const drawBox = (c: ChaosCursor, target: HTMLElement, at: number, cls = '', dur = 0.36) => {
    const r = boxes.get(target)!;
    const end = at + 0.05 + dur;
    moveTo(c, { x: r.left, y: r.top }, at);
    const box = createEl('i', {
      class: `chaos-draw ${cls}`.trim(),
      style: { '--c': c.color, left: `${r.left}px`, top: `${r.top}px`, width: '0px', height: '0px' },
    });
    holdPress(c, at, end);
    master
      .call(() => layer.append(box), undefined, at)
      .to(box, { width: r.width, height: r.height, duration: dur, ease: EASE.move }, at + 0.05)
      .to(c.p, { x: r.right, y: r.bottom, duration: dur, ease: EASE.move }, at + 0.05)
      .fromTo(target, { opacity: 0 }, { opacity: 1, duration: DUR.base, ease: EASE.out, immediateRender: false }, end - 0.04)
      .to(box, { opacity: 0, duration: DUR.fast, ease: EASE.out }, end)
      .call(() => box.remove(), undefined, end + DUR.fast);
    selectEl(c, target, end);
    c.at = { x: r.right, y: r.bottom };
    return end;
  };

  const reveal = (el: Element | null | undefined, at: number) => {
    if (!el) return;
    master.fromTo(el, { opacity: 0 }, { opacity: 1, duration: DUR.fast, ease: EASE.out, immediateRender: false }, at);
  };

  const typeSpan = (c: ChaosCursor, host: HTMLElement, span: HTMLSpanElement, at: number, dur: number) => {
    const chars = [...span.children] as HTMLElement[];
    const rects = charBoxes.get(span) || [];
    if (!chars.length || !rects.length) return;
    const state = { n: 0 };
    let shown = 0;
    let caret: HTMLElement | null = null;
    moveTo(c, afterChar(rects[0]), at - 0.06);
    reserve(c, at + 0.04 + dur);
    master
      .to(c, { press: 0.8, duration: 0.05, yoyo: true, repeat: 1 }, at - 0.06)
      .call(
        () => {
          host.querySelector('.chaos-old')?.remove();
          startEditing(host, c);
        },
        undefined,
        at,
      )
      .to(
        state,
        {
          n: chars.length,
          duration: dur,
          ease: 'none',
          onUpdate: () => {
            const count = Math.round(state.n);
            const pt = afterChar(rects[Math.max(0, count - 1)]);
            c.p.x += (pt.x - c.p.x) * 0.35;
            c.p.y += (pt.y - c.p.y) * 0.35;
            if (count <= shown) return;
            for (; shown < count; shown++) chars[shown].classList.add('is-on');
            caret?.classList.remove('is-caret');
            caret = chars[count - 1];
            caret?.classList.add('is-caret');
          },
        },
        at + 0.04,
      )
      .call(
        () => {
          caret?.classList.remove('is-caret');
          stopEditing(host);
        },
        undefined,
        at + dur + 0.3,
      );
    c.at = afterChar(rects[rects.length - 1]);
  };

  const replaceText = (c: ChaosCursor, host: HTMLElement, at: number, dur: number) => {
    const pair = charStacks.get(host);
    if (!pair || pair.length < 2) return;
    const [oldSpan, newSpan] = pair;
    const newRects = charBoxes.get(newSpan) || [];
    if (newRects[0]) moveTo(c, afterChar(newRects[0]), at - 0.62);
    master
      .to(c, { press: 0.8, duration: 0.04, yoyo: true, repeat: 3 }, at - 0.6)
      .call(
        () => {
          startEditing(host, c);
          oldSpan.classList.add('is-picked');
        },
        undefined,
        at - 0.46,
      )
      .call(() => oldSpan.classList.add('is-gone'), undefined, at - 0.08);
    selectEl(c, host, at - 0.46);
    typeSpan(c, host, newSpan, at, dur);
  };

  const tweakProp = (
    c: ChaosCursor,
    target: HTMLElement,
    pt: { x: number; y: number },
    at: number,
    label: string,
    fromV: number,
    toV: number,
    tweenVars: gsap.TweenVars,
    dragBy = { x: 22, y: 0 },
    unit = '',
  ) => {
    const dur = 0.6;
    const start = at + 0.1;
    const val = { v: fromV };
    let chip: HTMLElement | null = null;
    moveTo(c, pt, at);
    selectEl(c, target, at);
    holdPress(c, at + 0.02, start + dur);
    master
      .call(
        () => {
          chip = createEl(
            'div',
            { class: 'chaos-key chaos-key--value', style: { left: `${c.p.x + 18}px`, top: `${c.p.y + 30}px` } },
            `${label} ${fromV}${unit}`,
          );
          layer.append(chip);
          gsap.from(chip, { scale: POP_SCALE, opacity: 0, duration: DUR.base, ease: EASE.pop });
        },
        undefined,
        at + 0.04,
      )
      .to(
        val,
        {
          v: toV,
          duration: dur,
          ease: EASE.move,
          onUpdate: () => {
            if (chip) chip.textContent = `${label} ${Math.round(val.v)}${unit}`;
          },
        },
        start,
      )
      .to(target, { ...tweenVars, duration: dur, ease: EASE.move }, start)
      .to(c.p, { x: `+=${dragBy.x}`, y: `+=${dragBy.y}`, duration: dur, ease: EASE.move }, start)
      .call(
        () => {
          if (chip) gsap.to(chip, { opacity: 0, duration: 0.2, delay: 0.45, onComplete: () => chip?.remove() });
        },
        undefined,
        start + dur,
      );
    c.at = { x: pt.x + dragBy.x, y: pt.y + dragBy.y };
  };

  const applyStyle = (el: HTMLElement, at: number, cls?: string) =>
    master
      .call(
        () => {
          el.classList.remove('chaos-raw', 'glossy--light', 'glossy--blue');
          if (cls) el.classList.add(...cls.split(' '));
        },
        undefined,
        at,
      )
      .fromTo(el, { scale: 0.96 }, { scale: 1, duration: DUR.base, ease: EASE.pop, immediateRender: false }, at);

  // Choreography (0s -> 16s)
  const avBox = boxes.get(avatar)!;
  const helloBox = boxes.get(helloEl)!;
  drawBox(saruman, avatar, 0.4, 'chaos-draw--round');
  reveal(helloEl, 1.05);
  selectEl(saruman, nameText, 1.2);
  typeSpan(saruman, nameText, charStacks.get(nameText)![0], 1.2, 0.7);
  master.call(() => flattenText(nameText), undefined, 2.3);
  reveal(atEl, 2.4);
  typeSpan(saruman, atLabel, charStacks.get(atLabel)![0], 2.5, 0.45);
  drawBox(saruman, selBar, 3.3);
  moveTo(saruman, mid(boxes.get(selBar)!), 4.1);
  clickAt(saruman, 4.1);
  showKey(saruman, 'Fill · Surface', 4.13, 0.45, 'chaos-key--value');
  applyStyle(selBar, 4.3);
  if (selLogo) {
    moveTo(saruman, mid(boxes.get(selLogo)!), 4.85);
    clickAt(saruman, 4.85);
    showKey(saruman, 'logo.svg', 4.88, 0.45);
    master.fromTo(selLogo, { opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1, duration: DUR.base, ease: EASE.pop, immediateRender: false }, 5);
  }
  typeSpan(saruman, selCompany, charStacks.get(selCompany)![0], 5.5, 0.4);
  new Image().src = CHAOS_AVATAR;
  moveTo(saruman, mid(avBox), 6.6);
  clickAt(saruman, 6.6);
  selectEl(saruman, avatar, 6.62);
  showKey(saruman, 'IMG_4032_final.jpg', 6.7, 0.8);
  master
    .to(avatar, { opacity: 0, scale: 0.92, duration: DUR.fast, ease: EASE.in }, 6.95)
    .call(
      () => {
        const orig = avatar.getAttribute('src') || '';
        avatar.src = CHAOS_AVATAR;
        onRestore(() => avatar.setAttribute('src', orig));
      },
      undefined,
      7.12,
    )
    .to(avatar, { opacity: 1, scale: 1, duration: DUR.base, ease: EASE.out }, 7.14);
  tweakProp(saruman, avatar, { x: avBox.right, y: avBox.top }, 7.9, 'W', 72, 90, { scale: 1.25, transformOrigin: '0 100%' }, { x: 16, y: -16 });
  moveTo(saruman, rightMid(helloBox), 9.1);
  clickAt(saruman, 9.1);
  selectEl(saruman, nameText, 9.12);
  ['A', 'B', 'A', 'B'].forEach((v, i) => {
    const t = 9.3 + i * 0.42;
    master.call(() => {
      nameText.textContent = 'Deepan';
    }, undefined, t);
    showKey(
      saruman,
      createEl('span', { class: 'chaos-menu chaos-menu--row' }, createEl('i', { class: v === 'A' ? 'is-on' : '' }, 'A'), createEl('i', { class: v === 'B' ? 'is-on' : '' }, 'B')),
      t,
      0.26,
      'chaos-key--menu',
    );
  });
  tweakProp(saruman, helloEl, rightMid(helloBox), 11.1, 'Size', 22, 24, { scale: 1.1, transformOrigin: '0 50%' });

  // Dumbledore: title
  const tBox = boxes.get(titleEl)!;
  reveal(titleEl, 0.5);
  selectEl(dumbledore, titleEl, 0.55);
  typeSpan(dumbledore, titleEl, charStacks.get(titleEl)![0], 0.55, 1.4);
  tweakProp(dumbledore, titleEl, rightMid(tBox), 2.7, 'Kerning', -2, -9, { scaleX: 0.92, transformOrigin: '0 50%' }, { x: -20, y: 0 }, '%');
  replaceText(dumbledore, titleEl, 4.6, 2.6);
  tweakProp(dumbledore, titleEl, rightMid(tBox), 8, 'Size', 22, 24, { scaleX: 1, scaleY: 1.08, transformOrigin: '0 50%' });
  tweakProp(dumbledore, titleEl, { x: tBox.left, y: tBox.bottom }, 9.3, 'Line', 125, 112, { scaleY: 1, transformOrigin: '0 50%' }, { x: 0, y: -10 }, '%');
  tweakProp(dumbledore, titleEl, rightMid(tBox), 10.6, 'Opacity', 100, 80, { opacity: 0.8 }, { x: -18, y: 0 }, '%');

  // Merlin: ledes
  if (ledes[0] && ledes[1]) {
    const l0 = boxes.get(ledes[0])!;
    const l1 = boxes.get(ledes[1])!;
    reveal(ledes[0], 0.6);
    selectEl(merlin, ledes[0], 0.65);
    typeSpan(merlin, ledes[0], charStacks.get(ledes[0])![0], 0.65, 1.7);
    reveal(ledes[1], 2.75);
    selectEl(merlin, ledes[1], 2.8);
    typeSpan(merlin, ledes[1], charStacks.get(ledes[1])![0], 2.8, 1.5);
    tweakProp(merlin, ledes[1], rightMid(l1), 5.3, 'Size', 16, 17, { scale: 1.05, transformOrigin: '0 0' });
    replaceText(merlin, ledes[0], 7.3, 2.5);
    if (hintEl && hintParts) {
      const [hA, hKbd, hB] = hintParts as [HTMLSpanElement, HTMLElement, HTMLSpanElement];
      reveal(hintEl, 9.9);
      typeSpan(merlin, hintEl, charStacks.get(hA)![0], 10, 0.2);
      master.fromTo(hKbd, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: DUR.base, ease: EASE.pop, immediateRender: false }, 10.25);
      typeSpan(merlin, hintEl, charStacks.get(hB)![0], 10.4, 0.6);
    } else if (hintEl) {
      reveal(hintEl, 10);
    }
    tweakProp(merlin, ledes[0], { x: l0.left, y: l0.bottom }, 11.2, 'Line', 150, 160, { scaleY: 1.05, transformOrigin: '0 0' }, { x: 0, y: 8 }, '%');
  }

  // Jafar: CTA row auto-layout + duplication
  const c1Box = boxes.get(ctaLight)!;
  const c2Box = boxes.get(ctaBlue)!;
  drawBox(jafar, ctaLight, 0.5, 'chaos-draw--pill');
  moveTo(jafar, mid(c1Box), 1.4);
  clickAt(jafar, 1.4);
  showKey(jafar, 'Fill · Glossy / Light', 1.43, 0.5, 'chaos-key--value');
  applyStyle(ctaLight, 1.6, 'glossy--light');
  showKey(jafar, 'T', 2.1, 0.25);
  typeSpan(jafar, ctaLight, charStacks.get(ctaLight)![0], 2.2, 0.5);
  drawBox(jafar, ctaBlue, 3.2, 'chaos-draw--pill');
  moveTo(jafar, mid(c1Box), 4.1);
  clickAt(jafar, 4.1);
  selectEl(jafar, ctaLight, 4.12);
  showKey(jafar, '⌥⌘C', 4.15, 0.3);
  moveTo(jafar, mid(c2Box), 4.7);
  clickAt(jafar, 4.7);
  selectEl(jafar, ctaBlue, 4.72);
  showKey(jafar, '⌥⌘V', 4.75, 0.3);
  applyStyle(ctaBlue, 4.85, 'glossy--light');
  showKey(jafar, 'Fill · Glossy / Blue', 5.35, 0.5, 'chaos-key--value');
  applyStyle(ctaBlue, 5.5, 'glossy--blue');
  showKey(jafar, 'T', 5.9, 0.25);
  typeSpan(jafar, ctaBlue, charStacks.get(ctaBlue)![0], 6, 0.3);
  moveTo(jafar, { x: c2Box.right + 14, y: c1Box.top - 14 }, 7.05);
  clickAt(jafar, 7.05);
  master.to(alBox, { opacity: 1, duration: DUR.fast, ease: EASE.out }, 7.1);
  showKey(jafar, '⇧A', 7.12);
  moveTo(jafar, { x: (c1Box.right + c2Box.left) / 2, y: c1Box.y }, 7.75);
  clickAt(jafar, 7.75);
  master
    .call(
      () => {
        Object.assign(gapBox.style, {
          left: `${ctaLight.offsetLeft + ctaLight.offsetWidth}px`,
          width: `${Math.max(2, ctaBlue.offsetLeft - ctaLight.offsetLeft - ctaLight.offsetWidth)}px`,
          top: `${ctaLight.offsetTop}px`,
          height: `${ctaLight.offsetHeight}px`,
        });
        gapBox.dataset.v = '32';
        ctaRow.insertBefore(gapBox, alBox);
      },
      undefined,
      7.77,
    )
    .call(() => gapBox.remove(), undefined, 8.4);
  moveTo(jafar, mid(c1Box), 8.75);
  clickAt(jafar, 8.75);
  selectEl(jafar, ctaLight, 8.77);
  extraCtas.forEach((btn, i) => {
    const b = boxes.get(btn)!;
    const t = 8.9 + i * 0.45;
    showKey(jafar, '⌘D', t, 0.3);
    if (!i) master.to(alBox, { ...alEnd, duration: DUR.slow, ease: EASE.out }, t + 0.05);
    master.fromTo(
      btn,
      { opacity: 1, x: (c1Box.left - b.left) / scaleK, y: (c1Box.top - b.top) / scaleK },
      { x: 0, y: 0, duration: DUR.slow, ease: EASE.out, immediateRender: false },
      t + 0.05,
    );
  });
  extraCtas.forEach((btn, i) => {
    const t = 10.05 + i * 0.8;
    selectEl(jafar, btn, t - 0.05);
    typeSpan(jafar, btn, charStacks.get(btn)![0], t, 0.4);
  });
  master.to(alBox, { opacity: 0, duration: DUR.fast, ease: EASE.in }, 11.7).call(() => alBox.remove(), undefined, 11.88);

  // Gandalf: floating objects + hue-rotated clones
  const clones: HTMLElement[] = [];
  const origWidths = new Map<HTMLElement, number>();
  const drift = (el: HTMLElement) =>
    gsap.to(el, {
      x: `+=${gsap.utils.random(-60, 60)}`,
      y: `+=${gsap.utils.random(-45, 45)}`,
      rotate: `+=${gsap.utils.random(-90, 90)}`,
      duration: gsap.utils.random(2.5, 4.5),
      ease: 'sine.inOut',
      yoyo: true,
      repeat: -1,
    });
  const spawnClones = (src: HTMLImageElement, count: number) => {
    for (let i = 0; i < count; i++) {
      const clone = src.cloneNode(true) as HTMLImageElement;
      clone.classList.add('chaos-clone');
      clone.removeAttribute('data-edit');
      src.parentElement?.append(clone);
      clones.push(clone);
      onRestore(() => clone.remove());
      origWidths.set(clone, src.offsetWidth);
      const hr = hero.getBoundingClientRect();
      const s = gsap.utils.random(0.4, 1.4);
      const { dx, dy } = pickFreeOffset(docBox(src), hr.width * 0.45, hr.height * 0.35, s);
      gsap.set(clone, { filter: `hue-rotate(${gsap.utils.random(60, 300)}deg) saturate(1.6)` });
      gsap.fromTo(
        clone,
        { scale: 1, rotate: 0 },
        { x: dx, y: dy, scale: s, rotate: gsap.utils.random(-180, 180), duration: 0.9, ease: 'back.out(1.4)', delay: i * 0.12, onComplete: () => { drift(clone); } },
      );
    }
  };

  const floatBoxes = floatObjs.map(docBox);
  floatObjs.forEach((obj, i) => {
    const r = floatBoxes[i];
    const t = 0.45 + i * 0.95;
    const x0 = Number(gsap.getProperty(obj, 'x')) || 0;
    const y0 = Number(gsap.getProperty(obj, 'y')) || 0;
    const offX = r.x < innerWidth / 2 ? -(r.right + 40) : innerWidth - r.left + 40;
    const offY = (i % 2 ? -1 : 1) * 30;
    moveTo(gandalf, { x: r.x + offX, y: r.y + offY }, t);
    holdPress(gandalf, t, t + 0.5);
    master
      .fromTo(obj, { opacity: 1, x: x0 + offX, y: y0 + offY, scale: 0.9 }, { x: x0, y: y0, scale: 1, duration: 0.5, ease: EASE.move, immediateRender: false }, t)
      .to(gandalf.p, { x: r.x, y: r.y, duration: 0.5, ease: EASE.move }, t);
    selectEl(gandalf, obj, t, t + 0.65);
    onRestore(() => gsap.set(obj, { x: x0, y: y0 }));
    gandalf.at = mid(r);
  });

  if (floatObjs[0]) {
    let multiSels: TrackedEl[] = [];
    moveTo(gandalf, mid(floatBoxes[0]), 5.1);
    clickAt(gandalf, 5.1);
    selectEl(gandalf, floatObjs[0], 5.12);
    showKey(gandalf, '⌘D', 5.22);
    master.call(() => spawnClones(floatObjs[0], 3), undefined, 5.3);
    showKey(gandalf, '⌘A', 6);
    master.call(() => {
      multiSels = floatObjs.slice(1).map((o) => makeSel(gandalf, o));
    }, undefined, 6.05);
    floatObjs.slice(1).forEach((o, i) => {
      const t = 6.75 + i * 0.7;
      moveTo(gandalf, mid(floatBoxes[i + 1]), t - 0.05);
      showKey(gandalf, '⌘D', t - 0.03, 0.3);
      master.call(() => spawnClones(o, 3), undefined, t);
    });
    master.call(() => multiSels.forEach((s) => s.remove()), undefined, 9.4);
  }
  [floatObjs[2], floatObjs[4]].filter(Boolean).forEach((o, i) => {
    const r = floatBoxes[floatObjs.indexOf(o)];
    tweakProp(gandalf, o, { x: r.right, y: r.bottom }, 9.7 + i * 1.15, 'W', Math.round(r.width), Math.round(r.width * 1.35), { scale: 1.35 }, { x: 18, y: 18 });
  });

  // Clear selections + flatten + outline/RGB glitch burst
  cursors.forEach((c) => master.call(() => { activeSels[c.name]?.remove(); delete activeSels[c.name]; }, undefined, 11.9));
  master.call(() => {
    [...copySpecs.map(([el]) => el), ...extraCtas, ...(hintParts ? [hintParts[0], hintParts[2]] : [])].forEach(flattenText);
  }, undefined, 11.95);
  ['outline', 'rgb', 'outline rgb', '', 'outline', 'rgb', 'outline', 'outline rgb', '', 'outline', ''].forEach((mode, i) => {
    master.call(
      () => {
        html.classList.toggle('is-chaos-outline', mode.includes('outline'));
        html.classList.toggle('is-chaos-rgb', mode.includes('rgb'));
        gsap.set(container, { x: mode ? gsap.utils.random(-6, 6) : 0 });
      },
      undefined,
      12 + i * 0.1 + (i % 3) * 0.02,
    );
  });
  master.call(() => gsap.set(container, { clearProps: 'transform' }), undefined, 13.2);
  master.to(floatObjs, { rotate: '+=360', duration: 0.9, ease: 'power2.inOut', stagger: 0.04 }, 12.1);

  // Orbit around pointer + autonomous editing loop
  const focusPt = {
    get x() { return pointerState.on ? pointerState.x : innerWidth / 2; },
    get y() { return pointerState.on ? pointerState.y : innerHeight / 2; },
  };
  master.call(() => {
    cursors.forEach((c) => gsap.killTweensOf(c.p));
    Object.values(activeSels).forEach((s) => s.remove());
  }, undefined, 13.2);
  if (isMobile.matches) {
    master.call(() => {
      notes.splice(0).forEach((n) => gsap.to(n, { opacity: 0, duration: 0.25, onComplete: () => n.remove() }));
    }, undefined, 13.2);
  }

  let lastScroll = 0;
  const onScroll = () => { lastScroll = performance.now(); };
  addEventListener('scroll', onScroll, { passive: true });

  const busyEls = new Set<Element>();
  const activeJobs = new Set<gsap.core.Timeline | gsap.core.Tween>();
  const preppedEls = new Set<HTMLElement>();
  const baseSizes = new Map<HTMLElement, number>();
  const trackJob = <T extends gsap.core.Timeline | gsap.core.Tween>(j: T): T => {
    activeJobs.add(j);
    return j;
  };
  const inView = (el: Element) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.bottom > 40 && r.top < innerHeight - 90 && r.right > 0 && r.left < innerWidth;
  };
  const footerEls = [...container.querySelectorAll<HTMLElement>('.big-footer__name span, .big-footer__label, .socials li, .big-footer__legal > :not(.chaos-btn)')];
  const isFloat = (el: Element) => floatObjs.includes(el as HTMLImageElement) || clones.includes(el as HTMLElement);
  const movable = () => [...floatObjs, ...clones, ...footerEls];
  const prepEl = (el: HTMLElement) => {
    if (clones.includes(el) || preppedEls.has(el)) return;
    preppedEls.add(el);
    const s = el.style;
    const prev = { left: s.left, top: s.top, width: s.width, rotate: s.rotate, scale: s.scale, display: s.display };
    if (!isFloat(el) && getComputedStyle(el).display === 'inline') s.display = 'inline-block';
    onRestore(() => {
      if (!isFloat(el)) gsap.set(el, { clearProps: 'transform' });
      Object.assign(s, prev);
    });
  };
  const pickFree = (list: HTMLElement[]) => {
    const ok = list.filter((e) => !busyEls.has(e) && inView(e));
    return ok.length ? gsap.utils.random(ok) : null;
  };

  type CleanupTl = gsap.core.Timeline & { cleanup?: () => void };
  const doJob = (c: ChaosCursor, target: HTMLElement, atFn: (r: Rect) => { x: number; y: number }, build: (tl: CleanupTl, follow: () => void) => void): CleanupTl => {
    busyEls.add(target);
    prepEl(target);
    if (clones.includes(target)) gsap.killTweensOf(target);
    let sel: TrackedEl | null = null;
    const tl = gsap.timeline() as CleanupTl;
    tl.cleanup = () => {
      busyEls.delete(target);
      sel?.remove();
      stopEditing(target);
      if (clones.includes(target) && !stopped) drift(target);
    };
    tl.to(c, { alpha: 1, duration: 0.1 })
      .to(c.p, applyGait(c.name, { ...atFn(docBox(target)), duration: gsap.utils.random(0.45, 0.75), ease: 'power2.inOut' }, { from: { x: c.p.x, y: c.p.y } }), 0)
      .to(c, { press: 0.82, duration: 0.06 })
      .call(() => { sel = makeSel(c, target); });
    build(tl, () => sel?.follow());
    return trackJob(tl.to(c, { press: 1, duration: 0.06 }).to({}, { duration: 0.3 }));
  };

  const jobDrag = (c: ChaosCursor) => {
    const t = pickFree(movable());
    if (!t) return null;
    const r = docBox(t);
    const { dx, dy } = isFloat(t) ? pickFreeOffset(r, 260, 160) : { dx: gsap.utils.random(-1, 1) * Math.min(220, r.width * 1.5 + 40), dy: gsap.utils.random(-1, 1) * 70 };
    return doJob(c, t, (b) => ({ x: b.x, y: b.y }), (tl, follow) => {
      tl.to(t, { ...(isFloat(t) ? { left: `+=${dx}`, top: `+=${dy}` } : { x: `+=${dx}`, y: `+=${dy}` }), duration: 0.8, ease: 'power2.inOut', onUpdate: follow }, '+=0.05')
        .to(c.p, { x: `+=${dx}`, y: `+=${dy}`, duration: 0.8, ease: 'power2.inOut' }, '<');
    });
  };
  const jobScale = (c: ChaosCursor) => {
    const t = pickFree(movable());
    if (!t) return null;
    const state = { s: parseFloat(t.style.scale) || 1, w: t.offsetWidth };
    if (!baseSizes.has(t)) baseSizes.set(t, isFloat(t) ? origWidths.get(t) || state.w : 1);
    const base = baseSizes.get(t)!;
    const cur = isFloat(t) ? state.w : state.s;
    const goal = cur > 1.05 * base && (cur >= 1.7 * base || Math.random() < 0.5)
      ? gsap.utils.random(base, Math.max(base, cur * 0.75))
      : cur * gsap.utils.random(1.15, 1.4);
    let k = gsap.utils.clamp(base, 1.8 * base, goal) / cur;
    const r = docBox(t);
    if (isFloat(t) && k > 1 && hitsText(shifted(r, 0, 0, k))) k = gsap.utils.clamp(base, cur, cur * 0.7) / cur;
    return doJob(c, t, (b) => ({ x: b.right, y: b.bottom }), (tl, follow) => {
      tl.to(state, {
        s: state.s * k,
        w: Math.max(40, state.w * k),
        duration: 0.7,
        ease: 'power2.inOut',
        onUpdate: () => {
          if (isFloat(t)) t.style.width = `${state.w}px`;
          else t.style.scale = String(state.s);
          follow();
        },
      }, '+=0.05').to(c.p, { x: `+=${r.width * (k - 1)}`, y: `+=${r.height * (k - 1)}`, duration: 0.7, ease: 'power2.inOut' }, '<');
    });
  };
  const jobRotate = (c: ChaosCursor) => {
    const t = pickFree(movable());
    if (!t) return null;
    const st = { a: parseFloat(t.style.rotate) || 0 };
    const to = st.a + gsap.utils.random(35, 140) * (Math.random() < 0.5 ? -1 : 1);
    return doJob(c, t, (b) => ({ x: b.right + 12, y: b.top - 12 }), (tl, follow) => {
      tl.to(st, { a: to, duration: 0.75, ease: 'power2.inOut', onUpdate: () => { t.style.rotate = `${st.a}deg`; follow(); } }, '+=0.05')
        .to(c.p, { x: '-=18', y: '+=26', duration: 0.75, ease: 'sine.inOut' }, '<');
    });
  };
  const rewrites = new Map<HTMLElement, string[]>([
    [titleEl, ['I build AI systems.', 'I ship real AI products.', 'I build agents. Agents build apps.', 'I prompt intelligent systems', 'I build products (and vibes)']],
    [ctaLight, ['Let’s sync', 'Get in touch (2)', 'Book a call', 'Hire Deepan', 'Slide into my DMs']],
    [ctaBlue, ['Case studies', 'Portfolio v2', 'Selected works', 'Works (final)', 'Proof of work']],
    [selCompany, ['KiteHut ✨', 'KiteHut (AI edition)', 'KiteHut v9.9', 'KiteHut (probably)']],
  ]);
  if (ledes[0]) rewrites.set(ledes[0], ['AI Engineer and freelancer. 10x builder, 100x on a good day.', 'AI Engineer, agent wrangler, shipping from Chennai.', 'Based in India. Shipping globally.']);
  if (ledes[1]) rewrites.set(ledes[1], ['Building intelligent systems, AI agents, software, a podcast and a newsletter.', 'Building everything, end to end, autonomously.']);
  const textTargets = [titleEl, ...ledes, ctaLight, ctaBlue, selCompany].filter(Boolean) as HTMLElement[];
  const jobCopy = (c: ChaosCursor) => {
    const t = pickFree(textTargets);
    if (!t) return null;
    const opts = rewrites.get(t);
    return doJob(c, t, (b) => ({ x: b.left + Math.min(b.width * 0.8, 160), y: b.y }), (tl, follow) => {
      tl.to(c, { press: 0.8, duration: 0.04, yoyo: true, repeat: 3 }, '+=0.1');
      if (!opts) {
        tl.to({}, { duration: 0.8 });
        return;
      }
      let next = '';
      const v = { p: 0 };
      tl.call(() => {
        next = gsap.utils.random(opts.filter((o) => o !== t.textContent));
        saveHtml(t);
        startEditing(t, c);
      }).to(v, {
        p: 1,
        duration: 0.7,
        ease: 'none',
        onUpdate: () => {
          t.textContent = next.slice(0, Math.round(v.p * next.length));
          follow();
        },
      }, '+=0.08').call(() => stopEditing(t), undefined, '+=0.25');
    });
  };
  const jobSwapObj = (c: ChaosCursor) => {
    const t = pickFree([...floatObjs, ...clones]);
    if (!t) return null;
    const cur = t.getAttribute('src') || '';
    const file = gsap.utils.random(OBJECT_FILES.filter((f) => !cur.endsWith(f)));
    new Image().src = `/objects/${file}`;
    if (!t.dataset.chaosSrc) {
      t.dataset.chaosSrc = cur;
      onRestore(() => {
        if (t.dataset.chaosSrc) t.setAttribute('src', t.dataset.chaosSrc);
        delete t.dataset.chaosSrc;
      });
    }
    return doJob(c, t, (b) => ({ x: b.x, y: b.y }), (tl, follow) => {
      tl.call(() => showKey(c, file, 0, 0.7), undefined, '+=0.05')
        .to(t, { opacity: 0, duration: DUR.fast, ease: EASE.in }, '+=0.3')
        .call(() => { t.setAttribute('src', `/objects/${file}`); follow(); })
        .to(t, { opacity: 1, duration: DUR.base, ease: EASE.out })
        .call(follow);
    });
  };
  const jobLeave = (c: ChaosCursor) =>
    trackJob(
      gsap.timeline()
        .to(c.p, { x: c.p.x < innerWidth / 2 ? -80 : innerWidth + 80, y: `+=${gsap.utils.random(-120, 120)}`, duration: 0.6, ease: 'power2.in' })
        .to({}, { duration: gsap.utils.random(1, 2.5) })
        .set(c.p, { x: Math.random() < 0.5 ? -80 : innerWidth + 80, y: scrollY + gsap.utils.random(80, innerHeight - 160) }),
    );
  const jobWander = (c: ChaosCursor) =>
    trackJob(gsap.timeline().to(c.p, applyGait(c.name, { ...randPt(), duration: gsap.utils.random(0.6, 1), ease: 'sine.inOut' }, { from: { x: c.p.x, y: c.p.y } })));

  const jobLoop = (c: ChaosCursor) => {
    if (stopped) return;
    if (c.away) {
      gsap.delayedCall(0.3, () => jobLoop(c));
      return;
    }
    const r = Math.random();
    const fn = r < 0.25 ? jobDrag : r < 0.4 ? jobScale : r < 0.55 ? jobRotate : r < 0.72 ? jobSwapObj : r < 0.89 ? jobCopy : jobLeave;
    const job = (!(performance.now() - lastScroll < 500) && (fn(c) || jobDrag(c) || jobCopy(c))) || jobWander(c);
    c.job = job;
    job.eventCallback('onComplete', () => {
      activeJobs.delete(job);
      (job as CleanupTl).cleanup?.();
      gsap.delayedCall(gsap.utils.random(0.05, 0.35), () => jobLoop(c));
    });
  };

  let orbitTick: (() => void) | null = null;
  const coarse = matchMedia('(hover: none) and (pointer: coarse)').matches;
  const startAutonomous = () => cursors.forEach((c, i) => gsap.delayedCall(i * 0.25, () => jobLoop(c)));
  if (coarse) {
    master.call(startAutonomous, undefined, 14.2);
  } else {
    master.call(() => {
      cursors.forEach((c) => gsap.killTweensOf(c.p));
      const orbit = { r: 170, rot: -Math.PI / 2, k: 0 };
      trackJob(gsap.to(orbit, { k: 1, duration: 0.5, ease: 'power2.out' }));
      trackJob(gsap.to(orbit, { r: 58, duration: 3, ease: 'power2.inOut' }));
      trackJob(gsap.to(orbit, { rot: `+=${Math.PI * 1.5}`, duration: 4, ease: 'none' }));
      orbitTick = () => {
        cursors.forEach((c, i) => {
          const a = orbit.rot + (i / cursors.length) * Math.PI * 2;
          const k = 0.22 * orbit.k;
          c.p.x += (gsap.utils.clamp(20, innerWidth - 120, focusPt.x + scrollX + Math.cos(a) * orbit.r) - c.p.x) * k;
          c.p.y += (gsap.utils.clamp(scrollY + 40, scrollY + innerHeight - 60, focusPt.y + scrollY + Math.sin(a) * orbit.r) - c.p.y) * k;
        });
      };
      gsap.ticker.add(orbitTick);
    }, undefined, 14);
    master.to(cursors, { press: 0.78, duration: 0.09, yoyo: true, repeat: 3 }, 17.1);
    master.call(() => {
      if (orbitTick) gsap.ticker.remove(orbitTick);
      orbitTick = null;
      startAutonomous();
    }, undefined, 17.8);
  }

  noteAt(gandalf, 'I reorganised the works too. Scroll down.', 16.2, () => ptOnly({ x: scrollX + innerWidth - 10, y: scrollY + innerHeight - (isMobile.matches ? 190 : 64) }), 'left');

  // Rename works on scroll past works section
  let worksRenamed = false;
  const suffixes = [' (final)', ' v2', ' (copy)', ' — AI edition', ' (final) (1)', ' v3', ' (new)', ' (draft)', ' final_final'];
  const onWorksCheck = () => {
    if (stopped || worksRenamed) return;
    const works = q('.works');
    if (works && works.getBoundingClientRect().top < innerHeight * 0.75) {
      worksRenamed = true;
      addNote(gandalf, 'Auto layout is more of a suggestion.', () => ptOnly(gandalf.p), 'right', works);
      gsap.delayedCall(0.7, () => {
        if (stopped) return;
        workCards.forEach((card, i) => {
          const b = card.querySelector<HTMLElement>('.work__meta b');
          if (b) {
            saveHtml(b);
            b.textContent += suffixes[i % suffixes.length];
          }
        });
        if (workCards[0]) addNote(jafar, 'Renamed for search.', workCards[0], 'right');
      });
      gsap.delayedCall(1.2, () => {
        if (stopped) return;
        const [s0, s1] = footerSpans;
        if (s0) { saveHtml(s0); s0.textContent = 'Deepan'; }
        if (s1) { saveHtml(s1); s1.textContent = ''; }
        if (s0?.parentElement) addNote(merlin, 'Rebrand in progress.', s0.parentElement, 'top');
      });
    }
  };
  addEventListener('scroll', onWorksCheck, { passive: true });

  // Floating status dialog
  const dialog = createEl(
    'div',
    { class: 'chaos-dialog ui-panel is-cooking', role: 'status' },
    createEl('span', { class: 'chaos-dialog__dots', 'aria-hidden': 'true' }, createEl('i'), createEl('i'), createEl('i')),
    createEl('p', { class: 'chaos-dialog__title' }, 'The agents are cooking…'),
  );
  if (dock) gsap.to(dock, { autoAlpha: 0, y: 16, duration: 0.25, ease: 'power2.in' });
  document.body.append(dialog);
  gsap.from(dialog, { y: 24, opacity: 0, duration: DUR.slow, delay: 0.15, ease: EASE.out });

  let holdLinks = true;
  master
    .to(dialog, { opacity: 0, y: 8, duration: 0.15 }, 15.65)
    .call(() => {
      holdLinks = false;
      html.classList.remove('is-chaos-hold');
      dialog.classList.remove('is-cooking');
      dialog.setAttribute('role', 'alertdialog');
      dialog.setAttribute('aria-labelledby', 'chaos-title');
      dialog.replaceChildren(
        createEl('p', { class: 'chaos-dialog__title', id: 'chaos-title' }, 'Your agents are off-script'),
        createEl(
          'button',
          { type: 'button', class: 'chaos-dialog__btn', onClick: () => revert() },
          'Revert to last version',
          createEl('kbd', {}, '⌘Z'),
        ),
      );
      dialog.querySelector('button')?.focus({ preventScroll: true });
    }, undefined, 15.8)
    .to(dialog, { opacity: 1, y: 0, duration: DUR.slow, ease: EASE.out }, 15.8);

  const blockNav = (ev: MouseEvent) => {
    if (holdLinks && (ev.target as HTMLElement | null)?.closest('a[href]')) {
      ev.preventDefault();
      ev.stopPropagation();
    }
  };
  document.addEventListener('click', blockNav, true);
  const onKey = (ev: KeyboardEvent) => {
    if (ev.key === 'Escape' || ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === 'z')) {
      ev.preventDefault();
      revert();
    }
  };
  addEventListener('keydown', onKey, true);

  function teardown() {
    master.kill();
    html.classList.remove('is-chaos-rgb', 'is-chaos-outline', 'is-chaos-hold', 'is-chaos');
    removeEventListener('scroll', onScroll);
    removeEventListener('scroll', onWorksCheck);
    gsap.ticker.remove(trackTick);
    if (orbitTick) gsap.ticker.remove(orbitTick);
    editing.forEach((el) => {
      el.classList.remove('chaos-editing');
      el.style.removeProperty('--c');
    });
    gsap.set(container, { clearProps: 'transform' });
    ro.disconnect();
    removeEventListener('keydown', onKey, true);
    document.removeEventListener('click', blockNav, true);
    activeJobs.forEach((j) => j.kill());
    activeJobs.clear();
    layer.querySelectorAll('.chaos-sel').forEach((s) => s.remove());
    clones.forEach((c) => gsap.killTweensOf(c));
    cursors.forEach((c) => gsap.killTweensOf(c.p));
    restores.splice(0).reverse().forEach((fn) => fn());
    gsap.set(floatObjs, { rotate: 0 });
    liveMsg.remove();
  }

  function finish() {
    gsap.ticker.remove(renderCursors);
    layer.remove();
    onDone();
  }

  function restoreDock() {
    if (dock) gsap.to(dock, { autoAlpha: 1, y: 0, duration: DUR.slow, ease: EASE.out, clearProps: 'all' });
  }

  function revert() {
    if (stopped) return;
    stopped = true;
    teardown();
    allNotes.splice(0).forEach((n) => n.remove());
    cursors.forEach((c, i) =>
      gsap.to(c.p, { x: i % 2 ? innerWidth + 80 : -80, y: `+=${gsap.utils.random(-80, 80)}`, duration: 0.5, ease: 'power2.in', delay: i * 0.02 }),
    );
    gsap.from(container, { opacity: 0.6, scale: 0.995, transformOrigin: '50% 0', duration: 0.35, ease: EASE.out, clearProps: 'opacity,transform' });
    if (!dialog.isConnected) {
      document.body.append(dialog);
      if (dock) gsap.to(dock, { autoAlpha: 0, y: 16, duration: 0.2 });
    }
    gsap
      .timeline({
        onComplete: () => {
          dialog.remove();
          restoreDock();
          finish();
        },
      })
      .to(dialog, { opacity: 0, y: 8, duration: 0.15 })
      .call(() => {
        dialog.classList.add('is-sorry');
        dialog.replaceChildren(
          createEl('span', { class: 'chaos-note__who', style: { '--c': saruman.color || 'var(--agent-slate)' } }, 'N'),
          createEl('p', { class: 'chaos-dialog__title' }, 'Reverted. Sorry, we were overfitting.'),
        );
      })
      .to(dialog, { opacity: 1, y: 0, duration: DUR.base, ease: EASE.out })
      .to(dialog, { opacity: 0, y: 16, duration: 0.25, ease: 'power2.in' }, '+=1.8');
  }

  return () => {
    if (stopped) return;
    stopped = true;
    teardown();
    dialog.remove();
    if (dock) gsap.set(dock, { clearProps: 'all' });
    finish();
  };
}

export interface ChaosController {
  start: () => void;
  abort: () => void;
  afterEnter: (ns: string) => void;
}

export function initChaos({
  go,
  listen = true,
}: {
  go: (path: string) => void | Promise<void>;
  listen?: boolean;
}): ChaosController {
  let stopFn: (() => void) | null = null;
  let pending = false;
  const getNs = () => document.querySelector<HTMLElement>('[data-barba="container"]')?.dataset.barbaNamespace;

  function start() {
    const html = document.documentElement;
    if (stopFn || html.classList.contains('is-transitioning')) {
      html.classList.remove('is-chaos-jump');
      return;
    }
    const container = document.querySelector<HTMLElement>('[data-barba="container"]');
    if (!container) return;
    if (prefersReduced()) {
      html.classList.remove('is-chaos-jump');
      const note = createEl(
        'div',
        { class: 'chaos-note chaos-note--center', role: 'status' },
        createEl('span', {}, 'We’d go rogue, but you asked for less motion. Respect.'),
      );
      document.body.append(note);
      window.setTimeout(() => note.remove(), 3500);
      return;
    }
    stopFn = () => {};
    html.classList.add('is-chaos-hold');
    // Return home page from Works mode to Hero mode immediately so .hero is visible before measuring
    document.dispatchEvent(new CustomEvent('home:hero'));
    if (lenisRef) lenisRef.scrollTo(0, { immediate: true });
    scrollTo(0, 0);
    let tries = 0;
    const waitTop = () => {
      const hero = container.querySelector<HTMLElement>('.hero');
      const notReady = scrollY > 2 || container.classList.contains('is-works') || (hero && hero.offsetHeight === 0);
      if (notReady && tries++ < 30) {
        if (container.classList.contains('is-works')) {
          document.dispatchEvent(new CustomEvent('home:hero'));
        }
        if (lenisRef) lenisRef.scrollTo(0, { immediate: true });
        scrollTo(0, 0);
        requestAnimationFrame(waitTop);
        return;
      }
      stopFn = runChaos(container, () => {
        stopFn = null;
      });
    };
    requestAnimationFrame(() => requestAnimationFrame(waitTop));
  }

  if (listen) {
    document.addEventListener('click', (ev) => {
      const target = (ev.target as HTMLElement | null)?.closest('[data-chaos]');
      if (!target) return;
      ev.preventDefault();
      if (getNs() === 'home') start();
      else {
        pending = true;
        go('/');
      }
    });
  }

  return {
    start,
    abort: () => stopFn?.(),
    afterEnter(ns: string) {
      if (pending && ns === 'home') {
        pending = false;
        window.setTimeout(start, 400);
      }
    },
  };
}
