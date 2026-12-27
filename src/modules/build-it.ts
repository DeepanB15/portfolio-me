import { gsap, EASE, DUR, createEl, prefersReduced } from './motion';
import { agentInfo } from './blob';
import { createCrew } from './crew';

const CODE_LINES = [
  '<ActivityFeed rows={[{',
  '  petName: "Maya",',
  '  ownerName: "Hugo Martin",',
  '  operationColor: "sterilisation",',
  '  severity: "moderate",',
  '  needsAction: true,',
  '}, …]} />',
];

const TOKEN_LINES = [
  '',
  '--status-moderate-surface: #ffedc8;',
  '--status-good-surface: #e7f6d8;',
  '--sterilisation-surface: #c6e2fe;',
];

const CODE_ICON =
  '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8 7-5 5 5 5M16 7l5 5-5 5"/></svg>';

function relBox(host: Element, target: Element) {
  const hr = host.getBoundingClientRect();
  const tr = target.getBoundingClientRect();
  return {
    left: tr.left - hr.left - 6,
    top: tr.top - hr.top - 6,
    width: tr.width + 12,
    height: tr.height + 12,
  };
}

function makeSel(name: string, color: string): HTMLDivElement {
  return createEl(
    'div',
    { class: 'chaos-sel build-sel', style: { '--c': color } },
    createEl('span', {}, name),
    ...(['tl', 'tr', 'bl', 'br'] as const).map((pos) =>
      createEl('i', { class: `chaos-sel__h chaos-sel__h--${pos}` }),
    ),
  );
}

