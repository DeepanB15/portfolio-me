import { AGENTS, agentLook, createBlobEl } from './blob';
import { attachGaze, type GazeHandle } from './gaze';
import { trackEvent } from './analytics';
import type { ChaosController } from './chaos';
import type Lenis from 'lenis';

type PeekEl = HTMLSpanElement & { eyes?: GazeHandle[] | null };

function showPeek(btn: HTMLElement): void {
  let peekEl = btn.querySelector<PeekEl>('.chaos-peek');
  if (!peekEl) {
    peekEl = document.createElement('span') as PeekEl;
    btn.append(peekEl);
  }
  peekEl.classList.add('chaos-peek');
  peekEl.setAttribute('aria-hidden', 'true');
  peekEl.eyes?.forEach((g) => g.stop());

  const trio = AGENTS.map((a) => [Math.random(), a] as const)
    .sort((a, b) => a[0] - b[0])
    .slice(0, 3)
    .map(([, agent]) =>
      createBlobEl(agent.name, { animate: true, look: agentLook(agent.name) }),
    );

  peekEl.replaceChildren(...trio);
  peekEl.eyes = trio.map((el) => attachGaze(el, { target: btn }));
  peekEl.classList.remove('is-up');
  void peekEl.offsetWidth;
  if (btn.matches(':hover, :focus-visible')) {
    peekEl.classList.add('is-up');
  }
}

function hidePeek(btn: HTMLElement): void {
  const peekEl = btn.querySelector<PeekEl>('.chaos-peek');
  if (!peekEl) return;
  peekEl.classList.remove('is-up');
  peekEl.eyes?.forEach((g) => g.stop());
  peekEl.eyes = null;
}

function fitFooterName(nameEl: HTMLElement): void {
  const frame = nameEl.parentElement;
  if (!frame) return;
  const styles = getComputedStyle(nameEl);
  const padX = parseFloat(styles.paddingLeft) + parseFloat(styles.paddingRight);
  const borderX = parseFloat(styles.borderLeftWidth) + parseFloat(styles.borderRightWidth);
  const targetWidth = frame.getBoundingClientRect().width - padX - borderX;
  if (targetWidth <= 0) return;

  const prevFit = nameEl.style.getPropertyValue('--fit');
  const testSize = 100;
  nameEl.style.setProperty('--fit', `${testSize}px`);
  const range = document.createRange();
  range.selectNodeContents(nameEl);
  const measured = range.getBoundingClientRect().width;
  if (measured > 0) {
    const fitted = Math.max(24, Math.floor((targetWidth / measured) * testSize * 0.992));
    nameEl.style.setProperty('--fit', `${fitted}px`);
  } else if (prevFit) {
    nameEl.style.setProperty('--fit', prevFit);
  }
}

let chaosCtrl: ChaosController | null = null;
let chaosModPromise: Promise<typeof import('./chaos')> | null = null;
let chaosLenis: Lenis | null = null;
let onHideToast: (() => void) | null = null;
let chaosPending = false;

export function setFooterToastHider(fn: () => void): void {
  onHideToast = fn;
}
let chaosTimer = 0;
let globalChaosBound = false;
let navigateFn: (path: string) => void | Promise<void> = (path) => {
  location.href = path;
};

export function setChaosLenisRef(lenis: Lenis | null): void {
  chaosLenis = lenis;
}

function loadChaos(): Promise<ChaosController> {
  if (chaosCtrl) return Promise.resolve(chaosCtrl);
  chaosModPromise ??= import('./chaos');
  return chaosModPromise.then((mod) => {
    mod.setChaosLenis(chaosLenis);
    chaosCtrl ??= mod.initChaos({ go: navigateFn, listen: false });
    return chaosCtrl;
  });
}

export function setChaosNavigator(go: (path: string) => void | Promise<void>): void {
  navigateFn = go;
}

export function abortChaos(): void {
  chaosCtrl?.abort();
}

