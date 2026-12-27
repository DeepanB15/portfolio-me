import { gsap, EASE, DUR, POP_SCALE, createEl, prefersReduced } from './motion';
import { createBlobDataUri } from './blob';
import { createCrew } from './crew';
import { initBuildIt } from './build-it';

const NEXT_STEPS = [
  { who: 'Spider-Man 2099', box: [0.56, 0.16, 0.36, 0.42], kind: 'img', line: 'Exporting the cover…' },
  { who: 'Spider-Gwen', box: [0.56, 0.66, 0.24, 0.05], kind: 'line' },
  { who: 'Spider-Gwen', box: [0.56, 0.75, 0.15, 0.05], kind: 'line' },
  { who: 'Spider-Man 2099', box: [0.83, 0.66, 0.09, 0.14], kind: 'img', line: 'Canon event. Shipped.' },
] as const;

const NEXT_PCT = [0, 38, 61, 77, 89];

function initNextCase(container: HTMLElement): () => void {
  const card = container.querySelector<HTMLElement>('.case-next[aria-disabled]');
  if (!card) return () => {};
  const label = card.querySelector<HTMLElement>('.case-next__soon, .work__meta em');
  const media = card.querySelector<HTMLElement>('.case-next__media') || card;
  const blocks = NEXT_STEPS.map((step) => {
    const [x, y, w, h] = step.box;
    const el = createEl('i', {
      class: `next-block next-block--${step.kind}`,
      'aria-hidden': 'true',
      style: { left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%` },
    });
    media.append(el);
    return { ...step, el };
  });
  const setPct = (i: number) => {
    if (label) label.textContent = `Building · ${NEXT_PCT[i]}%`;
  };
  if (prefersReduced()) {
    blocks.slice(0, 2).forEach((b) => gsap.set(b.el, { autoAlpha: 1 }));
    setPct(2);
    return () => blocks.forEach((b) => b.el.remove());
  }
  gsap.set(blocks.map((b) => b.el), { autoAlpha: 0 });
  const crew = createCrew(media, ['Spider-Man 2099', 'Spider-Gwen']);
  let tl: gsap.core.Timeline | null = null;
  const play = () => {
    setPct(0);
    tl = gsap.timeline({ onComplete: play });
    let t = 0.2;
    const entered = new Set<string>();
    blocks.forEach((b, i) => {
      const pt = () => crew.at(b.el, 0.15, 0.4);
      if (entered.has(b.who)) tl!.add(() => { crew.move(b.who, pt(), 0.45); }, t);
      else {
        tl!.add(() => { crew.enter(b.who, pt(), 0.6); }, t);
        entered.add(b.who);
      }
      tl!
        .add(() => { crew.click(b.who); }, t + 0.62)
        .fromTo(
          b.el,
          { autoAlpha: 0, scale: POP_SCALE },
          { autoAlpha: 1, scale: 1, duration: DUR.base, ease: EASE.pop, transformOrigin: '15% 40%' },
          t + 0.64,
        )
        .call(() => setPct(i + 1), undefined, t + 0.7);
      if ('line' in b && b.line) {
        tl!.add(() => { crew.say(b.who, b.line, 1.2); }, t + 0.75);
      }
      t += 1.4;
    });
    tl.add(() => entered.forEach((who) => { crew.leave(who); }), t + 0.6)
      .to(blocks.map((b) => b.el), { autoAlpha: 0, duration: 0.4, stagger: 0.05 }, t + 1.6)
      .to({}, { duration: 0.8 });
  };

  const io = new IntersectionObserver(
    ([entry]) => {
      if (entry.isIntersecting) {
        if (tl) tl.resume();
        else play();
      } else {
        tl?.pause();
      }
    },
    { threshold: 0.2 },
  );
  io.observe(card);
  return () => {
    io.disconnect();
    tl?.kill();
    crew.destroy();
    blocks.forEach((b) => b.el.remove());
  };
}

export function initCaseStudy(container: HTMLElement, onGoHome: () => void): () => void {
  const caseEl = container.querySelector<HTMLElement>('.case');
  if (!caseEl) return () => {};

  const cleanups: Array<() => void> = [];
  const reduced = prefersReduced();

  // Exact deterministic OKLCH blobatars for team avatars
  caseEl.querySelectorAll<HTMLImageElement>('img[data-blob]').forEach((img) => {
    const seed = img.dataset.blob ?? 'member';
    img.src = createBlobDataUri(seed);
  });

  // Gentle entrance for case hero
  if (!reduced) {
    const heroEls = caseEl.querySelectorAll<HTMLElement>(
      '.case-hero__head, .case-hero__lede, .case-facts, .case-cover',
    );
    gsap.fromTo(
      heroEls,
      { opacity: 0, y: 14 },
      { opacity: 1, y: 0, duration: 0.55, stagger: 0.06, ease: 'power3.out', clearProps: 'transform' },
    );
  }

  // Case study film autoplay + pause/play toggle
  const isPhone = matchMedia('(max-width: 760px)').matches;
  caseEl.querySelectorAll<HTMLVideoElement>('video[data-autoplay]').forEach((video) => {
    if (isPhone && video.dataset.posterPhone) {
      video.poster = video.dataset.posterPhone;
    }
    const wrapper = video.closest('figure');
    const toggle = wrapper?.querySelector<HTMLButtonElement>('[data-film-toggle]');
    let userPaused = false;

    const syncToggle = () => {
      if (!toggle) return;
      toggle.hidden = false;
      const paused = video.paused;
      toggle.setAttribute('aria-label', paused ? 'Play the film' : 'Pause the film');
      toggle.classList.toggle('is-paused', paused);
    };

    if (toggle) {
      const onToggle = () => {
        if (video.paused) {
          userPaused = false;
          video.play().then(syncToggle).catch(() => {});
        } else {
          userPaused = true;
          video.pause();
          syncToggle();
        }
      };
      toggle.addEventListener('click', onToggle);
      cleanups.push(() => toggle.removeEventListener('click', onToggle));
    }

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && !userPaused && !reduced) {
            video.play().then(syncToggle).catch(() => {});
          } else if (!entry.isIntersecting && !video.paused) {
            video.pause();
            syncToggle();
          }
        });
      },
      { threshold: 0.25 },
    );
    io.observe(video);
    syncToggle();
    cleanups.push(() => io.disconnect());
  });

  // Case study interactive view switch with smooth GSAP crossfade
  caseEl.querySelectorAll<HTMLElement>('.case-switch').forEach((sw) => {
    const toggle = sw.querySelector<HTMLButtonElement>('.case-switch__toggle');
    const viewA = sw.querySelector<HTMLElement>('[data-view="a"]');
    const viewB = sw.querySelector<HTMLElement>('[data-view="b"]');
    if (!toggle || !viewA || !viewB) return;

    const onClick = () => {
      const nextB = toggle.getAttribute('aria-checked') !== 'true';
      toggle.setAttribute('aria-checked', String(nextB));
      const hide = nextB ? viewA : viewB;
      const show = nextB ? viewB : viewA;
      hide.hidden = true;
      show.hidden = false;
      if (!reduced) {
        gsap.fromTo(show, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: DUR.base, ease: EASE.out, clearProps: 'transform' });
      }
    };
    toggle.addEventListener('click', onClick);
    cleanups.push(() => toggle.removeEventListener('click', onClick));
  });

  // Floating chapter TOC rail (.case-toc)
  const chapters = [...caseEl.querySelectorAll<HTMLElement>('.case-body .case-chapter')].map((el, i) => {
    el.id ||= `chapter-${i + 1}`;
    const label = el.querySelector('.case-chapter__eyebrow')?.textContent?.trim() || `Chapter ${i + 1}`;
    return { el, label };
  });
  if (chapters.length >= 2) {
    const toc = createEl('ol', { class: 'case-toc', 'aria-label': 'Chapters' });
    toc.innerHTML = chapters.map((c) => `<li><a href="#${c.el.id}">${c.label}</a></li>`).join('');
    caseEl.prepend(toc);
    const links = [...toc.querySelectorAll<HTMLAnchorElement>('a')];
    links.forEach((a, i) => {
      a.addEventListener('click', (ev) => {
        ev.preventDefault();
        gsap.to(window, { scrollTo: { y: chapters[i].el, offsetY: innerHeight * 0.25 }, duration: 0.9, ease: EASE.out });
      });
    });
    let raf = 0;
    const syncToc = () => {
      raf = 0;
      const mark = innerHeight * 0.4;
      let active = -1;
      chapters.forEach((c, i) => {
        if (c.el.getBoundingClientRect().top < mark) active = i;
      });
      links.forEach((a, i) => a.setAttribute('aria-current', String(i === active)));
      const last = chapters[chapters.length - 1].el.getBoundingClientRect();
      toc.classList.toggle('is-on', chapters[0].el.getBoundingClientRect().top < innerHeight * 0.8 && last.bottom > innerHeight * 0.2);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(syncToc);
    };
    addEventListener('scroll', onScroll, { passive: true });
    syncToc();
    cleanups.push(() => {
      removeEventListener('scroll', onScroll);
      if (raf) cancelAnimationFrame(raf);
      toc.remove();
    });
  }

  // Interactive Design -> Code build-it blocks
  cleanups.push(initBuildIt(caseEl));

  // Crew builder on coming-soon next case cards
  cleanups.push(initNextCase(caseEl));

  // Escape key returns home when not editing or commenting
  const onKey = (ev: KeyboardEvent) => {
    if (ev.key !== 'Escape') return;
    if (document.documentElement.classList.contains('is-commenting')) return;
    if (document.querySelector('.cm-composer')) return;
    const dockMenu = document.getElementById('dock-cases');
    if (dockMenu && !dockMenu.hidden) return;
    onGoHome();
  };
  document.addEventListener('keydown', onKey);
  cleanups.push(() => document.removeEventListener('keydown', onKey));

  return () => cleanups.forEach((fn) => fn());
}
