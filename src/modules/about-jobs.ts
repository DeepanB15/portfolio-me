import { gsap, CustomEase, Flip, EASE, DUR, POP_SCALE, createEl, docBox } from './motion';

export interface JobCursor {
  name: string;
  color: string;
  el: HTMLDivElement;
  p: { x: number; y: number };
  press: number;
  alpha: number;
  sel: HTMLDivElement | null;
}

export interface JobHost {
  layer: HTMLElement;
  borrow: (name: string) => JobCursor | null;
  release: (c: JobCursor) => void;
  select: (c: JobCursor, target: HTMLElement, label?: string) => void;
  deselect: (c: JobCursor) => void;
  glide: (tl: gsap.core.Timeline, c: JobCursor, to: { x: number; y: number }, opts?: { speed?: number; from?: { x: number; y: number } }) => void;
  say: (c: JobCursor, text: string, hold?: number) => void;
  unsay: (c: JobCursor) => void;
  following: () => string | null;
  isBusy: () => boolean;
}

interface JobCtx {
  c: JobCursor;
  tl: gsap.core.Timeline;
  at: { x: number; y: number };
  keep: (undo: () => void) => void;
  go: (to: { x: number; y: number }, speed?: number) => JobCtx;
  reach: (getPt: () => { x: number; y: number }, dur?: number) => JobCtx;
  click: (count?: number) => JobCtx;
  wait: (dur: number) => JobCtx;
  select: (target: HTMLElement, label?: string) => JobCtx;
  deselect: () => JobCtx;
  tool: (el: HTMLElement) => HTMLElement;
  show: (el: HTMLElement, getPt: () => { x: number; y: number }) => JobCtx;
  hide: (el?: HTMLElement | symbol | null) => JobCtx;
  keys: (...labels: string[]) => JobCtx;
  gaps: (els: HTMLElement[], hold?: number) => JobCtx;
  note: (target: HTMLElement, text: string, anchor?: HTMLElement | null, getPt?: (() => { x: number; y: number }) | null) => symbol;
  value: (getText: () => string) => { node: HTMLElement; sync: () => void };
  undoAll: () => void;
  cancel?: () => gsap.core.Tween | gsap.core.Timeline;
}

interface JobDef {
  id: string;
  who: string;
  section: 'intro' | 'now' | 'toolkit' | 'team';
  room?: number;
  fragile?: boolean;
  find: () => HTMLElement | null;
  play: (ctx: JobCtx, el: HTMLElement) => void;
}

const NOTE_SYM = Symbol('note');
const HOLD = 3.2;

const readVar = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function gapRect(a: ReturnType<typeof docBox>, b: ReturnType<typeof docBox>) {
  const across = b.left >= a.right - 1;
  return across
    ? {
        across,
        left: a.right,
        top: Math.max(a.top, b.top),
        width: b.left - a.right,
        height: Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top),
      }
    : {
        across,
        left: Math.max(a.left, b.left),
        top: a.bottom,
        width: Math.min(a.right, b.right) - Math.max(a.left, b.left),
        height: b.top - a.bottom,
      };
}

function beside(rect: ReturnType<typeof docBox>, width = 200) {
  const vw = document.documentElement.clientWidth;
  return rect.right + 16 + width < vw
    ? { x: rect.right + 16, y: rect.top - 8 }
    : { x: gsap.utils.clamp(12, vw - width - 12, rect.left), y: rect.bottom + 12 };
}

