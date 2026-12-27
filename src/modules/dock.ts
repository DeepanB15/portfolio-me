import { gsap, EASE, DUR, POP_SCALE, PAGES, motionVars } from './motion';

let toolbarBound = false;
let caseMenuBound = false;
let activeTool: 'pointer' | 'comment' = 'pointer';
let toolCallback: ((tool: 'pointer' | 'comment') => void) | null = null;
let countToggleCallback: (() => void) | null = null;

export function setDockToolCallbacks(
  onTool: (tool: 'pointer' | 'comment') => void,
  onTogglePanel: () => void,
): void {
  toolCallback = onTool;
  countToggleCallback = onTogglePanel;
}

export function setDockTool(tool: 'pointer' | 'comment'): void {
  activeTool = tool;
  const pointerBtn = document.querySelector<HTMLButtonElement>('#toolbar [data-tool="pointer"]');
  const commentBtn = document.querySelector<HTMLButtonElement>('#toolbar [data-tool="comment"]');
  if (pointerBtn) pointerBtn.setAttribute('aria-pressed', String(tool === 'pointer'));
  if (commentBtn) commentBtn.setAttribute('aria-pressed', String(tool === 'comment'));
}

export function updateCommentCount(count: number): void {
  const toolbar = document.getElementById('toolbar');
  if (!toolbar) return;
  let btn = toolbar.querySelector<HTMLButtonElement>('.tb-count');
  let sep = toolbar.querySelector<HTMLElement>('.tb-sep');
  if (count <= 0) {
    btn?.remove();
    sep?.remove();
    return;
  }
  if (!btn) {
    sep = document.createElement('span');
    sep.className = 'tb-sep';
    sep.setAttribute('aria-hidden', 'true');
    btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tb-btn tb-count';
    btn.setAttribute('aria-label', 'Open comments panel');
    btn.addEventListener('click', () => countToggleCallback?.());
    toolbar.appendChild(sep);
    toolbar.appendChild(btn);
  }
  btn.textContent = String(count);
  btn.title = `${count} comment${count === 1 ? '' : 's'} on this page`;
}

export function ensureToolbar(): void {
  const toolbar = document.getElementById('toolbar');
  if (!toolbar) return;
  toolbar.setAttribute('role', 'toolbar');
  toolbar.setAttribute('aria-label', 'Tools');
  toolbar.classList.add('cm-ui');
  if (!toolbar.querySelector('[data-tool="pointer"]')) {
    toolbar.innerHTML =
      '<button class="tb-btn" type="button" data-tool="pointer" aria-pressed="true" aria-label="Pointer (V)" title="Pointer — V"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 2l10 5.2-4.4 1.2L6.8 13z" fill="currentColor"></path></svg><span class="tb-key">V</span></button>' +
      '<button class="tb-btn" type="button" data-tool="comment" aria-pressed="false" aria-label="Comment (C)" title="Comment — C"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 14V8a6 6 0 1 1 6 6z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"></path></svg><span class="tb-key">C</span></button>';
  }
  setDockTool(activeTool);

  if (!toolbarBound) {
    toolbarBound = true;
    toolbar.addEventListener('click', (event) => {
      const btn = (event.target as HTMLElement | null)?.closest<HTMLButtonElement>('[data-tool]');
      if (!btn) return;
      const tool = btn.dataset.tool === 'comment' ? 'comment' : 'pointer';
      const next = tool === 'comment' && activeTool === 'comment' ? 'pointer' : tool;
      gsap.fromTo(btn, { scale: 0.94 }, { scale: 1, duration: DUR.base, ease: EASE.pop });
      toolCallback?.(next);
    });
  }
}

export function measurePillInk(instant = false): void {
  const nav = document.querySelector<HTMLElement>('.site-nav.pill-nav');
  if (!nav) return;
  const ink = nav.querySelector<HTMLElement>('.pill-nav__ink');
  const active = nav.querySelector<HTMLElement>('a[aria-current="page"]');
  if (!ink) return;
  if (!active) {
    ink.style.opacity = '0';
    return;
  }
  const right = ink.offsetLeft + ink.offsetWidth - active.offsetLeft - active.offsetWidth;
  const left = active.offsetLeft - ink.offsetLeft;
  if (instant) ink.classList.add('is-instant');
  ink.style.clipPath = `inset(0 ${right}px 0 ${left}px round var(--r-12))`;
  ink.style.opacity = '1';
  if (instant) {
    // Clear transition suppression on the next frame instead of forcing synchronous reflow
    requestAnimationFrame(() => ink.classList.remove('is-instant'));
  }
}