function setupBuild(block: HTMLElement): () => void {
  const design = block.querySelector<HTMLElement>('[data-build-design]');
  const live = block.querySelector<HTMLElement>('[data-build-live]');
  const caption = block.querySelector<HTMLElement>('[data-build-caption]');
  if (!design || !live) return () => {};

  const captions = {
    design: caption?.textContent ?? '',
    live: caption?.dataset.buildCaption ?? '',
  };
  const reduced = prefersReduced();

  const btnDesign = createEl(
    'button',
    { type: 'button', class: 'build-bar__btn', 'aria-pressed': 'true' },
    'Design',
  );
  const ico = createEl('span', { class: 'build-bar__ico' });
  ico.innerHTML = CODE_ICON;
  const label = createEl('span', { class: 'build-bar__label' }, 'Build it');
  const btnDev = createEl(
    'button',
    { type: 'button', class: 'build-bar__btn build-bar__btn--dev', 'aria-pressed': 'false' },
    ico,
    label,
  );
  const bar = createEl(
    'div',
    { class: 'build-bar ui-panel', role: 'group', 'aria-label': 'Design or code' },
    btnDesign,
    btnDev,
  );
  const code = createEl('code');
  const pre = createEl('pre', { class: 'build-code', 'aria-hidden': 'true' }, code);
  block.append(bar, pre);

  const crew = createCrew(block, ['Spider-Gwen', 'Spider-Man Noir', 'Spider-Punk']);
  let sel: HTMLDivElement | null = null;
  let tl: gsap.core.Timeline | null = null;
  let state: 'design' | 'building' | 'live' = 'design';

  const getRows = (root: HTMLElement) => [
    ...root.querySelectorAll<HTMLElement>(root === design ? '.ui-row' : '[data-build-row]'),
  ];

  const setState = (next: 'design' | 'building' | 'live') => {
    state = next;
    block.dataset.state = next;
    btnDesign.setAttribute('aria-pressed', String(next === 'design'));
    btnDev.setAttribute('aria-pressed', String(next !== 'design'));
    btnDev.disabled = next === 'building';
    label.textContent = next === 'design' ? 'Build it' : next === 'building' ? 'Building…' : 'Live';
    if (caption) caption.textContent = next === 'live' ? captions.live : captions.design;
  };

  const resetTo = (target: 'design' | 'live') => {
    tl?.kill();
    tl = null;
    crew.reset();
    sel?.remove();
    sel = null;
    const all = [design, live, pre, ...getRows(design), ...getRows(live)];
    gsap.killTweensOf(all);
    gsap.set(all, { clearProps: 'all' });
    design.hidden = target === 'live';
    live.hidden = target !== 'live';
    live.classList.toggle('is-raw', target !== 'live');
    live.classList.remove('is-building');
    code.textContent = '';
    setState(target);
  };

  const typeLines = (lines: string[], at: number) => {
    const startText = code.textContent || '';
    const joined = lines.join('\n');
    const prog = { v: 0 };
    tl!.to(
      prog,
      {
        v: joined.length,
        duration: joined.length * 0.012,
        ease: 'none',
        onUpdate: () => {
          code.textContent =
            startText + (startText ? '\n' : '') + joined.slice(0, Math.round(prog.v));
        },
      },
      at,
    );
  };

  const runBuild = () => {
    if (state !== 'design') return;
    if (reduced) {
      resetTo('live');
      return;
    }
    setState('building');
    const dRows = getRows(design);
    const lRows = getRows(live);
    live.hidden = false;
    live.classList.add('is-building');
    gsap.set(live, { autoAlpha: 1 });
    gsap.set(lRows, { autoAlpha: 0, y: 6 });

    tl = gsap.timeline({
      onComplete: () => {
        tl = null;
        setState('live');
      },
    });
    tl.add(crew.enter('Spider-Gwen', crew.at(design, 0.06, 0.04)), 0)
      .add(crew.click('Spider-Gwen'), 0.62)
      .call(
        () => {
          sel = makeSel('Spider-Gwen', agentInfo('Spider-Gwen')?.color || 'var(--agent-pink)');
          gsap.set(sel, relBox(block, design));
          crew.layer.before(sel);
        },
        undefined,
        0.66,
      )
      .add(() => { crew.say('Spider-Gwen', 'On it.', 0.3); }, 0.7)
      .fromTo(pre, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: DUR.base, ease: EASE.out }, 0.9);

    typeLines(CODE_LINES, 1);

    dRows.forEach((row, i) => {
      const at = 1.5 + i * 0.22;
      const lr = lRows[Math.min(i, lRows.length - 1)];
      tl!.add(() => { crew.move('Spider-Gwen', crew.at(row, 0.7, 0.5), 0.18); }, at - 0.18)
        .add(crew.click('Spider-Gwen'), at)
        .to(row, { autoAlpha: 0, y: -4, duration: 0.18 }, at);
      if (lRows[i]) {
        tl!.to(lr, { autoAlpha: 1, y: 0, duration: DUR.base, ease: EASE.out }, at + 0.05);
      }
    });

    const tEnd = 1.5 + dRows.length * 0.22;
    lRows.slice(dRows.length).forEach((lr) => tl!.to(lr, { autoAlpha: 1, y: 0, duration: 0.3 }, tEnd));
    tl.call(() => live.classList.remove('is-building'), undefined, tEnd)
      .set(design, { autoAlpha: 0 }, tEnd + 0.2)
      .call(
        () => {
          design.hidden = true;
          gsap.set(design, { clearProps: 'all' });
          gsap.set(dRows, { clearProps: 'all' });
        },
        undefined,
        tEnd + 0.25,
      )
      .add(() => {
        if (sel) gsap.to(sel, { ...relBox(block, live), duration: DUR.base, ease: EASE.move });
      }, tEnd + 0.1)
      .add(() => { crew.leave('Spider-Gwen'); }, tEnd + 0.3);

    const tSar = tEnd + 0.4;
    tl.add(crew.enter('Spider-Man Noir', crew.at(live, 0.72, 0.16), 0.55), tSar)
      .add(crew.click('Spider-Man Noir'), tSar + 0.6)
      .call(() => live.classList.remove('is-raw'), undefined, tSar + 0.62)
      .add(() => { crew.say('Spider-Man Noir', 'Tokens match. Case closed.', 1.2); }, tSar + 0.65);
    typeLines(TOKEN_LINES, tSar + 0.7);
    tl.add(() => { crew.leave('Spider-Man Noir'); }, tSar + 2.1);

    const tDum = tSar + 1.6;
    tl.add(crew.enter('Spider-Punk', crew.at(lRows[1] || live, 0.55, 0.6), 0.6), tDum)
      .add(() => { crew.say('Spider-Punk', 'No broken rules. Ship it.', 1.4); }, tDum + 0.65)
      .add(() => { crew.leave('Spider-Punk'); }, tDum + 2.6)
      .to(pre, { autoAlpha: 0, duration: 0.3 }, tDum + 2.5)
      .add(() => {
        if (sel) {
          const old = sel;
          sel = null;
          gsap.to(old, { autoAlpha: 0, duration: DUR.fast, ease: EASE.in, onComplete: () => old.remove() });
        }
      }, tDum + 2.5);
  };

  btnDev.addEventListener('click', () => {
    if (state === 'design') runBuild();
  });
  btnDesign.addEventListener('click', () => {
    if (state !== 'design') resetTo('design');
  });
  setState('design');

  return () => {
    tl?.kill();
    resetTo('design');
    bar.remove();
    pre.remove();
    crew.destroy();
  };
}

export function initBuildIt(container: HTMLElement): () => void {
  const cleanups = [...container.querySelectorAll<HTMLElement>('[data-build]')].map(setupBuild);
  return () => cleanups.forEach((fn) => fn());
}
