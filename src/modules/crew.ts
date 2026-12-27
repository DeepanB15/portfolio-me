import { gsap, EASE, DUR, createEl } from './motion';
import { AGENTS, agentInfo, agentLook, applyGait, createBlobEl } from './blob';

export const CURSOR_NAMES = AGENTS.map((a) => a.name);
export const CHAOS_DEFAULT_CURSORS = ['Peter Parker', 'Spider-Punk', 'Spider-Man India', 'Miles Morales', 'Spider-Man Noir'];

export const cursorArrowSvg = (color = 'var(--c)'): string =>
  `<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M1.5 1.2 14 6.6l-5.4 1.5-2.2 5.6z" style="fill:${color};stroke:var(--on-dark)" stroke-width="1.2" stroke-linejoin="round"/></svg>`;

export function shuffle<T>(list: T[]): T[] {
  return list
    .map((item) => [Math.random(), item] as const)
    .sort((a, b) => a[0] - b[0])
    .map(([, item]) => item);
}

export interface FakeCursorSpec {
  name: string;
  color?: string;
  face?: Node;
}

export interface FakeCursor {
  el: HTMLDivElement;
  p: { x: number; y: number };
  alpha: number;
  press: number;
  name: string;
  chat?: HTMLDivElement | null;
  chatTl?: gsap.core.Timeline | null;
}

export function createCursors(
  parent: HTMLElement,
  count: number,
  specs: Array<string | FakeCursorSpec> | null = null,
): FakeCursor[] {
  const pool = specs || shuffle(CURSOR_NAMES);
  return Array.from({ length: count }, (_, i) => {
    const raw = pool[i % pool.length];
    const spec: FakeCursorSpec = typeof raw === 'string' ? { name: raw } : raw;
    const color = spec.color ?? agentInfo(spec.name)?.color ?? 'var(--agent-slate)';
    const el = createEl('div', {
      class: `cv-cursor${spec.face ? ' cv-cursor--agent' : ''}`,
      style: { '--c': color },
    });
    el.innerHTML = cursorArrowSvg(color);
    el.append(createEl('span', {}, spec.face ? spec.face : null, spec.name));
    parent.append(el);
    return { el, p: { x: 0, y: 0 }, alpha: 0, press: 1, name: spec.name };
  });
}

export const pointerState = {
  x: 0,
  y: 0,
  on: false,
  still: 0,
  moved: 0,
  scrolled: 0,
};

let pointerInit = false;
let lastRef = { x: -1e4, y: -1e4 };

export function initPointerTracker(): void {
  if (pointerInit) return;
  pointerInit = true;
  addEventListener(
    'pointermove',
    (ev) => {
      if (ev.pointerType !== 'mouse') return;
      pointerState.x = ev.clientX;
      pointerState.y = ev.clientY;
      pointerState.on = true;
      pointerState.moved = performance.now();
      if (Math.hypot(ev.clientX - lastRef.x, ev.clientY - lastRef.y) > 12) {
        lastRef = { x: ev.clientX, y: ev.clientY };
        pointerState.still = performance.now();
      }
    },
    { passive: true },
  );
  document.documentElement.addEventListener('pointerleave', () => {
    pointerState.on = false;
  });
  addEventListener(
    'scroll',
    () => {
      pointerState.still = pointerState.scrolled = performance.now();
    },
    { passive: true },
  );
}

export const getPointerDoc = (): { x: number; y: number } | null =>
  pointerState.on ? { x: pointerState.x + scrollX, y: pointerState.y + scrollY } : null;

export interface CrewHandle {
  layer: HTMLDivElement;
  cursors: Record<string, FakeCursor>;
  at: (el: Element, fx?: number, fy?: number) => { x: number; y: number };
  enter: (who: string, to: { x: number; y: number }, dur?: number) => gsap.core.Timeline;
  move: (who: string, to: { x: number; y: number }, dur?: number) => gsap.core.Tween;
  click: (who: string) => gsap.core.Timeline;
  leave: (who: string, dur?: number) => gsap.core.Tween;
  say: (who: string, text: string, hold?: number) => gsap.core.Timeline;
  reset: () => void;
  destroy: () => void;
}