export function notifyChaosAfterEnter(ns: string): void {
  if (!chaosPending) return;
  chaosPending = false;
  clearTimeout(chaosTimer);
  if (ns === 'home') {
    loadChaos().then((ctrl) => ctrl.start()).catch(() => {
      document.documentElement.classList.remove('is-chaos-jump');
    });
  } else {
    document.documentElement.classList.remove('is-chaos-jump');
  }
}

function bindGlobalChaos(): void {
  if (globalChaosBound) return;
  globalChaosBound = true;

  const getNs = () =>
    document.querySelector<HTMLElement>('[data-barba="container"]')?.dataset.barbaNamespace;

  document.addEventListener('click', (ev) => {
    const btn = (ev.target as HTMLElement | null)?.closest<HTMLElement>('[data-chaos]');
    if (!btn) return;
    ev.preventDefault();
    hidePeek(btn);
    onHideToast?.();
    trackEvent('chaos_triggered');
    if (getNs() === 'home') {
      loadChaos().then((ctrl) => ctrl.start()).catch(() => {});
    } else {
      chaosPending = true;
      document.documentElement.classList.add('is-chaos-jump');
      const reset = () => {
        chaosPending = false;
        document.documentElement.classList.remove('is-chaos-jump');
      };
      clearTimeout(chaosTimer);
      chaosTimer = window.setTimeout(reset, 12000);
      Promise.resolve(navigateFn('/')).catch(reset);
    }
  });

  const onEnter = (ev: Event) => {
    const btn = (ev.target as HTMLElement | null)?.closest?.('[data-chaos]') as HTMLElement | null;
    if (btn && !btn.contains((ev as PointerEvent | FocusEvent).relatedTarget as Node | null)) {
      showPeek(btn);
      // Warm lazy chaos chunk on hover/focus so click responds instantly
      if (!chaosModPromise) chaosModPromise = import('./chaos');
    }
  };
  const onLeave = (ev: Event) => {
    const btn = (ev.target as HTMLElement | null)?.closest?.('[data-chaos]') as HTMLElement | null;
    if (btn && !btn.contains((ev as PointerEvent | FocusEvent).relatedTarget as Node | null)) {
      hidePeek(btn);
    }
  };
  document.addEventListener('pointerover', onEnter);
  document.addEventListener('pointerout', onLeave);
  document.addEventListener('focusin', onEnter);
  document.addEventListener('focusout', onLeave);
}

export function initFooter(container: HTMLElement): () => void {
  bindGlobalChaos();
  const footer = container.querySelector<HTMLElement>('.big-footer');
  if (!footer) return () => {};

  const cleanups: Array<() => void> = [];
  const nameEl = footer.querySelector<HTMLElement>('.big-footer__name');
  if (nameEl) {
    let fitted = false;
    const runFit = () => {
      // Skip measuring while footer is hidden inside home hero lock to avoid boot forced reflow
      if (container.classList.contains('is-hero')) return;
      fitted = true;
      fitFooterName(nameEl);
    };
    if (!container.classList.contains('is-hero')) {
      document.fonts.ready.then(runFit);
    }
    const onDeal = () => {
      if (!fitted) requestAnimationFrame(runFit);
    };
    document.addEventListener('home:deal', onDeal);
    let ro: ResizeObserver | null = null;
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          runFit();
        }
      }, { rootMargin: '200px' });
      io.observe(footer);
      cleanups.push(() => io.disconnect());
    } else {
      ro = new ResizeObserver(runFit);
      ro.observe(footer);
    }
    const onResize = () => runFit();
    addEventListener('resize', onResize, { passive: true });
    cleanups.push(() => {
      ro?.disconnect();
      document.removeEventListener('home:deal', onDeal);
      removeEventListener('resize', onResize);
    });
  }

  return () => {
    cleanups.forEach((fn) => fn());
    footer.querySelectorAll<HTMLElement>('[data-chaos]').forEach(hidePeek);
  };
}