function setCaseMenuOpen(open: boolean): void {
  const btn = document.querySelector<HTMLButtonElement>('.dock-case__project');
  const menu = document.getElementById('dock-cases');
  if (!btn || !menu) return;
  btn.setAttribute('aria-expanded', String(open));
  gsap.killTweensOf(menu);
  if (open) {
    menu.hidden = false;
    gsap.fromTo(
      menu,
      motionVars({ opacity: 0, scale: POP_SCALE }),
      {
        opacity: 1,
        scale: 1,
        duration: DUR.base,
        ease: EASE.pop,
        transformOrigin: '50% 100%',
      },
    );
  } else if (!menu.hidden) {
    gsap.to(menu, {
      opacity: 0,
      duration: DUR.fast,
      ease: EASE.in,
      onComplete: () => {
        menu.hidden = true;
        gsap.set(menu, { clearProps: 'opacity,transform' });
      },
    });
  }
}

function caseSquareBg(page: { icon?: string; color?: string }): string {
  return page.icon ? `center / cover no-repeat url(${page.icon})` : page.color || '';
}

function resolvePage(pathname: string, namespace: string) {
  const norm = pathname.endsWith('/') ? pathname : `${pathname}/`;
  return (
    PAGES.find((p) => p.ns === namespace) ||
    PAGES.find((p) => p.path && p.path === norm) ||
    PAGES.find((p) => p.fp === 'cases' && p.path && norm.startsWith(p.path)) ||
    null
  );
}

export function syncDock(pathname: string, namespace: string, instantInk = false): void {
  const dock = document.querySelector<HTMLElement>('.dock');
  const nav = dock?.querySelector<HTMLElement>('.site-nav.pill-nav');
  const dockCase = dock?.querySelector<HTMLElement>('.dock-case');
  if (!dock || !nav || !dockCase) return;

  const page = resolvePage(pathname, namespace);
  const navKey = namespace.startsWith('project') || pathname.startsWith('/work/') ? 'work' : namespace;

  nav.querySelectorAll<HTMLAnchorElement>('a[data-nav]').forEach((a) => {
    const key = a.dataset.nav;
    const isCurrent =
      (key === 'home' && (navKey === 'home' || pathname === '/' || pathname === '/index.html')) ||
      (key === 'work' && navKey === 'work') ||
      (key === 'about' && (navKey === 'about' || pathname.startsWith('/about')));
    if (isCurrent) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });

  const isCase = Boolean(page?.fp === 'cases' && /^\/work\/[^/]+/.test(pathname));
  dock.classList.toggle('is-case', isCase);
  dockCase.hidden = !isCase;
  nav.hidden = isCase;

  if (isCase && page) {
    const title = dockCase.querySelector<HTMLElement>('.dock-case__title');
    const sq = dockCase.querySelector<HTMLElement>('.dock-case__sq');
    const menu = document.getElementById('dock-cases');
    if (title) title.textContent = page.title;
    if (sq) sq.style.background = caseSquareBg(page);
    if (menu) {
      const cases = PAGES.filter((p) => p.fp === 'cases' && p.path);
      menu.innerHTML = cases
        .map(
          (c) =>
            `<li><a href="${c.path}"${c === page ? ' aria-current="page"' : ''}><i class="dock-case__thumb" style="background-image:url(${c.card})"></i><span><b>${c.title}</b><small>${c.role} · ${c.year}</small></span></a></li>`,
        )
        .join('');
    }
    setCaseMenuOpen(false);
  } else {
    setCaseMenuOpen(false);
  }

  requestAnimationFrame(() => measurePillInk(instantInk));
}

export function initDock(): void {
  ensureToolbar();
  const ns =
    document.querySelector<HTMLElement>('[data-barba="container"]')?.dataset.barbaNamespace ??
    'home';
  syncDock(window.location.pathname, ns, true);

  document.fonts.ready.then(() => measurePillInk(true));
  window.addEventListener('resize', () => measurePillInk(true));

  if (!caseMenuBound) {
    caseMenuBound = true;
    document.addEventListener('click', (event) => {
      const target = event.target as HTMLElement | null;
      const toggle = target?.closest<HTMLButtonElement>('.dock-case__project');
      const menu = document.getElementById('dock-cases');
      if (toggle && menu) {
        const expanded = toggle.getAttribute('aria-expanded') === 'true';
        setCaseMenuOpen(!expanded);
        return;
      }
      if (target?.closest('#dock-cases a')) {
        setCaseMenuOpen(false);
        return;
      }
      if (!target?.closest('.dock-case')) {
        setCaseMenuOpen(false);
      }
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') setCaseMenuOpen(false);
    });
  }
}
