import { gsap, EASE, DUR, POP_SCALE, createEl, prefersReduced } from './motion';
import { agentInfo, applyGait } from './blob';
import { cursorArrowSvg } from './crew';
import type Lenis from 'lenis';

const hideToastEl = () => {
  document.querySelector('.cm-toast')?.classList.remove('is-on');
};

const GANDALF = agentInfo('Peter Parker') || { name: 'Peter Parker', color: 'var(--agent-purple)' };

let lastHomeWasWorks = false;

export function getLastHomeWasWorks(): boolean {
  return lastHomeWasWorks;
}

export function resetHomeDealState(toWorks = false): void {
  lastHomeWasWorks = toWorks;
}

function unionRect(els: Element[]) {
  const rects = els.map((e) => e.getBoundingClientRect());
  const left = Math.min(...rects.map((r) => r.left));
  const top = Math.min(...rects.map((r) => r.top));
  return {
    left,
    top,
    width: Math.max(...rects.map((r) => r.right)) - left,
    height: Math.max(...rects.map((r) => r.bottom)) - top,
  };
}

function makeDealRig() {
  const layer = createEl('div', { class: 'deal-layer', 'aria-hidden': 'true' });
  const cursor = createEl('div', {
    class: 'cv-cursor deal-cursor',
    style: { '--c': GANDALF.color },
  });
  cursor.innerHTML = `${cursorArrowSvg(GANDALF.color)}<span>${GANDALF.name}</span>`;
  const arrow = cursor.querySelector<SVGSVGElement>('svg')!;
  const sel = createEl(
    'div',
    { class: 'chaos-sel deal-sel', style: { '--c': GANDALF.color } },
    createEl('span', {}, GANDALF.name),
    ...(['tl', 'tr', 'bl', 'br'] as const).map((pos) =>
      createEl('i', { class: `chaos-sel__h chaos-sel__h--${pos}` }),
    ),
  );
  const key = createEl(
    'div',
    { class: 'chaos-key deal-key' },
    createEl('kbd', {}, '⇧'),
    createEl('kbd', {}, 'A'),
  );
  const gap = createEl(
    'div',
    { class: 'deal-gap' },
    createEl('span', { class: 'chaos-key chaos-key--value' }),
  );
  layer.append(sel, gap, key, cursor);
  document.body.append(layer);
  gsap.set([cursor, sel, key, gap], { autoAlpha: 0 });
  return { layer, cursor, arrow, sel, key, gap };
}