function makeCtx(host: JobHost, c: JobCursor, tl: gsap.core.Timeline): JobCtx {
  const undos: Array<() => void> = [];
  const tools: HTMLElement[] = [];
  const tickers = new Set<() => void>();
  const tickFn = () => tickers.forEach((fn) => fn());
  gsap.ticker.add(tickFn);
  undos.push(() => {
    tickers.clear();
    gsap.ticker.remove(tickFn);
  });

  const ctx: JobCtx = {
    c,
    tl,
    at: { x: c.p.x, y: c.p.y },
    keep: (fn) => undos.push(fn),
    go(to, speed = 1) {
      host.glide(tl, c, to, { speed, from: ctx.at });
      ctx.at = { x: to.x, y: to.y };
      return ctx;
    },
    reach(getPt, dur = 0.42) {
      tl.to(c.p, { x: () => getPt().x, y: () => getPt().y, duration: dur, ease: 'power2.inOut' });
      return ctx;
    },
    click(count = 1) {
      tl.to(c, { press: 0.8, duration: 0.05, yoyo: true, repeat: count * 2 - 1 });
      return ctx;
    },
    wait(dur) {
      tl.to({}, { duration: dur });
      return ctx;
    },
    select(target, label) {
      tl.call(() => host.select(c, target, label));
      return ctx;
    },
    deselect() {
      tl.call(() => host.deselect(c));
      return ctx;
    },
    tool(el) {
      el.classList.add('ab-tool');
      gsap.set(el, { autoAlpha: 0 });
      host.layer.append(el);
      tools.push(el);
      return el;
    },
    show(el, getPt) {
      tl.call(() => {
        const p = getPt();
        gsap.set(el, { x: p.x, y: p.y });
      }).fromTo(
        el,
        { autoAlpha: 0, scale: POP_SCALE },
        { autoAlpha: 1, scale: 1, duration: DUR.base, ease: EASE.pop },
      );
      return ctx;
    },
    hide(target) {
      if (target === NOTE_SYM) tl.call(() => host.unsay(c));
      else if (target && typeof target !== 'symbol') tl.to(target, { autoAlpha: 0, duration: 0.2 });
      return ctx;
    },
    keys(...labels) {
      const el = ctx.tool(createEl('div', { class: 'chaos-key deal-key' }, ...labels.map((k) => createEl('kbd', {}, k))));
      ctx.show(el, () => ({ x: c.p.x + 16, y: c.p.y + 30 }));
      tl.to(el.children, { y: 1.5, duration: 0.06, yoyo: true, repeat: 1, stagger: 0.05 }).to({}, { duration: 0.35 });
      return ctx.hide(el);
    },
    gaps(els, hold = 2.0) {
      const marks: Array<[HTMLElement, () => void]> = [];
      tl.call(() => {
        for (let i = 0; i < els.length - 1; i++) {
          const el = createEl('div', { class: 'deal-gap ab-tool' }, createEl('span', { class: 'chaos-key chaos-key--value' }));
          let last = '';
          const sync = () => {
            const g = gapRect(docBox(els[i]), docBox(els[i + 1]));
            const key = `${g.left},${g.top},${g.width},${g.height},${g.across}`;
            if (key === last) return;
            last = key;
            el.classList.toggle('is-vertical', !g.across);
            el.style.visibility = g.width < 2 || g.height < 2 ? 'hidden' : '';
            Object.assign(el.style, {
              left: `${g.left}px`,
              top: `${g.top}px`,
              width: `${Math.max(2, g.width)}px`,
              height: `${Math.max(2, g.height)}px`,
            });
            el.firstElementChild!.textContent = `${Math.round(g.across ? g.width : g.height)}`;
          };
          sync();
          host.layer.append(el);
          tools.push(el);
          marks.push([el, sync]);
          tickers.add(sync);
          gsap.fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.15, delay: i * 0.04 });
        }
      });
      tl.to({}, { duration: hold }).call(() => {
        marks.splice(0).forEach(([el, fn]) => {
          tickers.delete(fn);
          gsap.to(el, { opacity: 0, duration: 0.2, onComplete: () => el.remove() });
        });
      });
      return ctx;
    },
    note(target, text, anchor = null, getPt = null) {
      if (!tl.labels.edited) tl.addLabel('edited');
      ctx.reach(() => {
        const vw = document.documentElement.clientWidth;
        if (getPt) return getPt();
        if (anchor) {
          const r = docBox(anchor);
          return { x: Math.min(r.left + 16, vw - 240), y: r.bottom + 8 };
        }
        const r = docBox(target);
        return { x: Math.min(r.right + 10, vw - 240), y: r.top + Math.min(r.height / 2, 28) };
      }, 0.35);
      tl.call(() => host.say(c, text, 2.8));
      return NOTE_SYM;
    },
    value(getText) {
      const node = ctx.tool(createEl('div', { class: 'chaos-key chaos-key--value' }, getText()));
      const pt = () => ({
        x: Math.max(8, Math.min(c.p.x + 18, host.layer.clientWidth - node.offsetWidth - 8)),
        y: c.p.y + 46,
      });
      ctx.show(node, pt);
      return {
        node,
        sync: () => {
          node.textContent = getText();
          gsap.set(node, pt());
        },
      };
    },
    undoAll() {
      undos.splice(0).reverse().forEach((fn) => fn());
      tools.splice(0).forEach((el) => {
        gsap.killTweensOf(el);
        el.remove();
      });
    },
  };

  return ctx;
}

const REWRITE_ALTS: Record<string, string> = {
  'AI Engineer — Build, Break & Ship.': 'Build, break, learn, ship.',
};

