import barba from '@barba/core';
import Lenis from 'lenis';
import { gsap, ScrollTrigger, prefersReduced } from './modules/motion';
import { initAnalytics, trackEvent } from './modules/analytics';
import {
  prefetchCanvasSnapshots,
  rememberPageSnapshot,
  resolveNamespace,
  runBootCanvas,
  runCanvasRouteTransition,
} from './modules/canvas-transition';
import { initComments, renderPageComments, setTool, showToast } from './modules/comments';
import { initDock, syncDock } from './modules/dock';
import {
  abortChaos,
  initFooter,
  notifyChaosAfterEnter,
  setChaosLenisRef,
  setChaosNavigator,
} from './modules/footer';
import { initHero } from './modules/hero';
import { getLastHomeWasWorks, initHomeDeal, resetHomeDealState } from './modules/home-deal';
import { initTheme } from './modules/theme';
import { initWorks } from './modules/works';

// Enable Vercel Web Analytics in production deployments on Vercel
initAnalytics();

const reducedMotion = prefersReduced();

const lenis = new Lenis({
  autoRaf: false,
  smoothWheel: !reducedMotion,
  syncTouch: false,
});

setChaosLenisRef(lenis);
setChaosNavigator((path) => barba.go(path));

lenis.on('scroll', ScrollTrigger.update);
gsap.ticker.add((time) => {
  lenis.raf(time * 1000);
});
gsap.ticker.lagSmoothing(0);

function scrollToTarget(target: number | HTMLElement, immediate = false): void {
  if (immediate) {
    lenis.scrollTo(target, { immediate: true });
    if (typeof target === 'number') window.scrollTo(0, target);
    return;
  }
  lenis.scrollTo(target, { duration: reducedMotion ? 0 : 0.9, easing: (t) => 1 - Math.pow(1 - t, 3) });
}

let pageCleanup: (() => void) | null = null;
let leaveScrollY = 0;
let mountToken = 0;

function mountPage(container: HTMLElement, opts: { fromNav?: boolean; startInWorks?: boolean } = {}): void {
  pageCleanup?.();
  const token = ++mountToken;
  const cleanups: Array<() => void> = [];
  const ns = resolveNamespace(location.pathname, container.dataset.barbaNamespace || 'home');

  if (ns === 'home') {
    const startInWorks =
      opts.startInWorks ??
      (location.hash === '#works' || (opts.fromNav === true && getLastHomeWasWorks()));
    cleanups.push(initHomeDeal(container, { lenis, startInWorks }));
  } else {
    document.documentElement.classList.remove('home-locked');
    lenis.start();
  }

  cleanups.push(initHero(container));
  cleanups.push(initWorks(container));
  cleanups.push(initFooter(container));

  // Route-level code splitting: load About and Case Study modules only on matching routes
  if (ns === 'about') {
    import('./modules/about').then(({ initAbout }) => {
      if (token !== mountToken) return;
      cleanups.push(initAbout(container));
    }).catch(() => {});
  } else if (ns.startsWith('project')) {
    import('./modules/case-study').then(({ initCaseStudy }) => {
      if (token !== mountToken) return;
      cleanups.push(
        initCaseStudy(container, () => {
          resetHomeDealState(true);
          barba.go('/');
        }),
      );
    }).catch(() => {});
  }

  rememberPageSnapshot(ns, container);
  renderPageComments();
  pageCleanup = () => cleanups.forEach((fn) => fn());
}

function updateHeadFromContainer(container: HTMLElement): void {
  const seoTitle = container.dataset.seoTitle;
  if (seoTitle) document.title = seoTitle;
  const desc = container.dataset.description;
  if (desc) {
    let meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'description';
      document.head.appendChild(meta);
    }
    meta.content = desc;
  }
  const live = document.getElementById('live');
  if (live && container.dataset.title) {
    live.textContent = container.dataset.title;
  }
}

// Initialize persistent shell
initTheme();
initDock();
initComments((y) => scrollToTarget(y));

// Run first-visit Figma canvas loader (or reveal immediately) and mount initial page
const initialContainer = document.querySelector<HTMLElement>('[data-barba="container"]');
if (initialContainer) {
  const initNs = resolveNamespace(location.pathname, initialContainer.dataset.barbaNamespace || 'home');
  rememberPageSnapshot(initNs, initialContainer);
}

runBootCanvas().then(() => {
  document.documentElement.classList.remove('is-pending');
  if (initialContainer) {
    mountPage(initialContainer, {
      startInWorks: location.hash === '#works',
    });
  }
  prefetchCanvasSnapshots();
  showToast('<span>Press <kbd>C</kbd> to leave me a comment</span>', 4600);
});

// Wire Barba.js multi-page SPA transitions with full Figma CanvasStage
barba.init({
  preventRunning: true,
  prevent: ({ el }) =>
    el.hasAttribute('data-no-barba') || el.getAttribute('href')?.startsWith('#') === true,
  transitions: [
    {
      name: 'canvas-transition',
      leave() {
        abortChaos();
        setTool('pointer');
        leaveScrollY = scrollY;
        document.documentElement.classList.add('is-transitioning');
      },
      async enter(data) {
        const fromContainer = data.current.container as HTMLElement;
        const toContainer = data.next.container as HTMLElement;
        const fromPath = data.current.url.path ?? location.pathname;
        const toPath = data.next.url.path ?? location.pathname;
        const toNs = resolveNamespace(toPath, toContainer.dataset.barbaNamespace || 'home');
        const toWorksHash = data.next.url.hash === 'works';

        if (toNs === 'home') {
          if (toWorksHash) resetHomeDealState(true);
          else resetHomeDealState(false);
        }

        await runCanvasRouteTransition({
          fromContainer,
          toContainer,
          fromPath,
          toPath,
          fromScroll: leaveScrollY,
          toScroll: 0,
          onCleanupOld: () => {
            pageCleanup?.();
            pageCleanup = null;
            ScrollTrigger.getAll().forEach((st) => st.kill());
          },
          onNavSwitch: () => {
            updateHeadFromContainer(toContainer);
            syncDock(toPath, toNs, false);
          },
          onMountNew: () => {
            scrollToTarget(0, true);
            mountPage(toContainer, { fromNav: true, startInWorks: toWorksHash });
          },
        });
      },
      after(data) {
        document.documentElement.classList.remove('is-transitioning');
        const next = data.next.container as HTMLElement;
        const ns = resolveNamespace(data.next.url.path ?? location.pathname, next.dataset.barbaNamespace || 'home');
        lenis.resize();
        ScrollTrigger.refresh();
        notifyChaosAfterEnter(ns);
        prefetchCanvasSnapshots();
        trackEvent('page_transition', { to: data.next.url.path ?? '/' });
      },
    },
  ],
});
