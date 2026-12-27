import { gsap, ScrollTrigger, EASE, DUR, POP_SCALE, createEl, prefersReduced, docBox } from './motion';
import { agentLook, applyGait, createBlobEl } from './blob';
import { attachGaze, type GazeHandle } from './gaze';
import { cursorArrowSvg, initPointerTracker } from './crew';
import { registerThemeHandoff } from './theme';
import { createAboutJobs, type AboutJobsController, type JobCursor } from './about-jobs';

const WEATHER_URL =
  'https://api.open-meteo.com/v1/forecast?latitude=13.0827&longitude=80.2707&timezone=Asia%2FKolkata&current=temperature_2m,weather_code,is_day';

const WEATHER_TABLE: Array<[number[], string, string, string]> = [
  [[0], 'Clear', '☀️', '🌙'],
  [[1, 2], 'Partly cloudy', '🌤️', '☁️'],
  [[3], 'Cloudy', '☁️', '☁️'],
  [[45, 48], 'Foggy', '🌫️', '🌫️'],
  [[51, 53, 55, 56, 57], 'Drizzle', '🌦️', '🌧️'],
  [[61, 63, 65, 66, 67, 80, 81, 82], 'Rain', '🌧️', '🌧️'],
  [[71, 73, 75, 77, 85, 86], 'Snow', '🌨️', '🌨️'],
  [[95, 96, 99], 'Thunderstorm', '⛈️', '⛈️'],
];

function weatherLabel(code: number, isDay: boolean): { icon: string; label: string } {
  const row = WEATHER_TABLE.find(([codes]) => codes.includes(code)) ?? [[], 'Weather', '🌡️', '🌡️'];
  return { label: row[1], icon: isDay ? row[2] : row[3] };
}

function formatChennaiTime(): string {
  try {
    const t = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date());
    return `${t} IST`;
  } catch {
    return '--:-- IST';
  }
}