function buildJobs(about: HTMLElement): JobDef[] {
  const q = (sel: string) => about.querySelector<HTMLElement>(sel);
  const folder = q('.folder');
  const getTeam = (wide: boolean) => {
    const t = q('.team');
    return t && t.clientWidth >= 400 === wide ? t : null;
  };
  const getSwap = (el: HTMLElement) => {
    const item = el.querySelector<HTMLElement>('.folder__item[data-agent-swap]');
    if (!item) return null;
    return { item, src: item.dataset.agentSwap!, name: item.dataset.agentSwapName || 'Keyboard' };
  };

  return [
    {
      id: 'team-grid',
      who: 'Spider-Gwen',
      section: 'team',
      find: () => getTeam(true),
      play(k, el) {
        const cards = [...el.children] as HTMLElement[];
        const r = docBox(el);
        k.keep(() => el.classList.remove('is-grid'));
        const setGrid = (on: boolean) => () => {
          const state = Flip.getState(cards);
          el.classList.toggle('is-grid', on);
          Flip.from(state, { duration: 0.7, ease: 'power3.inOut' });
        };
        const icons: Record<string, string> = {
          free: '<rect x="3" y="3" width="6" height="6" rx="1.5"/><rect x="11" y="9" width="6" height="6" rx="1.5"/>',
          vertical: '<rect x="4" y="2.5" width="8" height="4.5" rx="1.2"/><rect x="4" y="9" width="8" height="4.5" rx="1.2"/><path d="M15.5 6v8m-2-2 2 2 2-2"/>',
          horizontal: '<rect x="2.5" y="5" width="4.5" height="8" rx="1.2"/><rect x="9" y="5" width="4.5" height="8" rx="1.2"/><path d="M6 16h8m-2-2 2 2-2 2"/>',
          grid: '<rect x="3" y="3" width="6" height="6" rx="1.5"/><rect x="11" y="3" width="6" height="6" rx="1.5"/><rect x="3" y="11" width="6" height="6" rx="1.5"/><rect x="11" y="11" width="6" height="6" rx="1.5"/>',
          wrap: '<path d="M4 6h9a3.5 3.5 0 0 1 0 7H8m2-2-2 2 2 2"/>',
        };
        const mkSeg = (name: string) => {
          const sp = createEl('span', { class: `ab-flow__seg ab-flow__seg--${name}` });
          sp.innerHTML = `<svg viewBox="0 0 20 20" aria-hidden="true">${icons[name]}</svg>`;
          return sp;
        };
        const segs = ['free', 'vertical', 'horizontal', 'grid'].map(mkSeg);
        const ink = createEl('i', { class: 'ab-flow__ink' });
        const segWrap = createEl('span', { class: 'ab-flow__segs' }, ink, ...segs);
        const panel = k.tool(
          createEl('div', { class: 'ab-flow ui-panel' }, createEl('span', { class: 'ab-flow__title' }, 'Flow'), createEl('span', { class: 'ab-flow__row' }, segWrap, mkSeg('wrap'))),
        );
        const markSeg = (idx: number) => () => {
          const s = segs[idx];
          gsap.to(ink, { x: s.offsetLeft, width: s.offsetWidth, duration: DUR.base, ease: EASE.move });
          segs.forEach((n, i) => n.classList.toggle('is-on', i === idx));
        };
        const center = (node: HTMLElement) => () => {
          const b = docBox(node);
          return { x: b.left + b.width * 0.55, y: b.top + b.height * 0.6 };
        };
        k.go({ x: r.right - 24, y: r.top + 10 }).click().select(el, 'Team');
        k.tl.call(() => {
          k.c.sel?.classList.add('deal-sel', 'is-layout');
          if (k.c.sel?.firstElementChild) k.c.sel.firstElementChild.textContent = 'Auto layout';
          markSeg(1)();
        });
        const fitRight = r.right + 230 < document.documentElement.clientWidth;
        k.show(panel, () => {
          const b = docBox(el);
          return fitRight ? { x: b.right + 16, y: b.top } : { x: b.right - 200, y: b.top - 150 };
        }).wait(0.35);
        k.reach(center(segs[3]), 0.4).wait(0.1).click();
        k.tl.call(markSeg(3)).call(setGrid(true)); k.wait(0.85);
        k.gaps(cards.slice(0, 2), 1.8);
        k.tl.addLabel('edited');
        const note = k.note(el, 'Tried six layouts. This one made it to review.', panel);
        k.wait(2.5).hide(note);
        k.tl.addLabel('back');
        k.reach(center(segs[1]), 0.35).click();
        k.tl.call(markSeg(1)).call(setGrid(false)); k.wait(0.85);
        k.hide(panel).deselect();
      },
    },
    {
      id: 'team-order',
      who: 'Spider-Gwen',
      section: 'team',
      fragile: true,
      find: () => getTeam(false),
      play(k, el) {
        const me = el.querySelector<HTMLElement>('[data-agent="Spider-Gwen"]');
        const other = (me?.previousElementSibling || me?.nextElementSibling) as HTMLElement | null;
        if (!me || !other) return;
        const above = me.previousElementSibling === other;
        const rm = docBox(me);
        const ro = docBox(other);
        const dy = above ? rm.top - ro.top : rm.bottom - ro.bottom;
        const push = above ? rm.bottom - ro.bottom : rm.top - ro.top;
        k.keep(() => {
          me.classList.remove('is-dragged');
          gsap.set([me, other], { clearProps: 'transform,zIndex,willChange' });
        });
        k.cancel = () => {
          me.classList.remove('is-dragged');
          return gsap.to([me, other], { y: 0, duration: DUR.base, ease: EASE.out, overwrite: true });
        };
        const pt = () => {
          const b = docBox(me);
          return { x: b.left + b.width * 0.5, y: b.top + 20 };
        };
        const drag = (toY: number, otherY: number, curDy: number, dur: number) => {
          k.tl
            .to(k.c, { press: 0.85, duration: DUR.press / 2 })
            .call(() => {
              me.classList.add('is-dragged');
              gsap.set(me, { zIndex: 2 });
            })
            .to(me, { y: toY, duration: dur, ease: EASE.move }, '>0.08')
            .to(k.c.p, { y: `+=${curDy}`, duration: dur, ease: EASE.move }, '<')
            .to(other, { y: otherY, duration: dur * 0.55, ease: EASE.move }, `<${(dur * 0.3).toFixed(2)}`)
            .call(() => me.classList.remove('is-dragged'), undefined, `>${(dur * 0.15).toFixed(2)}`)
            .to(k.c, { press: 1, duration: DUR.press / 2 }, '<');
        };
        k.go(pt(), 1.4).click().select(me, 'Card');
        k.tl.call(() => k.c.sel?.classList.add('deal-sel', 'is-layout')); k.wait(0.1);
        drag(-dy, push, -dy, 0.55);
        k.gaps(above ? [me, other] : [other, me], 1.1);
        const note = k.note(me, `Moved ${above ? 'up' : 'down'} one. Just checking the gaps.`);
        k.wait(2.4).hide(note);
        k.tl.addLabel('back');
        k.reach(pt, 0.25);
        drag(0, 0, dy, 0.45);
        k.tl.call(() => gsap.set([me, other], { clearProps: 'transform,zIndex,willChange' }));
        k.deselect();
      },
    },
    {
      id: 'resize',
      who: 'Spider-Man 2099',
      section: 'intro',
      find: () => q('.about__avatar'),
      play(k, el) {
        const r = docBox(el);
        const base = el.offsetWidth;
        const target = Math.round(base * 1.8);
        const s = { v: base };
        const clear = () => gsap.set(el, { clearProps: 'transform,transformOrigin' });
        k.keep(clear);
        const apply = () => gsap.set(el, { scale: s.v / base, transformOrigin: '0 100%' });
        k.go({ x: r.right, y: r.top }, 1.2).click().select(el, 'Image');
        const badge = k.value(() => `${Math.round(s.v)} × ${Math.round(s.v)}`);
        k.tl
          .to(k.c, { press: 0.85, duration: 0.06 })
          .to(s, { v: target, duration: 0.65, ease: 'power2.inOut', onUpdate: () => { apply(); badge.sync(); } })
          .to(k.c.p, { x: `+=${target - base}`, y: `-=${target - base}`, duration: 0.65, ease: 'power2.inOut' }, '<')
          .to(k.c, { press: 1, duration: 0.06 });
        const note = k.note(el, 'Exported in 12 sizes. He’ll pick one.');
        k.hide(badge.node).wait(HOLD).hide(note);
        k.tl.addLabel('back');
        k.reach(() => {
          const b = docBox(el);
          return { x: b.right, y: b.top };
        }, 0.3);
        const badge2 = k.value(() => `${Math.round(s.v)} × ${Math.round(s.v)}`);
        k.tl
          .to(k.c, { press: 0.85, duration: 0.06 })
          .to(s, { v: base, duration: 0.55, ease: 'power2.inOut', onUpdate: () => { apply(); badge2.sync(); } })
          .to(k.c.p, { x: `-=${target - base}`, y: `+=${target - base}`, duration: 0.55, ease: 'power2.inOut' }, '<')
          .to(k.c, { press: 1, duration: 0.06 })
          .call(clear);
        k.hide(badge2.node).deselect();
      },
    },
    {
      id: 'upload',
      who: 'Spider-Man 2099',
      section: 'toolkit',
      room: 60,
      find: () => (folder && getSwap(folder) ? folder : null),
      play(k, el) {
        const swap = getSwap(el);
        if (!swap) return;
        const img = swap.item.querySelector('img')!;
        const cap = swap.item.querySelector('figcaption')!;
        const prev = { src: img.getAttribute('src') || '', cap: cap.textContent || '' };
        const prevFile = prev.src.split('/').pop() || 'gmail.webp';
        const nextFile = swap.src.split('/').pop() || 'keyboard.webp';
        k.keep(() => {
          img.setAttribute('src', prev.src);
          cap.textContent = prev.cap;
          gsap.set(img, { clearProps: 'opacity' });
          el.classList.remove('is-open');
        });
        const r = docBox(el);
        k.go({ x: r.left + r.width * 0.5, y: r.top + 30 }, 1.2).click();
        k.tl.call(() => el.classList.add('is-open')); k.wait(0.55);
        k.reach(() => {
          const b = docBox(swap.item);
          return { x: b.right - 8, y: b.top + 10 };
        }, 0.3).click().select(swap.item, 'Image');
        const upload = (label: string) => {
          const bar = createEl('i', { class: 'ab-upload__bar' });
          const ui = k.tool(createEl('div', { class: 'ab-upload ui-panel' }, createEl('span', { class: 'ab-upload__name' }, label), createEl('span', { class: 'ab-upload__track' }, bar)));
          k.show(ui, () => beside(docBox(swap.item), 190));
          k.tl.fromTo(bar, { scaleX: 0 }, { scaleX: 1, duration: 1.05, ease: 'power1.inOut' });
          return ui;
        };
        const swapImg = (src: string, text: string) => {
          k.tl.to(img, { opacity: 0, duration: 0.18 }).call(() => {
            img.setAttribute('src', src);
            cap.textContent = text;
          }).to(img, { opacity: 1, duration: 0.22 });
        };
        k.hide(upload(`Uploading ${nextFile}`));
        swapImg(swap.src, swap.name);
        const note = k.note(el, 'New export. Same tool, lighter.');
        k.wait(HOLD).hide(note);
        k.tl.addLabel('back');
        k.hide(upload(`Uploading ${prevFile}`));
        swapImg(prev.src, prev.cap);
        k.deselect().wait(0.3);
        k.tl.call(() => {
          if (!el.matches(':hover')) el.classList.remove('is-open');
        });
      },
    },
    {
      id: 'easing',
      who: 'Peter Parker',
      section: 'now',
      room: 220,
      find: () => q('.now__card'),
      play(k, el) {
        const r = docBox(el);
        const paris = el.closest('.paris');
        k.keep(() => {
          gsap.set(el, { clearProps: 'transform,opacity' });
          paris?.classList.remove('is-agent');
        });
        const svgNS = 'http://www.w3.org/2000/svg';
        const mk = (tag: string, attrs: Record<string, string | number>) => {
          const n = document.createElementNS(svgNS, tag);
          Object.entries(attrs).forEach(([a, v]) => n.setAttribute(a, String(v)));
          return n;
        };
        const svg = mk('svg', { viewBox: '0 0 140 100' });
        svg.append(
          mk('line', { x1: 10, y1: 88, x2: 130, y2: 88, class: 'ab-ease__axis' }),
          mk('line', { x1: 10, y1: 40, x2: 130, y2: 40, class: 'ab-ease__axis ab-ease__axis--one' }),
        );
        const curve = mk('path', { class: 'ab-ease__curve' });
        const arm1 = mk('line', { class: 'ab-ease__arm' });
        const arm2 = mk('line', { class: 'ab-ease__arm' });
        const dot1 = mk('circle', { r: 4, class: 'ab-ease__dot' });
        const dot2 = mk('circle', { r: 4, class: 'ab-ease__dot' });
        const handles = mk('g', { class: 'ab-ease__handles' });
        handles.append(arm1, arm2, dot1, dot2);
        svg.append(curve, handles);

        const menuVal = createEl('span', { class: 'ab-ease__menu-v' }, 'Ease out');
        const field = createEl('span', { class: 'ab-ease__field' }, menuVal, createEl('span', { 'aria-hidden': 'true' }, '▾'));
        const panel = k.tool(createEl('div', { class: 'ab-ease ui-panel' }, createEl('span', { class: 'ab-ease__title' }, 'Animation'), field, svg as unknown as Node));
        const items = ['Linear', 'Ease in', 'Ease out', 'Ease in and out', 'Bouncy', 'Custom bezier'].map((t) =>
          createEl('span', { class: 'ab-menu__item' }, t),
        );
        const menu = k.tool(createEl('div', { class: 'ab-menu ui-panel' }, ...items));

        const bz = { x1: 0, y1: 0, x2: 0.58, y2: 1 };
        const sx = (v: number) => 10 + v * 120;
        const sy = (v: number) => 88 - v * 48;
        const draw = () => {
          curve.setAttribute('d', `M${sx(0)} ${sy(0)} C${sx(bz.x1)} ${sy(bz.y1)} ${sx(bz.x2)} ${sy(bz.y2)} ${sx(1)} ${sy(1)}`);
          arm1.setAttribute('x1', String(sx(0))); arm1.setAttribute('y1', String(sy(0)));
          arm1.setAttribute('x2', String(sx(bz.x1))); arm1.setAttribute('y2', String(sy(bz.y1)));
          arm2.setAttribute('x1', String(sx(1))); arm2.setAttribute('y1', String(sy(1)));
          arm2.setAttribute('x2', String(sx(bz.x2))); arm2.setAttribute('y2', String(sy(bz.y2)));
          dot1.setAttribute('cx', String(sx(bz.x1))); dot1.setAttribute('cy', String(sy(bz.y1)));
          dot2.setAttribute('cx', String(sx(bz.x2))); dot2.setAttribute('cy', String(sy(bz.y2)));
        };
        draw();
        const ptOnSvg = (u: number, v: number) => () => {
          const b = docBox(svg as unknown as Element);
          return { x: b.left + (sx(u) / 140) * b.width, y: b.top + (sy(v) / 100) * b.height };
        };
        const readout = k.value(() => `${bz.x1.toFixed(2)}, ${bz.y1.toFixed(2)}, ${bz.x2.toFixed(2)}, ${bz.y2.toFixed(2)}`);
        k.tl.set(readout.node, { autoAlpha: 0 });
        const hi = (idx: number) => k.tl.call(() => items.forEach((n, i) => n.classList.toggle('is-on', i === idx)));

        const fitRight = r.right + 250 < document.documentElement.clientWidth;
        k.go({ x: r.right - 30, y: r.top + 16 }).click().select(el, 'Now');
        k.show(panel, () => {
          const b = docBox(el);
          return fitRight ? { x: b.right + 44, y: b.top } : { x: b.left, y: b.bottom + 12 };
        }).wait(0.28);
        k.reach(() => {
          const b = docBox(field);
          return { x: b.left + b.width * 0.7, y: b.top + b.height * 0.6 };
        }, 0.32).click();
        k.show(menu, () => {
          const b = docBox(field);
          return { x: b.left, y: b.bottom + 4 };
        });
        hi(2); k.wait(0.2);
        k.reach(() => {
          const b = docBox(items[5]);
          return { x: b.left + 40, y: b.top + b.height * 0.6 };
        }, 0.35);
        hi(4); k.wait(0.08); hi(5); k.wait(0.15).click();
        k.tl.call(() => {
          menuVal.textContent = 'Custom bezier';
          handles.classList.add('is-on');
        });
        k.hide(menu).wait(0.25);
        k.reach(ptOnSvg(bz.x1, bz.y1), 0.35);
        k.tl
          .to(readout.node, { autoAlpha: 1, duration: 0.15 })
          .call(readout.sync)
          .to(k.c, { press: 0.85, duration: 0.06 })
          .to(bz, { x1: 0.34, y1: 1.56, x2: 0.64, duration: 0.85, ease: 'power2.inOut', onUpdate: () => { draw(); readout.sync(); } })
          .to(k.c.p, { x: () => ptOnSvg(0.34, 1.56)().x, y: () => ptOnSvg(0.34, 1.56)().y, duration: 0.85, ease: 'power2.inOut' }, '<')
          .to(k.c, { press: 1, duration: 0.06 });
        k.hide(readout.node);
        k.tl
          .call(() => {
            CustomEase.create('ab.custom', `M0,0 C${bz.x1},${bz.y1} ${bz.x2},${bz.y2} 1,1`);
            paris?.classList.add('is-agent');
          })
          .fromTo(el, { y: 22, opacity: 0.35 }, { y: 0, opacity: 1, duration: 0.85, ease: 'ab.custom', immediateRender: false });
        const note = k.note(el, 'Bouncier. He’ll say no. He always says no.', panel);
        k.wait(2.5).hide(note);
        k.tl.addLabel('back');
        k.tl.call(() => paris?.classList.remove('is-agent'));
        k.reach(ptOnSvg(0.34, 1.56), 0.25);
        k.tl
          .to(k.c, { press: 0.85, duration: 0.06 })
          .to(bz, { x1: 0, y1: 0, x2: 0.58, duration: 0.55, ease: 'power2.inOut', onUpdate: draw })
          .to(k.c.p, { x: () => ptOnSvg(0, 0)().x, y: () => ptOnSvg(0, 0)().y, duration: 0.55, ease: 'power2.inOut' }, '<')
          .to(k.c, { press: 1, duration: 0.06 })
          .call(() => {
            menuVal.textContent = 'Ease out';
            handles.classList.remove('is-on');
          });
        k.wait(0.35);
        k.hide(panel).deselect();
      },
    },
    {
      id: 'radius',
      who: 'Spider-Man Noir',
      section: 'intro',
      find: () => q('.glossy--email'),
      play(k, el) {
        const r = docBox(el);
        const maxR = el.offsetHeight / 2;
        const s = { v: maxR };
        k.keep(() => el.style.removeProperty('border-radius'));
        const dot = k.tool(createEl('div', { class: 'ab-radius' }));
        const pt = () => {
          const b = docBox(el);
          const off = Math.max(8, s.v * 0.55);
          return { x: b.left + off - 4, y: b.top + off - 4 };
        };
        const apply = () => {
          el.style.borderRadius = `${s.v}px`;
          const p = pt();
          gsap.set(dot, { x: p.x, y: p.y });
        };
        const startOff = Math.max(8, maxR * 0.55);
        k.go({ x: r.left + startOff + 6, y: r.top + startOff + 10 }).click().select(el, 'Button');
        k.show(dot, pt).wait(0.28);
        const badge = k.value(() => `Radius ${Math.round(s.v)}`);
        k.tl
          .call(() => { el.style.borderRadius = `${maxR}px`; })
          .to(k.c, { press: 0.85, duration: 0.06 })
          .to(s, { v: 4, duration: 0.75, ease: 'power2.inOut', onUpdate: () => { apply(); badge.sync(); } })
          .to(k.c.p, { x: `-=${(maxR - 4) * 0.55}`, y: `-=${(maxR - 4) * 0.55}`, duration: 0.75, ease: 'power2.inOut' }, '<')
          .to(k.c, { press: 1, duration: 0.06 });
        const note = k.note(el, 'Off-token radius. Fixed.');
        k.hide(badge.node).wait(HOLD).hide(note);
        k.tl.addLabel('back');
        k.reach(() => { const p = pt(); return { x: p.x + 4, y: p.y + 4 }; }, 0.3);
        const badge2 = k.value(() => `Radius ${Math.round(s.v)}`);
        k.tl
          .to(k.c, { press: 0.85, duration: 0.06 })
          .to(s, { v: maxR, duration: 0.65, ease: 'power2.inOut', onUpdate: () => { apply(); badge2.sync(); } })
          .to(k.c.p, { x: `+=${(maxR - 4) * 0.55}`, y: `+=${(maxR - 4) * 0.55}`, duration: 0.65, ease: 'power2.inOut' }, '<')
          .to(k.c, { press: 1, duration: 0.06 })
          .call(() => el.style.removeProperty('border-radius'));
        k.hide(badge2.node).hide(dot).deselect();
      },
    },
    {
      id: 'button-fill',
      who: 'Spider-Man Noir',
      section: 'intro',
      room: 140,
      find: () => q('.glossy--email'),
      play(k, el) {
        const r = docBox(el);
        k.keep(() => {
          el.classList.remove('glossy--blue');
          el.classList.add('glossy--light');
          gsap.set(el, { clearProps: 'scale' });
        });
        const swatches = [
          ['light', 'button/secondary'],
          ['blue', 'button/primary'],
          ['surface', 'surface/raised'],
        ] as const;
        const sw = createEl('i', { class: 'ab-fill__sw ab-fill__sw--light' });
        const val = createEl('span', {}, 'button/secondary');
        const field = createEl('span', { class: 'ab-fill__row is-field' }, sw, val);
        const panel = k.tool(createEl('div', { class: 'ab-fill ui-panel' }, createEl('span', { class: 'ab-fill__title' }, 'Fill'), field));
        const rows = swatches.map(([kind, label]) =>
          createEl('span', { class: 'ab-fill__row' }, createEl('i', { class: `ab-fill__sw ab-fill__sw--${kind}` }), createEl('span', {}, label)),
        );
        const menu = k.tool(createEl('div', { class: 'ab-menu ui-panel' }, createEl('span', { class: 'ab-fill__title' }, 'Libraries · Colors'), ...rows));
        const center = (node: HTMLElement, fx = 0.5) => () => {
          const b = docBox(node);
          return { x: b.left + b.width * fx, y: b.top + b.height * 0.6 };
        };
        const hi = (row: HTMLElement) => k.tl.call(() => rows.forEach((n) => n.classList.toggle('is-on', n === row)));
        const setBtn = (idx: number) => {
          const [kind, label] = swatches[idx];
          const blue = kind === 'blue';
          k.tl.call(() => {
            sw.className = `ab-fill__sw ab-fill__sw--${kind}`;
            val.textContent = label;
            gsap.timeline()
              .to(el, { scale: 0.94, duration: 0.1, ease: 'power2.in' })
              .call(() => {
                el.classList.toggle('glossy--blue', blue);
                el.classList.toggle('glossy--light', !blue);
              })
              .to(el, { scale: 1, duration: DUR.base, ease: EASE.pop, clearProps: 'scale' });
          });
        };
        k.go({ x: r.right - 12, y: r.bottom - 10 }).click().select(el, 'Button');
        k.show(panel, () => beside(docBox(el))).wait(0.28);
        k.reach(center(sw), 0.35).click();
        k.show(menu, () => { const b = docBox(field); return { x: b.left - 8, y: b.bottom + 6 }; });
        hi(rows[0]); k.wait(0.22);
        k.reach(center(rows[1]), 0.3);
        hi(rows[1]); k.wait(0.18).click();
        setBtn(1);
        k.hide(menu).wait(0.45);
        const note = k.note(el, 'Same fill as the home. Consistency.', panel);
        k.wait(HOLD).hide(note);
        k.tl.addLabel('back');
        k.reach(center(sw), 0.3).click();
        k.show(menu, () => { const b = docBox(field); return { x: b.left - 8, y: b.bottom + 6 }; });
        hi(rows[1]);
        k.reach(center(rows[0]), 0.3);
        hi(rows[0]); k.wait(0.18).click();
        setBtn(0);
        k.hide(menu).wait(0.35).hide(panel).deselect();
      },
    },
    {
      id: 'rewrite',
      who: 'Miles Morales',
      section: 'intro',
      find: () => {
        const p = q('.about__intro .about__claim');
        if (!p) return null;
        const txt = p.textContent?.replace(/\s+/g, ' ').trim() || '';
        return REWRITE_ALTS[txt] ? p : null;
      },
      play(k, el) {
        const origHtml = el.innerHTML;
        const origText = (el.textContent || '').replace(/\s+/g, ' ').trim();
        const alt = REWRITE_ALTS[origText];
        if (!alt) return;
        k.keep(() => {
          el.innerHTML = origHtml;
          el.style.removeProperty('min-height');
        });
        const active = createEl('span', { class: 'chaos-editing', style: { '--c': k.c.color } });
        const ghost = createEl('span', { style: { visibility: 'hidden' } });
        const r = docBox(el);
        k.go({ x: r.left + Math.min(r.width * 0.55, 220), y: r.top + 14 }).click(2).select(el, 'Text');
        const retype = (from: string, to: string) => {
          const s = { v: 0 };
          k.tl
            .to(s, {
              v: from.length,
              duration: 0.42,
              ease: 'none',
              onUpdate: () => {
                const len = from.length - Math.round(s.v);
                active.textContent = from.slice(0, len);
                ghost.textContent = from.slice(len);
              },
            })
            .set(s, { v: 0 })
            .to(s, {
              v: to.length,
              duration: to.length * 0.03,
              ease: 'none',
              onUpdate: () => {
                const len = Math.round(s.v);
                active.textContent = to.slice(0, len);
                ghost.textContent = to.slice(len);
              },
            });
        };
        k.tl.call(() => {
          el.style.minHeight = `${el.offsetHeight}px`;
          active.textContent = origText;
          el.replaceChildren(active, ghost);
        });
        retype(origText, alt);
        k.tl.call(() => active.classList.remove('chaos-editing'));
        const note = k.note(el, 'Draft 14. Waiting for his approval.');
        k.wait(HOLD).hide(note);
        k.tl.addLabel('back');
        k.reach(() => {
          const b = docBox(el);
          return { x: b.left + Math.min(b.width * 0.55, 220), y: b.top + 14 };
        }, 0.32).click(2);
        k.tl.call(() => active.classList.add('chaos-editing'));
        retype(alt, origText);
        k.tl.call(() => {
          el.innerHTML = origHtml;
          el.style.removeProperty('min-height');
        });
        k.deselect();
      },
    },
    {
      id: 'status',
      who: 'Spider-Man India',
      section: 'now',
      find: () => q('.now__state'),
      play(k, el) {
        const card = el.closest<HTMLElement>('.now__card');
        const stateEl = el.querySelector<HTMLElement>('[data-now-state]');
        const subEl = el.querySelector<HTMLElement>('[data-now-sub]');
        if (!card || !stateEl || !subEl) return;
        const orig: [string, string] = [stateEl.textContent || '', subEl.textContent || ''];
        const next: [string, string] = card.classList.contains('is-away')
          ? ['Do not disturb', 'Notifications off']
          : ['In a meeting', 'Back in a bit'];
        const setPair = ([a, b]: [string, string]) => {
          stateEl.textContent = a;
          subEl.textContent = b;
        };
        k.keep(() => {
          setPair(orig);
          card.classList.remove('is-busy');
        });
        const r = docBox(el);
        const syncing = k.tool(createEl('div', { class: 'chaos-key ab-var' }, createEl('span', { class: 'ab-var__k' }, 'Syncing'), createEl('span', { class: 'ab-dots' }, createEl('i'), createEl('i'), createEl('i'))));
        k.go({ x: r.left + 20, y: r.top + 8 }).click().select(stateEl, 'Status');
        k.show(syncing, () => { const b = docBox(el); return { x: b.right + 12, y: b.top }; }).wait(0.85);
        k.tl.call(() => { setPair(next); card.classList.add('is-busy'); });
        k.hide(syncing);
        const note = k.note(card, 'Synced from his calendar. Probably.');
        k.wait(HOLD).hide(note);
        k.tl.addLabel('back');
        k.show(syncing, () => { const b = docBox(el); return { x: b.right + 12, y: b.top }; }).wait(0.85);
        k.tl.call(() => { setPair(orig); card.classList.remove('is-busy'); });
        k.hide(syncing).deselect();
      },
    },
    {
      id: 'focus',
      who: 'Spider-Punk',
      section: 'intro',
      find: () => q('.glossy--email'),
      play(k, el) {
        const r = docBox(el);
        const accent = readVar('--accent') || '#3d8be8';
        k.keep(() => {
          el.classList.remove('is-focus-check');
          gsap.set(el, { clearProps: 'outlineOffset,outlineColor' });
        });
        k.go({ x: r.right + 8, y: r.bottom + 6 }).keys('⇥ Tab');
        k.tl
          .call(() => el.classList.add('is-focus-check'))
          .fromTo(
            el,
            { outlineOffset: 14, outlineColor: 'rgba(0,0,0,0)' },
            { outlineOffset: 2, outlineColor: accent, duration: 0.45, ease: 'power3.out', immediateRender: false },
          );
        const badge = k.value(() => 'Focus ring · 2 px');
        const note = k.note(el, 'Visible on Tab. Keyboard users, rejoice.');
        k.wait(2.5).hide(note).hide(badge.node);
        k.tl.addLabel('back');
        k.tl
          .to(el, { outlineOffset: 14, outlineColor: 'rgba(0,0,0,0)', duration: 0.3, ease: 'power2.in' })
          .call(() => {
            el.classList.remove('is-focus-check');
            gsap.set(el, { clearProps: 'outlineOffset,outlineColor' });
          });
      },
    },
  ];
}