export function initHomeDeal(
  container: HTMLElement,
  opts: { lenis: Lenis; startInWorks?: boolean },
): () => void {
  const hero = container.querySelector<HTMLElement>('.hero');
  const cards = [...container.querySelectorAll<HTMLElement>('.work')];
  const grid = container.querySelector<HTMLElement>('.works__grid');
  if (!hero || !cards.length || !grid || prefersReduced()) {
    container.classList.remove('is-hero', 'is-works', 'is-dealing');
    document.documentElement.classList.remove('home-locked');
    return () => {};
  }
  const heroEl = hero;
  const gridEl = grid;

  const { lenis } = opts;
  const html = document.documentElement;
  const rig = makeDealRig();
  const picks = cards.map((card) =>
    card.appendChild(
      createEl('i', { class: 'deal-pick', 'aria-hidden': 'true', style: { '--c': GANDALF.color } }),
    ),
  );
  gsap.set(picks, { autoAlpha: 0 });

  const metas = cards
    .map((c) => c.querySelector<HTMLElement>('.work__meta'))
    .filter((m): m is HTMLElement => Boolean(m));
  const metaKids = metas.flatMap((m) => [...m.children] as HTMLElement[]);

  const hideMeta = () => {
    gsap.set(metas, { height: 0, paddingTop: 0, paddingBottom: 0, overflow: 'hidden' });
    gsap.set(metaKids, { autoAlpha: 0 });
  };
  const showMeta = () => {
    gsap.set(metas, { clearProps: 'height,paddingTop,paddingBottom,overflow' });
    gsap.set(metaKids, { clearProps: 'opacity,visibility' });
  };
  const keepCardCenters = () => {
    const before = cards.map((c) => c.getBoundingClientRect());
    gsap.set(metas, { clearProps: 'height,paddingTop,paddingBottom,overflow' });
    cards.forEach((c, i) => {
      const a = before[i];
      const b = c.getBoundingClientRect();
      gsap.set(c, {
        x: `+=${a.left + a.width / 2 - (b.left + b.width / 2)}`,
        y: `+=${a.top + a.height / 2 - (b.top + b.height / 2)}`,
      });
    });
  };

  let mode: 'hero' | 'works' =
    opts.startInWorks || location.hash === '#works' || container.classList.contains('is-works')
      ? 'works'
      : 'hero';
  let dealing = false;
  let accum = 0;
  let lastWheel = 0;
  let cooldownUntil = 0;
  let activeTl: gsap.core.Timeline | null = null;

  const setDealing = (on: boolean) => {
    dealing = on;
    container.classList.toggle('is-dealing', on);
  };

  hero.setAttribute('data-lenis-prevent', '');

  const heroAtBottom = () => hero.scrollTop >= hero.scrollHeight - hero.clientHeight - 1;
  const pageAtTop = () => scrollY <= 1;
  const chaosHeld = () =>
    html.classList.contains('is-chaos-hold') || html.classList.contains('is-chaos-jump');

  const setLocked = (lock: boolean) => {
    html.classList.toggle('home-locked', lock);
    if (lock) lenis.stop();
    else lenis.start();
  };

  const setMode = (next: 'hero' | 'works') => {
    mode = next;
    lastHomeWasWorks = next === 'works';
    container.classList.toggle('is-works', next === 'works');
    container.classList.toggle('is-hero', next === 'hero');
  };

  setMode(mode);
  if (mode === 'hero') {
    lenis.scrollTo(0, { immediate: true });
    scrollTo(0, 0);
    setLocked(true);
  } else {
    setLocked(false);
  }

  function dealToWorks({ instant = false } = {}) {
    if (dealing || mode !== 'hero') return;
    accum = 0;
    if (instant) {
      setMode('works');
      lenis.scrollTo(0, { immediate: true });
      scrollTo(0, 0);
      setLocked(false);
      return;
    }
    setDealing(true);
    hideToastEl();
    const fanTargets: Array<{ x: number; y: number }> = [];
    const pickPts: {
      deck?: { left: number; top: number; width: number; height: number };
      picks?: Array<{ x: number; y: number }>;
    } = {};
    const { cursor, arrow, sel, key, gap } = rig;
    const placeBox = (el: HTMLElement, r: { left: number; top: number; width: number; height: number }) =>
      gsap.set(el, { x: r.left, y: r.top, width: r.width, height: r.height });
    const botched = html.classList.contains('is-chaos');
    const rand = gsap.utils.random;
    const dropIdx = rand(0, cards.length - 1, 1);
    const chaosOffsets = cards.map((c) => ({
      x: rand(-0.4, 0.4) * c.offsetWidth,
      y: rand(-40, 56),
      rotate: rand(-12, 12),
    }));

    document.dispatchEvent(new CustomEvent('home:deal', { detail: { botched } }));

    const tl = gsap.timeline({
      onComplete: () => {
        if (activeTl === tl) activeTl = null;
      },
    });
    activeTl = tl;

    tl.to(heroEl, { y: -innerHeight * 1.05, duration: 0.4, ease: 'home.flick' });
    tl.call(() => {
      setMode('works');
      lenis.scrollTo(0, { immediate: true });
      scrollTo(0, 0);
      gsap.set(heroEl, { clearProps: 'transform' });
      heroEl.scrollTop = 0;
      hideMeta();
      const cx = innerWidth / 2;
      const cy = innerHeight * 0.44;
      const mid = (cards.length - 1) / 2;
      const spread = Math.min(innerWidth * 0.32, 280);
      cards.forEach((c, i) => {
        const r = c.getBoundingClientRect();
        const f = mid ? (i - mid) / mid : 0;
        fanTargets[i] = {
          x: cx - (r.left + r.width / 2) + (f * spread) / 2,
          y: cy - (r.top + r.height / 2) + f * f * 18,
        };
        gsap.set(c, {
          x: fanTargets[i].x,
          y: fanTargets[i].y - 56,
          rotate: f * 9,
          scale: 0.35,
          opacity: 0,
          zIndex: 2,
        });
      });
    });

    const stagger = 0.16;
    const pickStart = 0.5;
    tl.to(
      cards,
      {
        y: (i: number) => fanTargets[i].y,
        opacity: 1,
        duration: 0.45,
        ease: 'home.deal',
        stagger,
      },
      'stack',
    );

    tl.call(
      () => {
        const b = unionRect(cards);
        pickPts.deck = {
          left: b.left - 12,
          top: b.top + 56 - 12,
          width: b.width + 24,
          height: b.height + 24,
        };
        pickPts.picks = cards.map((c, i) => {
          const r = c.getBoundingClientRect();
          const last = i === cards.length - 1;
          return {
            x: Math.min(r.left + r.width * (last ? 0.5 : 0.16), innerWidth - 90),
            y: r.top + 56 + r.height * 0.5,
          };
        });
        gsap.set(cursor, { x: innerWidth + 40, y: innerHeight * 0.8, autoAlpha: 1 });
      },
      undefined,
      'stack',
    );

    cards.forEach((_c, i) => {
      const at = pickStart + i * stagger;
      const moveVars: gsap.TweenVars = {
        x: () => pickPts.picks![i].x,
        y: () => pickPts.picks![i].y,
        duration: i ? 0.12 : 0.5,
        ease: i ? 'power2.inOut' : 'power3.out',
      };
      tl.to(cursor, i ? moveVars : applyGait(GANDALF.name, moveVars), `stack+=${i ? at - 0.13 : 0}`)
        .to(
          arrow,
          { scale: 0.82, duration: 0.05, yoyo: true, repeat: 1, transformOrigin: '2px 2px' },
          `stack+=${at}`,
        )
        .to(picks[i], { autoAlpha: 1, duration: 0.08 }, `stack+=${at + 0.03}`);
    });

    tl.addLabel('picked', `stack+=${pickStart + (cards.length - 1) * stagger + 0.14}`)
      .call(
        () => {
          if (pickPts.deck) placeBox(sel, pickPts.deck);
          sel.classList.remove('is-layout');
          if (sel.firstChild) sel.firstChild.textContent = GANDALF.name;
        },
        undefined,
        'picked',
      )
      .fromTo(sel, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.12 }, 'picked');

    tl.addLabel('key', 'picked+=0.3')
      .call(
        () => {
          const last = pickPts.picks!.at(-1)!;
          gsap.set(key, {
            x: Math.min(last.x + 16, innerWidth - key.offsetWidth - 12),
            y: last.y + 48,
          });
        },
        undefined,
        'key',
      )
      .fromTo(
        key,
        { autoAlpha: 0, scale: POP_SCALE },
        { autoAlpha: 1, scale: 1, duration: DUR.base, ease: EASE.pop },
        'key',
      )
      .to(
        key.children,
        { y: 1.5, duration: 0.06, yoyo: true, repeat: 1, stagger: 0.05 },
        'key+=0.16',
      );

    const dealEnd = 0.8 + 0.02 * (cards.length - 1);
    tl.addLabel('layout', 'key+=0.36')
      .to(picks, { autoAlpha: 0, duration: 0.15 }, 'layout')
      .call(
        () => {
          sel.classList.add('is-layout');
          if (sel.firstChild) sel.firstChild.textContent = 'Auto layout';
        },
        undefined,
        'layout',
      )
      .call(keepCardCenters, undefined, 'layout')
      .to(
        metaKids,
        { autoAlpha: 1, duration: DUR.base, ease: EASE.out, clearProps: 'opacity,visibility' },
        'layout+=0.15',
      )
      .to(
        cards,
        {
          x: (i: number) => (botched ? chaosOffsets[i].x : 0),
          y: (i: number) => (botched ? chaosOffsets[i].y : 0),
          rotate: (i: number) => (botched ? chaosOffsets[i].rotate : 0),
          scale: 1,
          duration: 0.8,
          ease: 'home.deal',
          stagger: 0.02,
        },
        'layout',
      )
      .to(
        sel,
        {
          x: () => gridEl.getBoundingClientRect().left - 6,
          y: () => gridEl.getBoundingClientRect().top - 6,
          width: () => gridEl.offsetWidth + 12,
          height: () => gridEl.offsetHeight + 12,
          duration: 0.8,
          ease: 'home.deal',
        },
        'layout',
      )
      .to(key, { autoAlpha: 0, duration: 0.2 }, 'layout+=0.2')
      .to(
        cursor,
        {
          x: () => Math.min(gridEl.getBoundingClientRect().right - 40, innerWidth - 90),
          y: () => innerHeight * 0.55,
          duration: 0.8,
          ease: 'power2.inOut',
        },
        'layout+=0.1',
      );

    if (botched) {
      tl.to(sel, { x: '+=5', duration: 0.05, yoyo: true, repeat: 5, ease: 'none' }, `layout+=${dealEnd}`)
        .call(
          () => {
            const r0 = cards[0].getBoundingClientRect();
            gap.classList.remove('is-vertical');
            if (gap.firstChild) gap.firstChild.textContent = '−24';
            placeBox(gap, { left: r0.right - 24, top: r0.top, width: 24, height: r0.height });
          },
          undefined,
          `layout+=${dealEnd}`,
        )
        .fromTo(gap, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.15 }, `layout+=${dealEnd}`)
        .to(
          cards[dropIdx],
          {
            y: `+=${cards[dropIdx].offsetHeight * 0.35}`,
            rotate: rand([-1, 1]) * rand(70, 95),
            duration: 0.7,
            ease: 'bounce.out',
          },
          `layout+=${dealEnd + 0.25}`,
        )
        .set(cards, { clearProps: 'opacity,zIndex' }, `layout+=${dealEnd + 0.3}`)
        .call(
          () => {
            setDealing(false);
            setLocked(false);
          },
          undefined,
          '<',
        )
        .to([gap, sel], { autoAlpha: 0, duration: 0.25 }, 'layout+=1.6')
        .call(
          () =>
            document.dispatchEvent(
              new CustomEvent('home:dealt', {
                detail: {
                  botched: true,
                  x: gsap.getProperty(cursor, 'x'),
                  y: gsap.getProperty(cursor, 'y'),
                },
              }),
            ),
          undefined,
          'layout+=1.7',
        )
        .set(cursor, { autoAlpha: 0 }, 'layout+=1.7');
    } else {
      tl.call(
        () => {
          const r0 = cards[0].getBoundingClientRect();
          const r1 = cards[1]?.getBoundingClientRect();
          const vert = !r1 || r1.top > r0.top + 4;
          const rect = vert
            ? { left: r0.left, top: r0.bottom, width: r0.width, height: (r1?.top ?? r0.bottom + 16) - r0.bottom }
            : { left: r0.right, top: r0.top, width: r1.left - r0.right, height: r0.height };
          gap.classList.toggle('is-vertical', vert);
          if (gap.firstChild) gap.firstChild.textContent = String(Math.round(vert ? rect.height : rect.width));
          placeBox(gap, rect);
        },
        undefined,
        `layout+=${dealEnd}`,
      )
        .fromTo(gap, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.15 }, `layout+=${dealEnd}`)
        .set(cards, { clearProps: 'transform,opacity,zIndex' }, `layout+=${dealEnd + 0.02}`)
        .call(
          () => {
            setDealing(false);
            setLocked(false);
          },
          undefined,
          '<',
        )
        .to([gap, sel], { autoAlpha: 0, duration: 0.25 }, 'layout+=1.5')
        .to(cursor, { x: innerWidth + 60, y: '-=40', duration: 0.6, ease: 'power2.in' }, 'layout+=1.25')
        .set(cursor, { autoAlpha: 0 });
    }
  }

  function returnToHero({ instant = false } = {}) {
    if (dealing || mode !== 'works') return;
    accum = 0;
    setLocked(true);
    const finish = () => {
      setMode('hero');
      gsap.set(cards, { clearProps: 'transform,zIndex' });
      showMeta();
      gsap.set(hero, { clearProps: 'transform' });
      lenis.scrollTo(0, { immediate: true });
      scrollTo(0, 0);
    };
    activeTl?.progress(1);
    gsap.set([rig.cursor, rig.sel, rig.key, rig.gap, ...picks], { autoAlpha: 0 });
    if (instant || scrollY > innerHeight / 2) {
      finish();
      return;
    }
    setDealing(true);
    heroEl.classList.add('is-returning');
    activeTl = gsap
      .timeline({
        onComplete: () => {
          activeTl = null;
          setDealing(false);
          heroEl.classList.remove('is-returning');
          finish();
        },
      })
      .to(cards, { y: `+=${innerHeight * 1.04}`, duration: 0.55, ease: 'home.push' }, 0)
      .fromTo(heroEl, { y: -innerHeight * 1.05 }, { y: 0, duration: 0.55, ease: 'home.push' }, 0);
  }

  const inCommentUi = (target: EventTarget | null) =>
    Boolean(
      (target as HTMLElement | null)?.closest?.(
        '.cm-thread, .cm-composer, .cm-emoji, .cm-mention-menu, .cm-menu, .cm-panel',
      ),
    );

  const onWheel = (ev: WheelEvent) => {
    if (dealing || chaosHeld() || html.classList.contains('is-transitioning') || inCommentUi(ev.target)) {
      return;
    }
    const now = performance.now();
    if (now - lastWheel > 300) accum = 0;
    lastWheel = now;
    const [atEdge, dir, threshold] = mode === 'hero' ? [heroAtBottom(), 1, 40] : [pageAtTop(), -1, 60];
    if (!atEdge) {
      accum = 0;
      cooldownUntil = now + 600;
      return;
    }
    if (ev.deltaY * dir <= 0 || now < cooldownUntil) {
      accum = 0;
      return;
    }
    accum += Math.abs(ev.deltaY);
    if (accum >= threshold) {
      if (mode === 'hero') dealToWorks();
      else returnToHero();
    }
  };

  let touchY: number | null = null;
  const onTouchStart = (ev: TouchEvent) => {
    touchY =
      !inCommentUi(ev.target) && (mode === 'hero' ? heroAtBottom() : pageAtTop())
        ? ev.touches[0].clientY
        : null;
  };
  const onTouchMove = (ev: TouchEvent) => {
    if (touchY == null || dealing || chaosHeld() || html.classList.contains('is-transitioning')) return;
    const dy = touchY - ev.touches[0].clientY;
    if (mode === 'hero' && dy > 40) {
      touchY = null;
      dealToWorks();
    } else if (mode === 'works' && dy < -60) {
      touchY = null;
      returnToHero();
    }
  };

  const onKeyDown = (ev: KeyboardEvent) => {
    const active = document.activeElement as HTMLElement | null;
    if (
      ev.defaultPrevented ||
      chaosHeld() ||
      ev.metaKey ||
      ev.ctrlKey ||
      ev.altKey ||
      /^(INPUT|TEXTAREA|SELECT)$/.test(active?.tagName || '') ||
      active?.isContentEditable ||
      inCommentUi(active) ||
      (ev.key === ' ' && active?.closest('button, a[href], [role="button"], summary'))
    ) {
      return;
    }
    if (mode === 'hero' && ['ArrowDown', 'PageDown', ' ', 'End'].includes(ev.key)) {
      ev.preventDefault();
      dealToWorks();
    } else if (mode === 'works' && pageAtTop() && ['ArrowUp', 'PageUp'].includes(ev.key)) {
      ev.preventDefault();
      returnToHero();
    }
  };

  const onClick = (ev: MouseEvent) => {
    const a = (ev.target as HTMLElement | null)?.closest<HTMLAnchorElement>('a[href]');
    if (!a || ev.metaKey || ev.ctrlKey || ev.shiftKey) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || url.pathname !== '/') return;
    if (chaosHeld()) {
      ev.preventDefault();
      ev.stopPropagation();
      return;
    }
    const wantsWorks = url.hash === '#works';
    if (wantsWorks ? mode === 'hero' : mode === 'works') {
      ev.preventDefault();
      ev.stopPropagation();
      if (wantsWorks) dealToWorks();
      else returnToHero();
    } else if (wantsWorks) {
      ev.preventDefault();
      ev.stopPropagation();
    }
  };

  const onForceHero = () => {
    activeTl?.progress(1);
    setDealing(false);
    returnToHero({ instant: true });
  };
  const onTidy = (ev: Event) => {
    const instant = (ev as CustomEvent<{ instant?: boolean }>).detail?.instant;
    activeTl?.progress(1);
    gsap.set([rig.cursor, rig.sel, rig.key, rig.gap, ...picks], { autoAlpha: 0 });
    gsap.to(cards, {
      x: 0,
      y: 0,
      rotate: 0,
      duration: instant ? 0 : 0.6,
      ease: 'home.deal',
      overwrite: true,
      clearProps: 'transform,zIndex',
    });
  };
  const onHash = () => {
    if (location.hash === '#works' && mode === 'hero') {
      lenis.scrollTo(0, { immediate: true });
      dealToWorks();
    }
  };

  addEventListener('wheel', onWheel, { passive: true });
  addEventListener('touchstart', onTouchStart, { passive: true });
  addEventListener('touchmove', onTouchMove, { passive: true });
  addEventListener('keydown', onKeyDown);
  document.addEventListener('click', onClick, true);
  document.addEventListener('home:hero', onForceHero);
  document.addEventListener('home:tidy', onTidy);
  addEventListener('hashchange', onHash);

  return () => {
    removeEventListener('hashchange', onHash);
    hero.removeAttribute('data-lenis-prevent');
    removeEventListener('wheel', onWheel);
    removeEventListener('touchstart', onTouchStart);
    removeEventListener('touchmove', onTouchMove);
    removeEventListener('keydown', onKeyDown);
    document.removeEventListener('click', onClick, true);
    document.removeEventListener('home:hero', onForceHero);
    document.removeEventListener('home:tidy', onTidy);
    activeTl?.kill();
    rig.layer.remove();
    picks.forEach((p) => p.remove());
    gsap.set([hero, ...cards], { clearProps: 'transform,opacity,zIndex' });
    html.classList.remove('home-locked');
    lenis.start();
  };
}