const WAVE_HAND_SVG = `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12.3357 2.86348C13.6362 3.39459 13.1573 4.92236 12.9602 5.9978C12.835 6.68073 12.676 7.38542 12.5227 8.06258C12.9521 7.55376 13.429 7.18069 14.142 7.3066C14.8501 7.43158 15.1464 8.02037 14.9608 8.68765C14.7853 9.36605 14.2745 9.98742 14.0354 10.6328C13.5435 11.9585 13.3738 13.6154 12.0099 14.4186C12.2509 14.8594 12.3493 15.3714 12.0918 15.8606C11.1921 17.5715 4.23561 17.3444 6.00582 14.4953C5.79521 14.2751 5.58188 14.062 5.39853 13.8184C4.52219 12.5642 4.66999 11.3201 4.51622 9.88348C4.39033 8.70757 2.86988 6.09023 4.07055 5.23857C4.26916 5.09952 4.51447 5.04409 4.75355 5.0842C5.18688 5.15938 5.43965 5.48468 5.67554 5.81309C5.49063 5.20035 5.30786 3.99329 5.63842 3.44153C6.45709 2.07506 7.55641 2.98259 7.90914 4.05605C7.95871 3.25221 8.0604 1.7394 9.18536 1.73205C9.48995 1.72705 9.78315 1.84765 9.99609 2.06554C10.6397 2.71361 10.568 3.82969 10.5621 4.67529C10.8869 3.81544 11.1788 2.71494 12.3357 2.86348Z" fill="var(--c)"/><path d="M12.3357 2.86348C13.6362 3.39459 13.1573 4.92236 12.9602 5.9978C12.835 6.68073 12.676 7.38542 12.5227 8.06258C12.9521 7.55376 13.429 7.18069 14.142 7.3066C14.8501 7.43158 15.1464 8.02037 14.9608 8.68765C14.7853 9.36605 14.2745 9.98742 14.0354 10.6328C13.5435 11.9585 13.3738 13.6154 12.0099 14.4186C12.2509 14.8594 12.3493 15.3714 12.0918 15.8606C11.1921 17.5715 4.23561 17.3444 6.00582 14.4953C5.79521 14.2751 5.58188 14.062 5.39853 13.8184C4.52219 12.5642 4.66999 11.3201 4.51622 9.88348C4.39033 8.70757 2.86988 6.09023 4.07055 5.23857C4.26916 5.09952 4.51447 5.04409 4.75355 5.0842C5.18688 5.15938 5.43965 5.48468 5.67554 5.81309C5.49063 5.20035 5.30786 3.99329 5.63842 3.44153C6.45709 2.07506 7.55641 2.98259 7.90914 4.05605C7.95871 3.25221 8.0604 1.7394 9.18536 1.73205C9.48995 1.72705 9.78315 1.84765 9.99609 2.06554C10.6397 2.71361 10.568 3.82969 10.5621 4.67529C10.8869 3.81544 11.1788 2.71494 12.3357 2.86348ZM6.38915 15.3849C6.4526 15.5541 6.4758 15.5921 6.57568 15.7439C7.23792 16.1058 7.92934 16.2899 8.69119 16.2861C9.46361 16.2772 10.8904 16.1963 11.4622 15.6094C11.4901 15.5808 11.5175 15.5518 11.5446 15.5225C11.6035 15.1762 11.5927 15.105 11.4807 14.7702C11.2172 14.9065 10.7016 15.1408 10.4105 15.0625C10.3305 15.0416 10.2614 14.9913 10.2169 14.9217C10.1637 14.8389 10.171 14.7872 10.1893 14.6997C10.3445 14.4485 10.942 14.3088 11.2395 14.16C11.463 14.046 11.6718 13.9051 11.8609 13.7404C12.1789 13.4674 12.4406 13.1349 12.6309 12.7615C13.1625 11.7268 13.2725 10.3705 13.9698 9.34865C14.3234 8.82998 14.7624 7.76406 13.6461 7.97722C13.1397 8.12219 12.6763 8.95318 12.4827 9.36945C12.099 10.1944 12.1672 10.2467 11.2928 10.3591C10.4097 10.4726 9.76695 11.1032 9.42177 11.885C9.31608 12.1243 9.14138 12.4717 8.82706 12.3157C8.75433 12.2277 8.68109 12.1081 8.71813 11.9884C9.15086 10.5897 10.2001 9.81991 11.6003 9.66869L11.6048 9.62601C11.7282 8.55008 12.0284 7.4344 12.211 6.36513C12.3336 5.64723 12.8722 4.04188 12.2435 3.49489C11.6888 3.49689 11.4485 4.07013 11.3096 4.54619C11.0194 5.54075 10.7423 6.61295 10.6265 7.64108C10.6275 7.65233 10.6284 7.66359 10.6294 7.67488C10.7871 7.72288 10.9475 7.74982 11.0393 7.88984C11.1302 8.02838 10.9852 8.27783 10.8609 8.27086C10.3427 8.24182 9.79194 8.12626 9.25973 8.15327C8.72477 8.18043 8.32628 8.23477 7.82655 8.36628C7.46592 8.4584 7.11507 8.58525 6.77892 8.74501C6.5626 8.84836 6.08605 9.12818 5.86334 9.09655C5.59998 8.88831 6.02449 8.51461 6.19297 8.39383C5.78317 7.62735 5.50858 6.78098 5.04942 6.04372C4.92528 5.8444 4.68755 5.69673 4.44639 5.77126C3.83878 6.26454 5.13991 9.08169 5.1889 9.80646C5.31516 11.675 5.18837 13.7286 7.32645 14.4807C7.47281 14.5333 8.36589 14.7406 7.89771 15.1584C7.66074 15.3699 6.78741 14.9848 6.52135 14.7974L6.38915 15.3849ZM6.68924 3.40753C6.51468 3.43528 6.38357 3.45875 6.27646 3.61312C5.75963 4.35819 6.66601 7.16862 6.77371 8.14651C6.91213 8.0848 7.06635 8.01154 7.20718 7.96023C7.46792 7.87798 7.77623 7.78927 8.02978 7.69703C7.78494 6.71926 7.64444 5.72105 7.41236 4.7431C7.29797 4.26121 7.14812 3.66448 6.68924 3.40753ZM9.93375 7.58491C9.87318 6.15094 10.0181 4.61409 9.83546 3.18111C9.78487 2.7843 9.64319 2.52497 9.27593 2.35778C9.08926 2.39248 8.97001 2.48051 8.86403 2.63915C8.28779 3.50151 8.68203 6.50262 8.63784 7.64101C8.87443 7.60022 8.99711 7.58241 9.23682 7.57129C9.45768 7.57193 9.71804 7.56632 9.93375 7.58491Z" fill="var(--on-dark)"/></svg>`;