export interface AboutJobsController {
  check: () => boolean;
  perform: (agentName: string) => boolean;
  scrolled: () => void;
  yield: (agentName: string) => void;
  isActive: () => boolean;
  destroy: () => void;
}

export function createAboutJobs(about: HTMLElement, host: JobHost): AboutJobsController {
  const jobs = buildJobs(about);
  const sections: Record<JobDef['section'], string> = {
    intro: '.about__intro',
    now: '.now',
    toolkit: '.about__toolkit',
    team: '.about__team',
  };
  const order: Record<JobDef['section'], string[]> = {
    intro: shuffle(['resize', 'button-fill', 'rewrite', 'radius', 'focus']),
    now: shuffle(['easing', 'status']),
    toolkit: ['upload'],
    team: shuffle(['team-grid', 'team-order']),
  };
  if (order.intro[0] === 'focus') order.intro.push(order.intro.shift()!);

  const done = new Set<string>();
  let active: { c: JobCursor; k: JobCtx; tl: gsap.core.Timeline; el: HTMLElement; job: JobDef; sy0: number; closing?: boolean } | null = null;
  let dead = false;
  let startTimer = 0;
  let nextTimer = 0;

  const isInView = (el: HTMLElement | null) => {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    if (!r.width) return false;
    return r.height > innerHeight * 0.8
      ? r.top >= -40 && r.top <= innerHeight * 0.55
      : r.top >= -20 && r.bottom <= innerHeight + 40;
  };

  const pickJob = (): JobDef | null => {
    for (const sec of Object.keys(sections) as Array<JobDef['section']>) {
      const secEl = about.querySelector<HTMLElement>(sections[sec]);
      if (!isInView(secEl)) continue;
      for (const id of order[sec]) {
        if (done.has(id)) continue;
        const job = jobs.find((j) => j.id === id);
        if (job?.find()) return job;
      }
    }
    return null;
  };

  const finish = () => {
    if (!active) return;
    const { c, k } = active;
    active = null;
    k.undoAll();
    host.release(c);
    clearTimeout(nextTimer);
    if (!dead) {
      nextTimer = window.setTimeout(() => {
        if (done.size >= jobs.length) done.clear();
        check();
      }, 4800);
    }
  };

  const abort = () => {
    if (!active) return;
    active.tl.kill();
    finish();
  };

  const run = (job: JobDef, el: HTMLElement): boolean => {
    const c = host.borrow(job.who);
    if (!c) return false;
    const tl = gsap.timeline({ paused: true, onComplete: finish });
    const k = makeCtx(host, c, tl);
    active = { c, k, tl, el, job, sy0: scrollY };
    job.play(k, el);
    tl.play();
    return true;
  };

  const check = (): boolean => {
    if (dead || active || document.hidden || host.following() || host.isBusy()) return false;
    const job = pickJob();
    if (!job) return false;
    const el = job.find();
    if (!el) return false;
    if (run(job, el)) {
      done.add(job.id);
      return true;
    }
    return false;
  };

  const perform = (agentName: string): boolean => {
    if (dead || host.isBusy()) return false;
    if (active) {
      if (active.c.name === agentName) return true;
      abort();
    }
    const candidates = jobs.filter((j) => j.who === agentName && j.find());
    const unplayed = candidates.filter((j) => !done.has(j.id));
    const job = unplayed.find((j) => isInView(j.find())) ?? unplayed[0] ?? candidates.find((j) => isInView(j.find())) ?? candidates[0];
    if (!job) return false;
    const el = job.find();
    if (!el) return false;
    const rect = docBox(el);
    if (!isInView(el)) {
      window.scrollTo({ top: Math.max(0, rect.top - innerHeight * 0.28), behavior: 'smooth' });
      window.setTimeout(() => {
        if (!dead && !active) {
          if (run(job, el)) done.add(job.id);
        }
      }, 550);
      return true;
    }
    if (run(job, el)) {
      done.add(job.id);
      return true;
    }
    return false;
  };

  const scrolled = () => {
    if (!active || active.closing || host.following()) return;
    const r = active.el.getBoundingClientRect();
    const out = active.job.fragile
      ? Math.abs(scrollY - active.sy0) > 64
      : r.bottom < 40 || r.top > innerHeight - 40;
    if (out) {
      const { tl, k } = active;
      if (k.cancel) {
        active.closing = true;
        tl.kill();
        host.unsay(active.c);
        k.cancel().eventCallback('onComplete', finish);
      } else if (tl.labels.back != null && tl.labels.edited != null && tl.time() >= tl.labels.edited) {
        active.closing = true;
        host.unsay(active.c);
        if (tl.time() < tl.labels.back) tl.seek(tl.labels.back, false);
        tl.timeScale(Math.max(1.2, (tl.duration() - tl.time()) / 0.35)).play();
      } else {
        abort();
      }
    }
    clearTimeout(startTimer);
    clearTimeout(nextTimer);
  };

  // Start the first live job promptly after entering /about/
  startTimer = window.setTimeout(() => {
    check();
  }, 1600);

  return {
    check,
    perform,
    scrolled,
    yield(agentName) {
      if (active?.c.name === agentName) abort();
    },
    isActive: () => !!active,
    destroy() {
      dead = true;
      clearTimeout(startTimer);
      clearTimeout(nextTimer);
      abort();
    },
  };
}
