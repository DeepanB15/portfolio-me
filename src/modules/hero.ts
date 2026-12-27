import { gsap, Draggable, InertiaPlugin, EASE, DUR, createEl, idle, prefersReduced } from './motion';

function makeFloatFrame(obj: HTMLImageElement): HTMLSpanElement {
  const base = (obj.src.split('/').pop() || 'object').split('.')[0].replace(/-/g, ' ');
  const label = base.replace(/\b\w/g, (ch) => ch.toUpperCase());
  const frame = createEl(
    'span',
    { class: 'float-frame', 'aria-hidden': 'true' },
    createEl('b', { class: 'float-frame__name' }, label),
    ...(['tl', 'tr', 'bl', 'br'] as const).map((pos) =>
      createEl('i', { class: `sel__c float-frame__h float-frame__h--${pos}` }),
    ),
    createEl('span', { class: 'float-frame__size' }, `${Math.round(obj.offsetWidth)} × ${Math.round(obj.offsetHeight)}`),
  );
  obj.after(frame);
  return frame;
}

export function initHero(
  container: HTMLElement,
  onScrollToWorks?: () => void,
): () => void {
  const hero = container.querySelector<HTMLElement>('.hero');
  if (!hero) return () => {};

  const reduced = prefersReduced();
  const cleanups: Array<() => void> = [];

  // Crisp settle lift — opacity stays 1 so boot-to-live reveal never dims
  if (!reduced) {
    const heroItems = hero.querySelectorAll<HTMLElement>(
      '.hero__avatar, .hero__hello, .hero__at, .hero__title, .lede, .hero__cta, .hero__hint',
    );
    gsap.fromTo(
      heroItems,
      { y: 10 },
      { y: 0, opacity: 1, duration: 0.42, stagger: 0.04, ease: 'power3.out', clearProps: 'transform' },
    );
  }

  // Smooth scroll to #works when clicking the blue Works CTA
  const worksCta = hero.querySelector<HTMLAnchorElement>('.hero__cta a[href="#works"]');
  if (worksCta && onScrollToWorks) {
    const onClick = (ev: MouseEvent) => {
      ev.preventDefault();
      onScrollToWorks();
    };
    worksCta.addEventListener('click', onClick);
    cleanups.push(() => worksCta.removeEventListener('click', onClick));
  }

  const objs = [...hero.querySelectorAll<HTMLImageElement>('.float-obj')];
  if (!objs.length) return () => cleanups.forEach((fn) => fn());

  if (!reduced) {
    const bobs = objs.map((obj) =>
      gsap.to(obj, {
        y: `+=${gsap.utils.random(8, 16)}`,
        rotate: gsap.utils.random(-6, 6),
        duration: gsap.utils.random(2.4, 3.8),
        ease: 'sine.inOut',
        yoyo: true,
        repeat: -1,
        delay: gsap.utils.random(0, 1.5),
      }),
    );
    cleanups.push(() => bobs.forEach((b) => b.kill()));

    const wraps = objs.map((obj) => {
      const existing = obj.parentElement?.classList.contains('float-wrap')
        ? obj.parentElement
        : null;
      const wrap = existing || createEl('span', { class: 'float-wrap' });
      if (!existing) {
        obj.before(wrap);
        wrap.append(obj);
      }
      return {
        wrap,
        depth: Number(obj.dataset.depth) || 0.5,
        qx: gsap.quickTo(wrap, 'x', { duration: 0.8, ease: 'power3.out' }),
        qy: gsap.quickTo(wrap, 'y', { duration: 0.8, ease: 'power3.out' }),
      };
    });

    let heroVisible = true;
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(
        (entries) => {
          heroVisible = Boolean(entries[0]?.isIntersecting);
          bobs.forEach((b) => (heroVisible ? b.resume() : b.pause()));
        },
        { threshold: 0.01 },
      );
      io.observe(hero);
      cleanups.push(() => io.disconnect());
    }

    const onParallax = (ev: PointerEvent) => {
      if (!heroVisible || ev.pointerType !== 'mouse') return;
      const nx = ev.clientX / innerWidth - 0.5;
      const ny = ev.clientY / innerHeight - 0.5;
      wraps.forEach((w) => {
        w.qx(-nx * 40 * w.depth);
        w.qy(-ny * 30 * w.depth);
      });
    };
    addEventListener('pointermove', onParallax, { passive: true });
    cleanups.push(() => removeEventListener('pointermove', onParallax));
  }

  // Live Figma selection frame tracking
  let activeFrame: { obj: HTMLImageElement; frame: HTMLSpanElement } | null = null;
  const syncFrame = () => {
    if (!activeFrame) return;
    const { obj, frame } = activeFrame;
    const cs = getComputedStyle(obj);
    Object.assign(frame.style, {
      left: `${obj.offsetLeft}px`,
      top: `${obj.offsetTop}px`,
      width: `${obj.offsetWidth}px`,
      height: `${obj.offsetHeight}px`,
      transform: cs.transform,
      zIndex: String((Number(cs.zIndex) || 0) + 1),
    });
    const sizeEl = frame.querySelector('.float-frame__size');
    if (sizeEl) sizeEl.textContent = `${Math.round(obj.offsetWidth)} × ${Math.round(obj.offsetHeight)}`;
  };
  gsap.ticker.add(syncFrame);
  cleanups.push(() => {
    gsap.ticker.remove(syncFrame);
    container.querySelectorAll('.float-frame').forEach((f) => f.remove());
  });

  const innerBox = () => {
    const rects = [...container.querySelectorAll<HTMLElement>('.hero__inner > *')]
      .map((el) => el.getBoundingClientRect())
      .filter((r) => r.width && r.height);
    if (!rects.length) return null;
    return {
      left: Math.min(...rects.map((r) => r.left)),
      top: Math.min(...rects.map((r) => r.top)),
      right: Math.max(...rects.map((r) => r.right)),
      bottom: Math.max(...rects.map((r) => r.bottom)),
    };
  };

  const returning = new Set<Element>();

  const bounceBack = (dragger: Draggable) => {
    const el = dragger.target as HTMLElement;
    returning.add(el);
    gsap.to(el, {
      x: 0,
      y: 0,
      duration: DUR.show,
      ease: EASE.spring,
      onUpdate: () => dragger.update(),
      onComplete: () => {
        returning.delete(el);
      },
    });
  };

  const checkOverlap = (dragger: Draggable) => {
    const box = innerBox();
    if (!box) return;
    const r = (dragger.target as HTMLElement).getBoundingClientRect();
    const ox = Math.max(0, Math.min(r.right, box.right) - Math.max(r.left, box.left));
    const oy = Math.max(0, Math.min(r.bottom, box.bottom) - Math.max(r.top, box.top));
    if (r.width * r.height > 0 && (ox * oy) / (r.width * r.height) > 0.3) {
      bounceBack(dragger);
    }
  };

  const wrapThrow = (dragger: Draggable, vx: number) => {
    const el = dragger.target as HTMLElement;
    const hr = hero.getBoundingClientRect();
    const er = el.getBoundingClientRect();
    const dir = Math.sign(vx);
    const d1 = dir > 0 ? hr.right - er.left + 12 : hr.left - er.right - 12;
    const jump = dir > 0 ? -(hr.width + er.width + 24) : hr.width + er.width + 24;
    const d2 =
      dir > 0
        ? hr.left + hr.width * 0.06 - (er.left + d1 + jump)
        : hr.right - hr.width * 0.06 - (er.right + d1 + jump);
    const speed = Math.min(Math.abs(vx), 6000);
    returning.add(el);
    gsap
      .timeline({
        onUpdate: () => dragger.update(),
        onComplete: () => {
          returning.delete(el);
          dragger.update();
          checkOverlap(dragger);
        },
      })
      .to(el, {
        x: `+=${d1}`,
        rotate: `+=${dir * 40}`,
        duration: Math.abs(d1) / speed + DUR.press / 2,
        ease: EASE.in,
      })
      .set(el, { x: `+=${jump}` })
      .to(el, {
        x: `+=${d2}`,
        rotate: `-=${dir * 40}`,
        duration: DUR.show,
        ease: EASE.out,
      });
  };

  // Defer Draggable/physics setup off the critical boot task (especially helps mobile TBT)
  let alive = true;
  cleanups.push(() => { alive = false; });

  const setupPhysics = () => {
    if (!alive) return;
    const draggers = Draggable.create(objs, {
    inertia: true,
    bounds: hero,
    edgeResistance: 0.7,
    zIndexBoost: true,
    onPress() {
      const target = this.target as HTMLImageElement;
      target.classList.add('is-dragged');
      gsap.to(target, { scale: 1.12, duration: 0.2 });
      const frame = target.nextElementSibling?.classList.contains('float-frame')
        ? (target.nextElementSibling as HTMLSpanElement)
        : makeFloatFrame(target);
      activeFrame = { obj: target, frame };
      syncFrame();
      gsap.killTweensOf(frame);
      gsap.to(frame, { autoAlpha: 1, duration: DUR.fast, ease: EASE.out });
    },
    onRelease() {
      const target = this.target as HTMLImageElement;
      target.classList.remove('is-dragged');
      gsap.to(target, { scale: 1, duration: 0.5, ease: 'elastic.out(1, 0.4)' });
      const frame = activeFrame?.frame;
      if (frame) {
        gsap.to(frame, {
          autoAlpha: 0,
          duration: DUR.base,
          ease: EASE.out,
          delay: 0.25,
          onComplete: () => {
            if (activeFrame?.frame === frame) activeFrame = null;
          },
        });
      }
      const vx = InertiaPlugin.getVelocity(target, 'x');
      const self = this as unknown as Draggable;
      if (Math.abs(vx) > 2500) {
        gsap.delayedCall(0, () => {
          self.tween?.kill();
          gsap.killTweensOf(target, 'x');
          wrapThrow(self, vx);
        });
      } else {
        gsap.delayedCall(0.05, () => {
          if (!self.isThrowing) checkOverlap(self);
        });
      }
    },
    onThrowComplete() {
      checkOverlap(this as unknown as Draggable);
    },
  });
  cleanups.push(() => draggers.forEach((d) => d.kill()));

  // Circle collision physics between floating objects
  const bodies = draggers.map((d) => ({
    d,
    el: d.target as HTMLElement,
    vx: 0,
    vy: 0,
    idle: true,
    moved: false,
  }));
  let wakeFrames = 0;

  const isBusy = (b: (typeof bodies)[number]) =>
    b.d.isPressed || b.d.isThrowing || returning.has(b.el);

  const physicsTick = () => {
    if (!hero.offsetParent) return;
    if (bodies.some((b) => isBusy(b) || Math.abs(b.vx) + Math.abs(b.vy) > 0.05)) {
      wakeFrames = 45;
    } else if (wakeFrames > 0) {
      wakeFrames--;
    } else {
      return;
    }
    const dt = gsap.ticker.deltaRatio(60);
    const hr = hero.getBoundingClientRect();
    const circles = bodies.map((b) => {
      const r = b.el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, rad: Math.min(r.width, r.height) * 0.4, box: r };
    });

    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const a = circles[i];
        const b = circles[j];
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        let dist = Math.hypot(dx, dy);
        const minDist = a.rad + b.rad;
        if (dist >= minDist) continue;
        if (dist < 0.5) {
          dx = 1;
          dy = 0;
          dist = 1;
        }
        const busyA = isBusy(bodies[i]);
        const busyB = isBusy(bodies[j]);
        if (busyA && busyB) continue;
        const wA = busyA ? 0 : busyB ? 1 : 0.5;
        const wB = busyB ? 0 : busyA ? 1 : 0.5;
        const push = (minDist - dist) * 0.22 * dt;
        const nx = dx / dist;
        const ny = dy / dist;
        bodies[i].vx -= nx * push * wA;
        bodies[i].vy -= ny * push * wA;
        bodies[j].vx += nx * push * wB;
        bodies[j].vy += ny * push * wB;
      }
    }

    bodies.forEach((b, i) => {
      if (isBusy(b)) {
        b.vx = b.vy = 0;
        return;
      }
      const speed = Math.hypot(b.vx, b.vy);
      if (speed < 0.05) {
        b.vx = b.vy = 0;
        if (b.moved) {
          b.moved = false;
          checkOverlap(b.d);
        }
        return;
      }
      if (speed > 14) {
        b.vx *= 14 / speed;
        b.vy *= 14 / speed;
      }
      if (b.idle) {
        gsap.killTweensOf(b.el, 'y');
        b.idle = false;
      }
      const box = circles[i].box;
      if ((box.left + b.vx < hr.left && b.vx < 0) || (box.right + b.vx > hr.right && b.vx > 0)) b.vx = 0;
      if ((box.top + b.vy < hr.top && b.vy < 0) || (box.bottom + b.vy > hr.bottom && b.vy > 0)) b.vy = 0;
      gsap.set(b.el, { x: `+=${b.vx * dt}`, y: `+=${b.vy * dt}` });
      b.d.update();
      b.moved = true;
      const damp = 0.86 ** dt;
      b.vx *= damp;
      b.vy *= damp;
    });
  };

  gsap.ticker.add(physicsTick);
  cleanups.push(() => gsap.ticker.remove(physicsTick));

  let resizeTimer = 0;
  const onResize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (!hero.offsetParent) return;
      const hr = hero.getBoundingClientRect();
      draggers.forEach((d) => {
        const er = (d.target as HTMLElement).getBoundingClientRect();
        if (
          er.right < hr.left + er.width / 2 ||
          er.left > hr.right - er.width / 2 ||
          er.bottom < hr.top + er.height / 2 ||
          er.top > hr.bottom - er.height / 2
        ) {
          bounceBack(d);
        } else {
          checkOverlap(d);
        }
      });
    }, 200);
  };
  addEventListener('resize', onResize, { passive: true });
  cleanups.push(() => {
    clearTimeout(resizeTimer);
    removeEventListener('resize', onResize);
  });
  };

  if (matchMedia('(pointer: coarse)').matches) idle(setupPhysics);
  else {
    const t = window.setTimeout(setupPhysics, 0);
    cleanups.push(() => clearTimeout(t));
  }

  return () => {
    cleanups.forEach((fn) => fn());
  };
}