const GREETINGS: Record<string, string[]> = {
  'Peter Parker': ['Hey! Friendly neighborhood check-in.', 'Great power, smooth easing.', 'Hold on, tuning this curve.'],
  'Spider-Man India': ['So easy! Just fixed that state.', 'Namaste! Checking the data.', 'Chai break? After this sync.'],
  'Miles Morales': ['Yo! What’s up danger?', 'Drafting fresh copy right now.', 'Gotta keep the voice real.'],
  'Spider-Man 2099': ['It’s a canon event. Compress it.', 'Optimizing for the year 2099.', 'Zero wasted bytes.'],
  'Spider-Man Noir': ['This grid is darker than my coffee.', 'Stay on the tokens, kid.', 'Case notes checked.'],
  'Spider-Punk': ['Contrast looks sharp. Hate to admit it.', 'Checking tabs, fighting bad UX.', 'Accessible or nothing.'],
  'Spider-Gwen': ['Hey! Ready to ship?', 'Nice hover beat.', 'One more UI tweak.'],
};

interface TeamMember {
  name: string;
  color: string;
  human: boolean;
  row: HTMLElement;
  role: string;
}

interface RoamingAgent {
  m: TeamMember;
  el: HTMLDivElement;
  p: { x: number; y: number };
  press: number;
  alpha: number;
  sel: HTMLDivElement | null;
  selTarget: HTMLElement | null;
  chat: HTMLDivElement | null;
  chatTl: gsap.core.Timeline | null;
  job: gsap.core.Timeline | gsap.core.Tween | null;
  waving: boolean;
  working: boolean;
  borrowed: boolean;
}

function burstSparks(container: HTMLElement | null, color: string): void {
  if (!container || prefersReduced()) return;
  container.replaceChildren();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + gsap.utils.random(-0.3, 0.3);
    const dist = gsap.utils.random(24, 42);
    const dot = createEl('i', { class: 'team__spark', style: { '--c': color } });
    container.append(dot);
    gsap.fromTo(
      dot,
      { x: 0, y: 0, scale: 0, opacity: 1 },
      {
        x: Math.cos(a) * dist,
        y: Math.sin(a) * dist,
        scale: gsap.utils.random(0.7, 1.2),
        opacity: 0,
        duration: gsap.utils.random(0.45, 0.65),
        ease: 'power2.out',
        onComplete: () => dot.remove(),
      },
    );
  }
}

