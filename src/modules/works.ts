import { gsap, prefersReduced } from './motion';

export function initWorks(container: HTMLElement): () => void {
  const section = container.querySelector<HTMLElement>('.works');
  if (!section) return () => {};

  const cards = [...section.querySelectorAll<HTMLElement>('.work')];
  const reduced = prefersReduced();
  const cleanups: Array<() => void> = [];

  if (!reduced && cards.length) {
    // Keep cards visible at rest (opacity: 1) so full-page captures and hash jumps never show blank gaps
    const tween = gsap.from(cards, {
      y: 22,
      duration: 0.55,
      stagger: 0.06,
      ease: 'power3.out',
      clearProps: 'transform',
      scrollTrigger: {
        trigger: section,
        start: 'top 90%',
        once: true,
      },
    });
    cleanups.push(() => {
      tween.scrollTrigger?.kill();
      tween.kill();
    });
  }

  const canHoverFilm = () =>
    matchMedia('(hover: hover) and (pointer: fine) and (min-width: 1025px)').matches &&
    !prefersReduced() &&
    !(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;

  for (const card of cards) {
    const filmUrl = card.dataset.film;
    if (!filmUrl) continue;
    const media = card.querySelector<HTMLElement>('.work__media');
    if (!media) continue;

    let video: HTMLVideoElement | null = null;
    let stopTimer: number | null = null;
    const once = card.hasAttribute('data-film-once');

    const ensureVideo = (preload: 'auto' | 'none' = 'none'): HTMLVideoElement => {
      if (video) return video;
      video = document.createElement('video');
      video.className = 'work__film';
      video.src = filmUrl;
      video.muted = true;
      video.playsInline = true;
      video.loop = !once;
      video.preload = preload;
      video.disablePictureInPicture = true;
      video.setAttribute('aria-hidden', 'true');
      if (once) {
        video.addEventListener('ended', () => card.classList.remove('is-film'));
      }
      media.appendChild(video);
      return video;
    };

    // Preload video smoothly when nearing viewport on desktop fine pointers
    if (canHoverFilm()) {
      const io = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            io.disconnect();
            ensureVideo('auto');
          }
        },
        { rootMargin: '200px' },
      );
      io.observe(card);
      cleanups.push(() => io.disconnect());
    }

    const start = () => {
      if (!canHoverFilm()) return;
      if (stopTimer) {
        clearTimeout(stopTimer);
        stopTimer = null;
      }
      const v = ensureVideo('auto');
      const p = v.play();
      if (p && typeof p.then === 'function') {
        p.then(() => card.classList.add('is-film')).catch(() => {});
      } else {
        card.classList.add('is-film');
      }
    };

    const stop = () => {
      card.classList.remove('is-film');
      if (stopTimer) clearTimeout(stopTimer);
      stopTimer = window.setTimeout(() => {
        if (video) {
          video.pause();
          video.currentTime = 0;
        }
      }, 320);
    };

    card.addEventListener('pointerenter', start);
    card.addEventListener('pointerleave', stop);
    card.addEventListener('focus', start);
    card.addEventListener('blur', stop);

    cleanups.push(() => {
      if (stopTimer) clearTimeout(stopTimer);
      card.removeEventListener('pointerenter', start);
      card.removeEventListener('pointerleave', stop);
      card.removeEventListener('focus', start);
      card.removeEventListener('blur', stop);
    });
  }

  return () => cleanups.forEach((fn) => fn());
}