export function createCrew(host: HTMLElement, names: string[]): CrewHandle {
  const layer = createEl('div', { class: 'cv-ui case-crew', 'aria-hidden': 'true' });
  host.append(layer);
  const specs = names.map((name) => ({
    name,
    color: agentInfo(name)?.color,
    face: createBlobEl(name, { look: agentLook(name) }),
  }));
  const cursors: Record<string, FakeCursor> = {};
  for (const c of createCursors(layer, specs.length, specs)) {
    gsap.set(c.el, { autoAlpha: 0, x: 0, y: 0 });
    cursors[c.name] = c;
  }

  const at = (el: Element, fx = 0.5, fy = 0.5) => {
    const hr = host.getBoundingClientRect();
    const er = el.getBoundingClientRect();
    return { x: er.left - hr.left + er.width * fx, y: er.top - hr.top + er.height * fy };
  };

  const pos = (c: FakeCursor) => ({
    x: Number(gsap.getProperty(c.el, 'x')) || 0,
    y: Number(gsap.getProperty(c.el, 'y')) || 0,
  });

  const enter = (who: string, to: { x: number; y: number }, dur = 0.6) => {
    const c = cursors[who];
    const w = host.clientWidth;
    const h = host.clientHeight;
    const from = {
      x: to.x < w / 2 ? -40 : w + 20,
      y: Math.min(h - 20, to.y + 80),
    };
    return gsap
      .timeline()
      .set(c.el, { ...from, autoAlpha: 1 })
      .to(c.el, applyGait(who, { x: to.x, y: to.y, duration: dur, ease: 'power2.out' }, { from }));
  };

  const move = (who: string, to: { x: number; y: number }, dur = 0.4) => {
    const c = cursors[who];
    return gsap.to(
      c.el,
      applyGait(who, { x: to.x, y: to.y, duration: dur, ease: 'power2.inOut' }, { from: pos(c) }),
    );
  };

  const click = (who: string) => {
    const c = cursors[who];
    return gsap
      .timeline()
      .to(c.el, { scale: 0.82, duration: 0.06, transformOrigin: '2px 2px' })
      .to(c.el, { scale: 1, duration: 0.08 });
  };

  const leave = (who: string, dur = 0.45) => {
    const c = cursors[who];
    const p = pos(c);
    const w = host.clientWidth;
    return gsap.to(c.el, {
      x: p.x < w / 2 ? -60 : w + 40,
      y: p.y + 60,
      autoAlpha: 0,
      duration: dur,
      ease: 'power2.in',
    });
  };

  const clearChat = (c: FakeCursor) => {
    c.chatTl?.kill();
    c.chat?.remove();
    c.chat = null;
    c.chatTl = null;
  };

  const say = (who: string, text: string, hold = 1.6) => {
    const c = cursors[who];
    clearChat(c);
    const flipLeft = pos(c).x + 240 > host.clientWidth;
    const shown = createEl('span');
    const rest = createEl('span', { style: { visibility: 'hidden' } }, text);
    const chat = createEl('div', { class: `ab-chat${flipLeft ? ' is-left' : ''}` }, shown, rest);
    c.chat = chat;
    c.el.append(chat);
    const v = { n: 0 };
    const tl = gsap
      .timeline()
      .fromTo(
        chat,
        { opacity: 0, scale: 0.8, y: -4 },
        { opacity: 1, scale: 1, y: 0, duration: DUR.base, ease: EASE.pop },
      )
      .to(
        v,
        {
          n: text.length,
          duration: text.length * 0.028,
          ease: 'none',
          onUpdate: () => {
            const idx = Math.round(v.n);
            shown.textContent = text.slice(0, idx);
            rest.textContent = text.slice(idx);
          },
        },
        0.1,
      )
      .to(chat, { opacity: 0, duration: 0.25 }, `+=${hold}`)
      .call(() => clearChat(c));
    c.chatTl = tl;
    return tl;
  };

  const reset = () => {
    for (const c of Object.values(cursors)) {
      clearChat(c);
      gsap.killTweensOf(c.el);
      gsap.set(c.el, { autoAlpha: 0, scale: 1 });
    }
  };

  return {
    layer,
    cursors,
    at,
    enter,
    move,
    click,
    leave,
    say,
    reset,
    destroy: () => {
      reset();
      layer.remove();
    },
  };
}