export function initAbout(container: HTMLElement): () => void {
  const about = container.querySelector<HTMLElement>('.about');
  if (!about) return () => {};
  initPointerTracker();

  const cleanups: Array<() => void> = [];
  const gazeHandles: GazeHandle[] = [];
  const reduced = prefersReduced();

  // Team members from DOM rows
  const members: TeamMember[] = [...about.querySelectorAll<HTMLElement>('.team__row')].map((row) => ({
    name: row.dataset.agent || 'Agent',
    color: row.style.getPropertyValue('--c').trim() || 'var(--agent-slate)',
    human: row.hasAttribute('data-human'),
    row,
    role: row.querySelector('.team__spec')?.textContent?.trim() || '',
  }));

  // Render exact OKLCH animated blobatars + spherical gaze + hover sparks
  members.forEach((m) => {
    const faceSlot = m.row.querySelector<HTMLElement>('.team__face');
    if (!m.human && faceSlot) {
      const svg = createBlobEl(m.name, { animate: true, look: agentLook(m.name) });
      faceSlot.replaceChildren(svg);
      if (!reduced) {
        gazeHandles.push(attachGaze(svg, { settle: 110 }));
      }
    }
    const sparks = m.row.querySelector<HTMLElement>('.team__sparks');
    const avatar = m.row.querySelector<HTMLElement>('.team__avatar');
    const onEnter = () => {
      const root = m.row.querySelector('.mo-root');
      root?.classList.add('mo-always');
      burstSparks(sparks, m.color);
      if (!reduced && avatar) {
        gsap.fromTo(avatar, { scale: 0.9 }, { scale: 1.08, duration: 0.32, ease: 'back.out(2.4)', yoyo: true, repeat: 1 });
      }
    };
    const onLeave = () => {
      m.row.querySelector('.mo-root')?.classList.remove('mo-always');
    };
    m.row.addEventListener('pointerenter', onEnter);
    m.row.addEventListener('pointerleave', onLeave);
    cleanups.push(() => {
      m.row.removeEventListener('pointerenter', onEnter);
      m.row.removeEventListener('pointerleave', onLeave);
    });
  });

  // Live Chennai (IST) clock
  const clockEl = about.querySelector<HTMLElement>('[data-now-clock]');
  if (clockEl) {
    const updateClock = () => {
      clockEl.textContent = formatChennaiTime();
    };
    updateClock();
    const timer = window.setInterval(updateClock, 15000);
    cleanups.push(() => clearInterval(timer));
  }

  // Live Chennai weather with accurate is_day sun/moon icon (falls back to 29°C · Partly sunny)
  const paris = about.querySelector<HTMLElement>('[data-paris]');
  if (paris) {
    const weatherEl = paris.querySelector<HTMLElement>('[data-weather]');
    const controller = new AbortController();
    const fetchWeather = () => {
      fetch(WEATHER_URL, { signal: controller.signal })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          const cur = data?.current;
          if (!cur || typeof cur.temperature_2m !== 'number' || typeof cur.weather_code !== 'number') return;
          const w = weatherLabel(cur.weather_code, Boolean(cur.is_day));
          const icon = weatherEl?.querySelector<HTMLElement>('[data-icon]');
          const now = weatherEl?.querySelector<HTMLElement>('[data-now]');
          if (icon) icon.textContent = w.icon;
          if (now) now.textContent = `${Math.round(cur.temperature_2m)}°C · ${w.label}`;
          if (weatherEl) weatherEl.hidden = false;
        })
        .catch(() => {});
    };
    fetchWeather();
    const weatherInt = window.setInterval(fetchWeather, 9e5);
    const onParisTap = (ev: PointerEvent) => {
      if (ev.pointerType !== 'mouse') paris.classList.toggle('is-open');
    };
    const onParisOut = (ev: PointerEvent) => {
      if (!paris.contains(ev.target as Node)) paris.classList.remove('is-open');
    };
    paris.addEventListener('pointerdown', onParisTap);
    document.addEventListener('pointerdown', onParisOut);
    cleanups.push(() => {
      controller.abort();
      clearInterval(weatherInt);
      paris.removeEventListener('pointerdown', onParisTap);
      document.removeEventListener('pointerdown', onParisOut);
    });
  }

  // Folder click/tap toggle
  const folder = about.querySelector<HTMLElement>('.folder');
  if (folder) {
    const onToggle = () => folder.classList.toggle('is-open');
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        folder.classList.toggle('is-open');
      }
    };
    folder.addEventListener('click', onToggle);
    folder.addEventListener('keydown', onKey);
    cleanups.push(() => {
      folder.removeEventListener('click', onToggle);
      folder.removeEventListener('keydown', onKey);
    });
  }

  // Entrance & scroll lifts (kept visible at opacity: 1)
  if (!reduced) {
    const intro = about.querySelectorAll<HTMLElement>('.about__intro > div:last-child > *');
    if (intro.length) {
      gsap.fromTo(
        intro,
        { opacity: 0, y: 14 },
        { opacity: 1, y: 0, duration: 0.5, stagger: 0.05, ease: 'power3.out', clearProps: 'transform' },
      );
    }
    about.querySelectorAll<HTMLElement>('.about__row').forEach((row) => {
      const tween = gsap.from(row, {
        y: 18,
        duration: 0.5,
        ease: 'power3.out',
        clearProps: 'transform',
        scrollTrigger: { trigger: row, start: 'top 90%', once: true },
      });
      cleanups.push(() => {
        tween.scrollTrigger?.kill();
        tween.kill();
      });
    });
    ScrollTrigger.refresh();
  }

  // Multiplayer layer: presence stack, follow banner, wandering agent cursors + theme handoff
  const human = members.find((m) => m.human) || null;
  const agents = members.filter((m) => !m.human);

  if (agents.length && !reduced) {
    const layer = createEl('div', { class: 'ab-layer ab-cursors', 'aria-hidden': 'true' });
    document.body.append(layer);
    const syncLayerH = () => {
      layer.style.height = `${docBox(container).bottom}px`;
    };
    syncLayerH();
    const layerRo = new ResizeObserver(syncLayerH);
    layerRo.observe(container);

    const roamers: RoamingAgent[] = agents.map((m, idx) => {
      const el = createEl('div', { class: 'cv-cursor ab-cursor', style: { '--c': m.color } });
      el.innerHTML = cursorArrowSvg(m.color);
      const badge = createEl(
        'span',
        {},
        createBlobEl(m.name, { look: agentLook(m.name) }),
        createEl('em', { class: 'ab-cursor__name' }, m.name),
      );
      el.append(badge);
      layer.append(el);
      const startPt = {
        x: innerWidth * (0.15 + ((idx * 0.23) % 0.7)),
        y: 260 + idx * 180,
      };
      const r: RoamingAgent = {
        m,
        el,
        p: startPt,
        press: 1,
        alpha: 1,
        sel: null,
        selTarget: null,
        chat: null,
        chatTl: null,
        job: null,
        waving: false,
        working: false,
        borrowed: false,
      };

      const onHover = () => {
        if (r.waving || r.borrowed || r.working) return;
        r.waving = true;
        r.el.classList.add('is-waving');
        const oldSvg = r.el.querySelector(':scope > svg');
        const wrap = createEl('span');
        wrap.innerHTML = WAVE_HAND_SVG;
        const hand = wrap.firstElementChild;
        if (oldSvg && hand) oldSvg.replaceWith(hand);
        const line = gsap.utils.random(GREETINGS[m.name] || ['Hey!']);
        say(r, line, 1.5);
        gsap.delayedCall(2.1, () => {
          r.el.classList.remove('is-waving');
          const curSvg = r.el.querySelector(':scope > svg');
          const arrowWrap = createEl('span');
          arrowWrap.innerHTML = cursorArrowSvg(m.color);
          if (curSvg && arrowWrap.firstElementChild) curSvg.replaceWith(arrowWrap.firstElementChild);
          r.waving = false;
        });
      };
      el.addEventListener('pointerenter', onHover);
      cleanups.push(() => el.removeEventListener('pointerenter', onHover));
      return r;
    });

    const render = () => {
      roamers.forEach((r) => {
        const op = r.borrowed ? 0 : r.alpha;
        r.el.style.transform = `translate3d(${r.p.x}px, ${r.p.y}px, 0) scale(${r.press})`;
        r.el.style.opacity = String(op);
        r.el.style.visibility = op > 0.01 ? 'visible' : 'hidden';
        if (r.sel && r.selTarget?.isConnected) {
          const b = docBox(r.selTarget);
          r.sel.style.translate = `${Math.round(b.left - 4)}px ${Math.round(b.top - 4)}px`;
          r.sel.style.width = `${Math.round(b.width + 8)}px`;
          r.sel.style.height = `${Math.round(b.height + 8)}px`;
        }
      });
    };
    gsap.ticker.add(render);

    const deselectAgent = (r: RoamingAgent) => {
      r.sel?.remove();
      r.sel = null;
      r.selTarget = null;
    };

    const selectAgent = (r: RoamingAgent, target: HTMLElement, label?: string) => {
      deselectAgent(r);
      const sel = createEl(
        'div',
        { class: 'chaos-sel', style: { '--c': r.m.color } },
        createEl('span', {}, label || r.m.name),
        ...(['tl', 'tr', 'bl', 'br'] as const).map((pos) => createEl('i', { class: `chaos-sel__h chaos-sel__h--${pos}` })),
      );
      sel.style.left = '0';
      sel.style.top = '0';
      r.sel = sel;
      r.selTarget = target;
      const b = docBox(target);
      sel.style.translate = `${Math.round(b.left - 4)}px ${Math.round(b.top - 4)}px`;
      sel.style.width = `${Math.round(b.width + 8)}px`;
      sel.style.height = `${Math.round(b.height + 8)}px`;
      layer.append(sel);
      gsap.fromTo(sel, { opacity: 0 }, { opacity: 1, duration: 0.14 });
    };

    const say = (r: RoamingAgent, text: string, hold = 1.6) => {
      r.chatTl?.kill();
      r.chat?.remove();
      const flipLeft = r.p.x + 220 > innerWidth;
      const shown = createEl('span');
      const rest = createEl('span', { style: { visibility: 'hidden' } }, text);
      const chat = createEl('div', { class: `ab-chat${flipLeft ? ' is-left' : ''}` }, shown, rest);
      r.chat = chat;
      r.el.append(chat);
      const v = { n: 0 };
      r.chatTl = gsap
        .timeline()
        .fromTo(chat, { opacity: 0, scale: 0.8, y: -4 }, { opacity: 1, scale: 1, y: 0, duration: DUR.base, ease: EASE.pop })
        .to(v, {
          n: text.length,
          duration: text.length * 0.025,
          ease: 'none',
          onUpdate: () => {
            const idx = Math.round(v.n);
            shown.textContent = text.slice(0, idx);
            rest.textContent = text.slice(idx);
          },
        }, 0.08)
        .to(chat, { opacity: 0, duration: 0.25 }, `+=${hold}`)
        .call(() => {
          chat.remove();
          r.chat = null;
        });
    };

    const stopFollowBtn = () => {
      followTarget = null;
      followBanner?.remove();
      followBanner = null;
      document.documentElement.classList.remove('is-following');
      syncPresencePressed();
    };

    let followTarget: RoamingAgent | null = null;
    let followBanner: HTMLElement | null = null;
    let followTick: (() => void) | null = null;

    const startFollow = (m: TeamMember) => {
      const target = roamers.find((r) => r.m.name === m.name);
      if (!target) return;
      if (followTarget === target) {
        stopFollowBtn();
        return;
      }
      followTarget = target;
      followBanner?.remove();
      followBanner = createEl(
        'div',
        { class: 'ab-follow', style: { '--c': m.color } },
        createEl(
          'button',
          { type: 'button', class: 'ab-follow__tag', onClick: stopFollowBtn },
          createBlobEl(m.name, { cls: 'ab-follow__face', look: agentLook(m.name) }),
          `Following ${m.name} · Stop`,
        ),
      );
      document.body.append(followBanner);
      document.documentElement.classList.add('is-following');
      syncPresencePressed();
    };

    followTick = () => {
      if (!followTarget) return;
      const desired = Math.max(0, followTarget.p.y - innerHeight * 0.45);
      if (Math.abs(scrollY - desired) > 4) {
        scrollTo({ top: desired, behavior: 'auto' });
      }
    };
    gsap.ticker.add(followTick);
    const onUserScroll = () => {
      if (followTarget) stopFollowBtn();
    };
    addEventListener('wheel', onUserScroll, { passive: true });
    addEventListener('touchmove', onUserScroll, { passive: true });

    // Top-right presence avatar stack (+N menu)
    const tip = createEl('div', { class: 'ab-presence-tip ui-panel', id: 'ab-presence-tip', role: 'tooltip' });
    tip.hidden = true;
    const showTip = (el: HTMLElement, m: TeamMember) => {
      tip.textContent = m.human ? `${m.name} · You` : `${m.name} · ${m.role}`;
      tip.hidden = false;
      const r = el.getBoundingClientRect();
      tip.style.left = `${Math.min(innerWidth - tip.offsetWidth - 12, Math.max(12, r.left + r.width / 2 - tip.offsetWidth / 2))}px`;
      tip.style.top = `${r.bottom + 8}px`;
    };
    const hideTip = () => {
      tip.hidden = true;
    };

    const maxVisible = innerWidth < 600 ? 3 : 4;
    const extra = agents.slice(maxVisible);
    const menu = createEl(
      'ul',
      { class: 'ab-presence-menu ui-panel', id: 'ab-presence-menu', 'aria-label': 'More people in this file' },
      ...extra.map((m) =>
        createEl(
          'li',
          {},
          createEl(
            'button',
            {
              type: 'button',
              'data-agent': m.name,
              'aria-pressed': 'false',
              style: { '--c': m.color },
              onClick: () => {
                setMenuOpen(false);
                startFollow(m);
              },
            },
            createBlobEl(m.name, { look: agentLook(m.name) }),
            m.name,
            createEl('small', {}, 'Start following'),
          ),
        ),
      ),
    );
    menu.hidden = true;

    const moreBtn = extra.length
      ? createEl(
          'button',
          {
            class: 'ab-av ab-av--more',
            type: 'button',
            'aria-expanded': 'false',
            'aria-controls': 'ab-presence-menu',
            'aria-label': `${extra.length} more`,
            onClick: () => setMenuOpen(moreBtn?.getAttribute('aria-expanded') !== 'true'),
          },
          `+${extra.length}`,
        )
      : null;

    const setMenuOpen = (open: boolean) => {
      if (!moreBtn) return;
      moreBtn.setAttribute('aria-expanded', String(open));
      hideTip();
      if (open) {
        menu.hidden = false;
        gsap.fromTo(menu, { opacity: 0, scale: POP_SCALE, y: -4 }, { opacity: 1, scale: 1, y: 0, duration: DUR.base, ease: EASE.pop });
      } else {
        menu.hidden = true;
      }
    };

    const humanEl = human
      ? createEl(
          'span',
          { class: 'ab-av ab-av--me', style: { '--c': human.color }, role: 'img', 'aria-label': human.name },
          createEl('img', { src: '/me/quentin.webp', alt: '', width: 26, height: 26, decoding: 'async' }),
        )
      : null;
    if (human && humanEl) {
      humanEl.addEventListener('pointerenter', () => showTip(humanEl, human));
      humanEl.addEventListener('pointerleave', hideTip);
    }

    const presence = createEl(
      'div',
      { class: 'ab-presence ui-panel', role: 'group', 'aria-label': 'People in this file' },
      humanEl,
      ...agents.slice(0, maxVisible).map((m) => {
        const b = createEl(
          'button',
          {
            class: 'ab-av',
            type: 'button',
            style: { '--c': m.color },
            'aria-pressed': 'false',
            'aria-label': `Follow ${m.name}`,
            'data-agent': m.name,
            onClick: () => startFollow(m),
          },
          createBlobEl(m.name, { look: agentLook(m.name) }),
        );
        b.addEventListener('pointerenter', () => showTip(b, m));
        b.addEventListener('pointerleave', hideTip);
        b.addEventListener('focus', () => b.matches(':focus-visible') && showTip(b, m));
        b.addEventListener('blur', hideTip);
        b.setAttribute('aria-describedby', 'ab-presence-tip');
        return b;
      }),
      moreBtn,
    );

    const syncPresencePressed = () => {
      document
        .querySelectorAll<HTMLElement>('.ab-presence [data-agent], .ab-presence-menu [data-agent]')
        .forEach((btn) => {
          btn.setAttribute('aria-pressed', String(followTarget?.m.name === btn.dataset.agent));
        });
    };

    document.body.append(presence, menu, tip);

    const closeOnOut = (ev: MouseEvent) => {
      if (!(ev.target as HTMLElement | null)?.closest('.ab-presence, .ab-presence-menu')) {
        setMenuOpen(false);
      }
    };
    const closeOnEsc = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setMenuOpen(false);
        stopFollowBtn();
      }
    };
    document.addEventListener('click', closeOnOut);
    document.addEventListener('keydown', closeOnEsc);

    // Autonomous roaming loop with personality gaits
    const targets = [...about.querySelectorAll<HTMLElement>('.about__intro p, .now__card, .folder, .xp__item, .team__card')];
    let alive = true;
    const roam = (r: RoamingAgent) => {
      if (!alive) return;
      if (r.borrowed || r.working || r.waving) {
        gsap.delayedCall(0.7, () => roam(r));
        return;
      }
      const target = targets.length ? gsap.utils.random(targets) : about;
      const box = docBox(target);
      const to = {
        x: gsap.utils.clamp(24, innerWidth - 110, box.left + gsap.utils.random(0.15, 0.85) * box.width),
        y: box.top + gsap.utils.random(0.15, 0.85) * box.height,
      };
      const dist = Math.hypot(to.x - r.p.x, to.y - r.p.y);
      const dur = gsap.utils.clamp(1.1, 2.8, dist / 280);
      r.job = gsap.to(
        r.p,
        applyGait(r.m.name, { x: to.x, y: to.y, duration: dur, ease: 'sine.inOut' }, { from: { ...r.p } }),
      );
      r.job.eventCallback('onComplete', () => {
        if (!alive) return;
        gsap.delayedCall(gsap.utils.random(0.8, 2.6), () => roam(r));
      });
    };
    roamers.forEach((r, idx) => gsap.delayedCall(0.35 * idx, () => roam(r)));

    // Live working-agent jobs (Figma panels, Auto Layout Flip, bezier editor, token swap, etc.)
    const jobCursorMap = new Map<JobCursor, RoamingAgent>();
    const toJobCursor = (r: RoamingAgent): JobCursor => {
      const proxy: JobCursor = {
        name: r.m.name,
        color: r.m.color,
        el: r.el,
        p: r.p,
        get press() { return r.press; },
        set press(v) { r.press = v; },
        get alpha() { return r.alpha; },
        set alpha(v) { r.alpha = v; },
        get sel() { return r.sel; },
      };
      jobCursorMap.set(proxy, r);
      return proxy;
    };

    const jobsCtrl: AboutJobsController = createAboutJobs(about, {
      layer,
      borrow(name) {
        const r = roamers.find((x) => x.m.name === name);
        if (!r || r.borrowed || r.working || r.waving) return null;
        r.job?.kill();
        r.job = null;
        r.working = true;
        r.alpha = 1;
        return toJobCursor(r);
      },
      release(jc) {
        const r = jobCursorMap.get(jc);
        if (!r) return;
        deselectAgent(r);
        r.press = 1;
        r.working = false;
        jobCursorMap.delete(jc);
        roam(r);
      },
      select(jc, target, label) {
        const r = jobCursorMap.get(jc);
        if (r) selectAgent(r, target, label);
      },
      deselect(jc) {
        const r = jobCursorMap.get(jc);
        if (r) deselectAgent(r);
      },
      glide(tl, jc, to, opts = {}) {
        const r = jobCursorMap.get(jc);
        if (!r) return;
        const from = opts.from ?? { x: r.p.x, y: r.p.y };
        const dist = Math.hypot(to.x - from.x, to.y - from.y);
        const dur = gsap.utils.clamp(0.35, 1.35, dist / (380 * (opts.speed ?? 1)));
        tl.to(r.p, applyGait(r.m.name, { x: to.x, y: to.y, duration: dur, ease: 'power2.inOut' }, { from }));
      },
      say(jc, text, hold = 2.6) {
        const r = jobCursorMap.get(jc);
        if (r) say(r, text, hold);
      },
      unsay(jc) {
        const r = jobCursorMap.get(jc);
        if (!r) return;
        r.chatTl?.kill();
        r.chatTl = null;
        r.chat?.remove();
        r.chat = null;
      },
      following: () => followTarget?.m.name ?? null,
      isBusy: () => document.documentElement.classList.contains('is-commenting'),
    });

    // Click any agent card in Team to trigger their live job right away
    agents.forEach((m) => {
      const onCardClick = () => {
        if (document.documentElement.classList.contains('is-commenting')) return;
        jobsCtrl.perform(m.name);
      };
      m.row.style.cursor = 'pointer';
      m.row.addEventListener('click', onCardClick);
      cleanups.push(() => {
        m.row.style.cursor = '';
        m.row.removeEventListener('click', onCardClick);
      });
    });

    // Check / yield working agent jobs on scroll
    let scrollSettleTimer = 0;
    const onScrollJobs = () => {
      jobsCtrl.scrolled();
      clearTimeout(scrollSettleTimer);
      scrollSettleTimer = window.setTimeout(() => jobsCtrl.check(), 350);
    };
    addEventListener('scroll', onScrollJobs, { passive: true });
    cleanups.push(() => {
      clearTimeout(scrollSettleTimer);
      removeEventListener('scroll', onScrollJobs);
      jobsCtrl.destroy();
    });

    // Spider-Man Noir theme handoff hook
    const saruman = roamers.find((r) => r.m.name === 'Spider-Man Noir');
    if (saruman) {
      const unregister = registerThemeHandoff({
        fetch(btn) {
          jobsCtrl.yield('Spider-Man Noir');
          saruman.job?.kill();
          saruman.borrowed = true;
          const br = btn.getBoundingClientRect();
          const end = { x: br.left + br.width / 2, y: br.top + br.height / 2 };
          return new Promise((resolve) => {
            const fromView = { x: saruman.p.x, y: saruman.p.y - scrollY };
            gsap.to(fromView, {
              x: end.x,
              y: end.y,
              duration: 0.45,
              ease: 'power2.inOut',
              onUpdate: () => {
                saruman.p.x = fromView.x;
                saruman.p.y = fromView.y + scrollY;
              },
              onComplete: () => resolve({ who: 'Spider-Man Noir', x: end.x, y: end.y }),
            });
          });
        },
        back(pos) {
          saruman.p.x = pos.x;
          saruman.p.y = pos.y + scrollY;
          saruman.borrowed = false;
          roam(saruman);
        },
      });
      cleanups.push(unregister);
    }

    cleanups.push(() => {
      alive = false;
      roamers.forEach((r) => {
        deselectAgent(r);
        r.job?.kill();
        r.chatTl?.kill();
        r.chat?.remove();
      });
      stopFollowBtn();
      if (followTick) gsap.ticker.remove(followTick);
      gsap.ticker.remove(render);
      removeEventListener('wheel', onUserScroll);
      removeEventListener('touchmove', onUserScroll);
      document.removeEventListener('click', closeOnOut);
      document.removeEventListener('keydown', closeOnEsc);
      layerRo.disconnect();
      layer.remove();
      presence.remove();
      menu.remove();
      tip.remove();
    });
  }

  return () => {
    gazeHandles.forEach((g) => g.stop());
    cleanups.forEach((fn) => fn());
  };
}
