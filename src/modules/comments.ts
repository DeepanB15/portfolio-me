import { gsap, EASE, DUR, POP_SCALE, PIN_COLORS, COMMENTS_CFG, createEl, store, timeAgo } from './motion';
import { AGENTS, agentInfo, agentLook, createBlobEl } from './blob';
import { cursorArrowSvg } from './crew';
import { trackEvent } from './analytics';
import { setDockTool, setDockToolCallbacks, updateCommentCount } from './dock';

interface ReplyItem {
  id: string;
  name: string;
  color: string;
  text: string;
  createdAt: number;
}

interface SavedComment {
  id: string;
  page: string;
  xPct: number;
  yPx: number;
  anchor?: string;
  ax?: number;
  ay?: number;
  name: string;
  email: string;
  color: string;
  text: string;
  createdAt: number;
  replies?: ReplyItem[];
}

interface Identity {
  name: string;
  email: string;
  color: string;
}

interface CustomEmoji {
  name: string;
  src: string;
}

const STORAGE_KEY = 'pf.comments.v1';
const IDENTITY_KEY = 'pf.identity.v2';
const ANIMALS = [
  'Otter',
  'Fox',
  'Badger',
  'Lynx',
  'Crane',
  'Puffin',
  'Owl',
  'Gecko',
  'Finch',
  'Panda',
  'Koala',
  'Robin',
];
const QUICK_EMOJIS = ['✨', '🔥', '👀', '❤️', '👏', '🎯', '🚀', '😄', '💡', '🙏', '✅', '🎉'];

const MENTION_LIST = [
  { name: COMMENTS_CFG.owner.name, role: 'Owner', color: COMMENTS_CFG.owner.color, avatar: COMMENTS_CFG.owner.avatar },
  ...AGENTS.map((a) => ({ name: a.name, role: a.job, color: a.color, avatar: null as string | null })),
];

const AGENT_REPLIES: Record<string, string[]> = {
  'Miles Morales': ['Copy noted — keeping it sharp.', 'Good eye! Word check queued.'],
  'Spider-Gwen': ['Checking hover states on beat.', 'Component tweak noted!'],
  'Peter Parker': ['Friendly neighborhood tweak incoming.', 'Tuning the ease curve…'],
  'Spider-Man India': ['So easy! Synced to local storage.', 'Pinned safely!'],
  'Spider-Man Noir': ['Checking against the token grid.', 'Spacing verified. Case closed.'],
  'Spider-Punk': ['Contrast looks sharp. Ship it.', 'Noted for QA pass.'],
  'Spider-Man 2099': ['It’s a canon event — optimizing.', 'WebP compression queued!'],
};

let commenting = false;
let panelOpen = false;
let toastTimer: number | null = null;
let initialized = false;
let activeComposer: HTMLElement | null = null;
let scrollToY: ((y: number) => void) | null = null;
let customEmojis: CustomEmoji[] = [];
let emojiLoaded = false;
let bc: BroadcastChannel | null = null;

function colorFor(seed: string): string {
  const known = agentInfo(seed);
  if (known) return known.color;
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  return PIN_COLORS[Math.abs(hash) % PIN_COLORS.length];
}

function getIdentity(): Identity {
  const raw = store.get(IDENTITY_KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as Partial<Identity>;
      if (parsed.name && parsed.color) {
        return { name: parsed.name, email: parsed.email || '', color: parsed.color };
      }
    } catch {
      /* regenerate */
    }
  }
  const animal = ANIMALS[Math.floor(Math.random() * ANIMALS.length)];
  const name = `Anonymous ${animal}`;
  const id: Identity = { name, email: '', color: colorFor(name) };
  store.set(IDENTITY_KEY, JSON.stringify(id));
  return id;
}

function saveIdentity(id: Identity): void {
  store.set(IDENTITY_KEY, JSON.stringify(id));
}

function loadComments(): SavedComment[] {
  try {
    const raw = store.get(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveComments(comments: SavedComment[]): void {
  store.set(STORAGE_KEY, JSON.stringify(comments));
  bc?.postMessage({ type: 'sync' });
}

function currentPath(): string {
  const p = location.pathname;
  return p.endsWith('/') ? p : `${p}/`;
}

async function loadCustomEmojis(): Promise<void> {
  if (emojiLoaded) return;
  emojiLoaded = true;
  try {
    const res = await fetch(COMMENTS_CFG.customEmojiManifest);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) customEmojis = data;
    }
  } catch {
    /* optional */
  }
}

function ensureOverlay(): HTMLElement {
  let el = document.querySelector<HTMLElement>('.cm-overlay');
  if (!el) {
    el = createEl('div', { class: 'cm-overlay' });
    document.body.append(el);
  }
  return el;
}

function ensurePanel(): HTMLElement {
  let el = document.querySelector<HTMLElement>('.cm-panel');
  if (!el) {
    el = createEl(
      'aside',
      { class: 'cm-panel cm-ui', 'aria-label': 'Comments on this page' },
      createEl(
        'div',
        { class: 'cm-panel__head' },
        createEl('span', {}, 'Comments'),
        createEl('button', { class: 'cm-panel__close', type: 'button', 'aria-label': 'Close the panel' }, '×'),
      ),
      createEl('ul', { class: 'cm-panel__list' }),
    );
    el.style.opacity = '0';
    el.style.visibility = 'hidden';
    el.style.transform = 'translate(100%, 0%)';
    document.body.append(el);
  }
  return el;
}

function ensureToast(): HTMLElement {
  let el = document.querySelector<HTMLElement>('.cm-toast');
  if (!el) {
    el = createEl('div', { class: 'cm-toast', role: 'status' });
    el.innerHTML = '<span>Press <kbd>C</kbd> to leave me a comment</span>';
    document.body.append(el);
  }
  return el;
}

export function showToast(html: string, duration = 4200): void {
  const toastEl = ensureToast();
  toastEl.innerHTML = html;
  if (toastTimer) clearTimeout(toastTimer);
  gsap.killTweensOf(toastEl);
  gsap.fromTo(
    toastEl,
    { autoAlpha: 0, y: 8 },
    { autoAlpha: 1, y: 0, duration: 0.28, ease: 'power3.out' },
  );
  if (duration > 0) {
    toastTimer = window.setTimeout(() => {
      gsap.to(toastEl, { autoAlpha: 0, y: 6, duration: 0.25, ease: 'power2.in' });
    }, duration);
  }
}

export function hideToast(): void {
  const toastEl = document.querySelector<HTMLElement>('.cm-toast');
  if (!toastEl) return;
  if (toastTimer) clearTimeout(toastTimer);
  gsap.to(toastEl, { autoAlpha: 0, y: 6, duration: 0.2, ease: 'power2.in' });
}

function closeComposer(): void {
  if (!activeComposer) return;
  const el = activeComposer;
  activeComposer = null;
  gsap.to(el, {
    autoAlpha: 0,
    scale: 0.96,
    duration: DUR.fast,
    ease: EASE.in,
    onComplete: () => el.remove(),
  });
}

function renderRichText(text: string): DocumentFragment {
  const frag = document.createDocumentFragment();
  const re = /(@(?:Miles Morales|Spider-Gwen|Peter Parker|Spider-Man India|Spider-Man Noir|Spider-Punk|Spider-Man 2099|Deepan|[A-Za-z][A-Za-z0-9_-]*)|:[a-z0-9-]+:)/gi;
  let last = 0;
  for (const m of text.matchAll(re)) {
    const idx = m.index ?? 0;
    if (idx > last) frag.append(text.slice(last, idx));
    const token = m[0];
    if (token.startsWith('@')) {
      const name = token.slice(1);
      const known = MENTION_LIST.find((p) => p.name.toLowerCase() === name.toLowerCase());
      if (known) {
        frag.append(createEl('span', { style: { color: known.color, fontWeight: '500' } }, `@${known.name}`));
      } else {
        frag.append(token);
      }
    } else if (token.startsWith(':') && token.endsWith(':')) {
      const key = token.slice(1, -1);
      const ce = customEmojis.find((e) => e.name === key);
      if (ce) {
        frag.append(
          createEl('img', {
            src: ce.src,
            alt: `:${ce.name}:`,
            title: `:${ce.name}:`,
            style: { width: '16px', height: '16px', display: 'inline-block', verticalAlign: '-3px', marginInline: '1px' },
          }),
        );
      } else {
        frag.append(token);
      }
    }
    last = idx + token.length;
  }
  if (last < text.length) frag.append(text.slice(last));
  return frag;
}

function resolvePinPosition(c: SavedComment): { left: string; topPx: number } {
  if (c.anchor && typeof c.ax === 'number' && typeof c.ay === 'number') {
    const el = document.querySelector<HTMLElement>(`[data-comment-anchor="${CSS.escape(c.anchor)}"]`);
    if (el) {
      const r = el.getBoundingClientRect();
      const absX = r.left + scrollX + r.width * c.ax;
      const absY = r.top + scrollY + r.height * c.ay;
      return { left: `${Math.max(12, Math.min(innerWidth - 12, absX))}px`, topPx: Math.max(16, absY) };
    }
  }
  return { left: `${c.xPct}%`, topPx: c.yPx };
}

function summonAgentCursor(agentName: string, targetX: number, targetY: number, replyText: string): void {
  const info = agentInfo(agentName);
  if (!info) return;
  const host = createEl('div', { class: 'cv-ui', 'aria-hidden': 'true' });
  const cur = createEl('div', { class: 'cv-cursor cv-cursor--agent', style: { '--c': info.color, position: 'fixed', left: '0', top: '0', zIndex: '230' } });
  cur.innerHTML = cursorArrowSvg(info.color);
  cur.append(createEl('span', {}, createBlobEl(agentName, { look: agentLook(agentName) }), agentName));
  const bubble = createEl('div', { class: 'ab-chat' }, replyText);
  cur.append(bubble);
  host.append(cur);
  document.body.append(host);

  const startX = targetX < innerWidth / 2 ? -60 : innerWidth + 60;
  const startY = Math.min(innerHeight - 60, targetY + 80);
  gsap
    .timeline({ onComplete: () => host.remove() })
    .set(cur, { x: startX, y: startY, opacity: 0 })
    .to(cur, { x: targetX, y: targetY, opacity: 1, duration: 0.65, ease: EASE.out })
    .fromTo(bubble, { opacity: 0, scale: 0.8 }, { opacity: 1, scale: 1, duration: DUR.base, ease: EASE.pop }, 0.55)
    .to(cur, { x: startX, y: startY - 40, opacity: 0, duration: 0.5, ease: EASE.in }, 2.6);
}

export function renderPageComments(): void {
  const layer = document.getElementById('comment-layer');
  const panel = ensurePanel();
  const list = panel.querySelector<HTMLUListElement>('.cm-panel__list');
  const page = currentPath();
  const items = loadComments().filter((c) => c.page === page);

  updateCommentCount(items.length);

  if (layer) {
    layer.innerHTML = '';
    items.forEach((c) => {
      const pos = resolvePinPosition(c);
      const pinColor = c.color || colorFor(c.name);
      const pin = createEl('button', {
        type: 'button',
        class: 'cm-pin cm-ui',
        'data-id': c.id,
        'aria-label': `Comment by ${c.name}: ${c.text}`,
        title: `${c.name}: ${c.text}`,
        style: { left: pos.left, top: `${pos.topPx}px`, position: 'absolute', pointerEvents: 'auto', '--c': pinColor },
      });
      pin.append(createBlobEl(c.name, { look: agentLook(c.name) }));
      pin.addEventListener('click', (ev) => {
        ev.stopPropagation();
        togglePanel(true);
      });
      layer.append(pin);
    });
  }

  if (!list) return;
  if (!items.length) {
    list.innerHTML = '<li class="cm-panel__empty">No comments on this page yet. Press C to drop one anywhere.</li>';
    return;
  }

  list.innerHTML = '';
  items.forEach((c) => {
    const body = createEl('p', { class: 'cm-panel__body' });
    body.append(renderRichText(c.text));

    const meta = createEl(
      'span',
      { style: { display: 'flex', flexDirection: 'column', minWidth: '0', flex: '1' } },
      createEl('strong', { style: { fontWeight: '500', color: 'var(--on-dark)' } }, c.name),
      createEl('span', { style: { color: 'var(--ui-text-2)', fontSize: '11px' } }, timeAgo(c.createdAt)),
    );
    const delBtn = createEl(
      'button',
      {
        type: 'button',
        style: { background: 'none', border: '0', color: 'var(--ui-text-2)', fontSize: '11px', cursor: 'pointer', padding: '2px 6px' },
        onClick: (ev: Event) => {
          ev.stopPropagation();
          saveComments(loadComments().filter((x) => x.id !== c.id));
          renderPageComments();
        },
      },
      'Delete',
    );
    const head = createEl(
      'div',
      { style: { display: 'flex', alignItems: 'center', gap: '8px' } },
      createBlobEl(c.name, { look: agentLook(c.name) }),
      meta,
      delBtn,
    );

    const thread = createEl('div', { class: 'cm-thread', style: { marginTop: '8px', display: 'grid', gap: '6px' } });
    (c.replies || []).forEach((r) => {
      const rText = createEl('span', { style: { color: 'var(--on-dark)', fontSize: '12px' } });
      rText.append(renderRichText(r.text));
      thread.append(
        createEl(
          'div',
          { style: { display: 'flex', gap: '6px', paddingLeft: '10px', borderLeft: '2px solid var(--ui-dark-2)', alignItems: 'flex-start' } },
          createEl('strong', { style: { fontSize: '11px', color: r.color || 'var(--accent)', flex: 'none' } }, r.name),
          rText,
        ),
      );
    });

    const replyForm = createEl(
      'form',
      {
        style: { display: 'flex', gap: '6px', marginTop: '8px' },
        onClick: (ev: Event) => ev.stopPropagation(),
      },
      createEl('input', {
        name: 'reply',
        maxlength: '300',
        placeholder: 'Reply…',
        style: { flex: '1', minWidth: '0', background: 'var(--ui-dark-2)', color: 'var(--on-dark)', border: '0', borderRadius: '6px', padding: '5px 8px', fontSize: '12px', outline: 'none' },
      }),
      createEl(
        'button',
        {
          type: 'submit',
          style: { background: 'var(--accent)', color: '#fff', border: '0', borderRadius: '6px', padding: '4px 10px', fontSize: '11px', fontWeight: '500', cursor: 'pointer' },
        },
        'Send',
      ),
    );
    replyForm.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const input = replyForm.querySelector<HTMLInputElement>('input[name="reply"]')!;
      const txt = input.value.trim();
      if (!txt) return;
      const id = getIdentity();
      const all = loadComments();
      const found = all.find((x) => x.id === c.id);
      if (found) {
        found.replies = [...(found.replies || []), { id: `${Date.now()}`, name: id.name, color: id.color, text: txt, createdAt: Date.now() }];
        saveComments(all);
        renderPageComments();
      }
    });

    const item = createEl(
      'li',
      {
        class: 'cm-panel__item',
        style: { padding: '12px 16px', borderBottom: '1px solid var(--ui-dark-2)', cursor: 'pointer' },
        onClick: () => {
          const y = Math.max(0, c.yPx - innerHeight * 0.4);
          if (scrollToY) scrollToY(y);
          else scrollTo({ top: y, behavior: 'smooth' });
        },
      },
      head,
      body,
      (c.replies?.length ? thread : null),
      replyForm,
    );
    list.append(item);
  });
}

function openComposer(clientX: number, clientY: number): void {
  closeComposer();
  loadCustomEmojis();
  const id = getIdentity();
  const xPct = Math.max(4, Math.min(96, (clientX / innerWidth) * 100));
  const yPx = Math.max(24, clientY + scrollY);

  const overlay = ensureOverlay();
  const prevPe = overlay.style.pointerEvents;
  overlay.style.pointerEvents = 'none';
  const under = document.elementFromPoint(clientX, clientY);
  overlay.style.pointerEvents = prevPe;
  const anchorEl = under?.closest<HTMLElement>('[data-comment-anchor]');
  const anchor = anchorEl?.dataset.commentAnchor;
  let ax: number | undefined;
  let ay: number | undefined;
  if (anchorEl) {
    const r = anchorEl.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      ax = Math.max(0, Math.min(1, (clientX - r.left) / r.width));
      ay = Math.max(0, Math.min(1, (clientY - r.top) / r.height));
    }
  }

  const left = Math.min(Math.max(16, clientX), Math.max(16, innerWidth - 326));
  const top = Math.min(Math.max(16, clientY), Math.max(16, innerHeight - 310));

  const idFields = createEl(
    'div',
    { style: { display: 'none', gap: '6px' } },
    createEl('input', {
      name: 'name',
      value: id.name,
      maxlength: '60',
      placeholder: 'Your name',
      style: { width: '100%', background: 'var(--ui-dark-2)', color: 'var(--on-dark)', border: '0', borderRadius: '8px', padding: '7px 10px', font: 'inherit', fontSize: '12px', outline: 'none' },
    }),
    createEl('input', {
      name: 'email',
      type: 'email',
      value: id.email,
      maxlength: '120',
      placeholder: 'Email (optional)',
      style: { width: '100%', background: 'var(--ui-dark-2)', color: 'var(--on-dark)', border: '0', borderRadius: '8px', padding: '7px 10px', font: 'inherit', fontSize: '12px', outline: 'none' },
    }),
  );

  const toggleIdBtn = createEl(
    'button',
    {
      type: 'button',
      style: { background: 'none', border: '0', color: 'var(--ui-text-2)', fontSize: '11px', cursor: 'pointer', padding: '0', textDecoration: 'underline' },
    },
    'Add your name',
  );
  toggleIdBtn.addEventListener('click', () => {
    const show = idFields.style.display === 'none';
    idFields.style.display = show ? 'grid' : 'none';
    toggleIdBtn.textContent = show ? 'Hide name' : 'Add your name';
    if (show) idFields.querySelector<HTMLInputElement>('input[name="name"]')?.focus();
  });

  const textarea = createEl('textarea', {
    name: 'text',
    required: true,
    maxlength: String(COMMENTS_CFG.maxLength),
    rows: '3',
    placeholder: 'Leave a note… try @Peter Parker or 😀',
    style: { width: '100%', background: 'var(--ui-dark-2)', color: 'var(--on-dark)', border: '0', borderRadius: '8px', padding: '8px 10px', font: 'inherit', fontSize: '13px', resize: 'vertical', outline: 'none' },
  });

  const mentionBox = createEl('div', {
    style: { display: 'none', background: '#1e1e20', border: '1px solid var(--ui-dark-2)', borderRadius: '10px', padding: '4px', maxHeight: '140px', overflowY: 'auto' },
  });

  const emojiBox = createEl('div', {
    style: { display: 'none', flexWrap: 'wrap', gap: '4px', padding: '6px', background: '#1e1e20', border: '1px solid var(--ui-dark-2)', borderRadius: '10px' },
  });

  const populateEmojis = () => {
    emojiBox.replaceChildren();
    QUICK_EMOJIS.forEach((em) => {
      emojiBox.append(
        createEl(
          'button',
          {
            type: 'button',
            style: { background: 'none', border: '0', cursor: 'pointer', fontSize: '16px', padding: '3px 5px', borderRadius: '6px' },
            onClick: () => {
              textarea.value += em;
              textarea.focus();
            },
          },
          em,
        ),
      );
    });
    customEmojis.forEach((ce) => {
      const btn = createEl('button', {
        type: 'button',
        title: `:${ce.name}:`,
        style: { background: 'none', border: '0', cursor: 'pointer', padding: '3px 5px', borderRadius: '6px', display: 'grid', placeItems: 'center' },
        onClick: () => {
          textarea.value += ` :${ce.name}: `;
          textarea.focus();
        },
      });
      btn.append(createEl('img', { src: ce.src, alt: ce.name, style: { width: '18px', height: '18px' } }));
      emojiBox.append(btn);
    });
  };

  const emojiBtn = createEl(
    'button',
    {
      type: 'button',
      'aria-label': 'Insert emoji',
      style: { background: 'none', border: '0', color: 'var(--ui-text-2)', cursor: 'pointer', fontSize: '15px', padding: '2px 5px' },
      onClick: () => {
        populateEmojis();
        emojiBox.style.display = emojiBox.style.display === 'none' ? 'flex' : 'none';
      },
    },
    '☺',
  );

  const counter = createEl('span', { style: { color: 'var(--ui-text-2)', fontSize: '11px' } }, 'Saved locally');

  textarea.addEventListener('input', () => {
    const len = textarea.value.length;
    counter.textContent = len >= COMMENTS_CFG.counterFrom ? `${len}/${COMMENTS_CFG.maxLength}` : 'Saved locally';
    const match = textarea.value.slice(0, textarea.selectionStart).match(/@([a-zA-Z0-9 -]*)$/);
    if (!match) {
      mentionBox.style.display = 'none';
      return;
    }
    const q = match[1].toLowerCase();
    const hits = MENTION_LIST.filter((p) => p.name.toLowerCase().startsWith(q));
    if (!hits.length) {
      mentionBox.style.display = 'none';
      return;
    }
    mentionBox.replaceChildren(
      ...hits.map((p) =>
        createEl(
          'button',
          {
            type: 'button',
            style: { width: '100%', display: 'flex', alignItems: 'center', gap: '8px', background: 'none', border: '0', color: 'var(--on-dark)', padding: '5px 8px', borderRadius: '6px', cursor: 'pointer', textAlign: 'left', fontSize: '12px' },
            onClick: () => {
              const pos = textarea.selectionStart;
              const before = textarea.value.slice(0, pos).replace(/@([a-zA-Z0-9 -]*)$/, `@${p.name} `);
              textarea.value = before + textarea.value.slice(pos);
              mentionBox.style.display = 'none';
              textarea.focus();
            },
          },
          createEl('span', { style: { width: '8px', height: '8px', borderRadius: '50%', background: p.color, flex: 'none' } }),
          createEl('b', { style: { fontWeight: '500' } }, p.name),
          createEl('small', { style: { color: 'var(--ui-text-2)', marginLeft: 'auto' } }, p.role),
        ),
      ),
    );
    mentionBox.style.display = 'block';
  });

  const form = createEl(
    'form',
    { style: { display: 'grid', gap: '8px' } },
    createEl(
      'div',
      { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' } },
      createEl(
        'span',
        { style: { display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: '500' } },
        createBlobEl(id.name, { look: agentLook(id.name) }),
        id.name,
      ),
      createEl('button', { type: 'button', 'data-close': true, style: { background: 'none', border: '0', color: 'var(--ui-text-2)', cursor: 'pointer', fontSize: '16px', lineHeight: '1' } }, '×'),
    ),
    idFields,
    textarea,
    mentionBox,
    emojiBox,
    createEl(
      'div',
      { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' } },
      createEl('span', { style: { display: 'flex', alignItems: 'center', gap: '6px' } }, emojiBtn, toggleIdBtn, counter),
      createEl('button', { type: 'submit', style: { background: 'var(--accent)', color: '#fff', border: '0', borderRadius: '8px', padding: '6px 12px', fontWeight: '500', fontSize: '12px', cursor: 'pointer' } }, 'Post'),
    ),
  );

  const el = createEl(
    'div',
    {
      class: 'cm-composer cm-ui',
      role: 'dialog',
      'aria-label': 'Leave a comment',
      style: {
        position: 'fixed',
        zIndex: '220',
        left: `${left}px`,
        top: `${top}px`,
        width: '310px',
        background: 'var(--ui-dark)',
        color: 'var(--on-dark)',
        border: '1px solid var(--ui-dark-2)',
        borderRadius: '16px',
        padding: '14px',
        boxShadow: '0 16px 40px rgba(0,0,0,.3)',
      },
    },
    form,
  );
  // Size inline avatar neatly
  const headBlob = form.querySelector<HTMLElement>('.cm-blob');
  if (headBlob) {
    headBlob.style.width = '20px';
    headBlob.style.height = '20px';
  }

  document.body.append(el);
  activeComposer = el;
  gsap.fromTo(el, { autoAlpha: 0, scale: POP_SCALE, y: 6 }, { autoAlpha: 1, scale: 1, y: 0, duration: DUR.base, ease: EASE.pop });
  textarea.focus();

  el.querySelector('[data-close]')?.addEventListener('click', closeComposer);
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const fd = new FormData(form);
    const name = String(fd.get('name') || id.name).trim() || id.name;
    const email = String(fd.get('email') || '').trim();
    const text = String(fd.get('text') || '').trim();
    if (!text) return;
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showToast('<span>Please enter a valid email address</span>', 2800);
      return;
    }
    const nextId: Identity = { name, email, color: colorFor(name) };
    saveIdentity(nextId);

    const all = loadComments();
    all.push({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      page: currentPath(),
      xPct,
      yPx,
      anchor,
      ax,
      ay,
      name: nextId.name,
      email: nextId.email,
      color: nextId.color,
      text,
      createdAt: Date.now(),
      replies: [],
    });
    saveComments(all);
    trackEvent('comment_posted', { page: currentPath(), anchor: anchor ?? 'page' });
    closeComposer();
    setTool('pointer');
    renderPageComments();
    showToast('<span>Comment pinned locally</span>', 2800);

    // If an agent is @mentioned, summon their cursor to wave at the comment!
    for (const agent of AGENTS) {
      if (new RegExp(`@${agent.name}\\b`, 'i').test(text)) {
        const lines = AGENT_REPLIES[agent.name] || ['On it!'];
        const line = lines[Math.floor(Math.random() * lines.length)];
        summonAgentCursor(agent.name, Math.min(innerWidth - 180, clientX + 12), Math.max(60, clientY), line);
        break;
      }
    }
  });
}

export function togglePanel(force?: boolean): void {
  const panel = ensurePanel();
  panelOpen = force ?? !panelOpen;
  if (panelOpen) {
    renderPageComments();
    gsap.to(panel, { autoAlpha: 1, x: '0%', duration: 0.34, ease: EASE.out });
  } else {
    gsap.to(panel, { autoAlpha: 0, x: '100%', duration: 0.24, ease: EASE.in });
  }
}

export function setTool(tool: 'pointer' | 'comment'): void {
  commenting = tool === 'comment';
  setDockTool(tool);
  const overlay = ensureOverlay();
  document.documentElement.classList.toggle('is-commenting', commenting);
  if (commenting) {
    hideToast();
    gsap.to(overlay, { autoAlpha: 1, duration: DUR.fast, ease: EASE.out });
    showToast('<span>Click anywhere to leave a comment · <kbd>Esc</kbd> to exit</span>', 0);
  } else {
    closeComposer();
    gsap.to(overlay, { autoAlpha: 0, duration: DUR.fast, ease: EASE.in });
    hideToast();
  }
}

export function initComments(onScrollTo: (y: number) => void): void {
  scrollToY = onScrollTo;
  ensureOverlay();
  ensurePanel();
  ensureToast();

  setDockToolCallbacks(setTool, () => togglePanel());
  renderPageComments();

  if (initialized) return;
  initialized = true;

  try {
    bc = new BroadcastChannel('pf-comments');
    bc.addEventListener('message', () => renderPageComments());
  } catch {
    /* ignore */
  }
  addEventListener('storage', (ev) => {
    if (ev.key === STORAGE_KEY) renderPageComments();
  });

  const overlay = ensureOverlay();
  overlay.addEventListener('click', (event) => {
    if (!commenting) return;
    openComposer(event.clientX, event.clientY);
  });

  ensurePanel().querySelector('.cm-panel__close')?.addEventListener('click', () => togglePanel(false));
  addEventListener('resize', () => {
    if (document.querySelector('#comment-layer .cm-pin')) renderPageComments();
  });

  document.addEventListener('keydown', (event) => {
    const target = event.target as HTMLElement | null;
    const editing = Boolean(target?.closest('input, textarea, select, [contenteditable="true"]'));
    if (event.key === 'Escape') {
      if (activeComposer) closeComposer();
      else if (commenting) setTool('pointer');
      else if (panelOpen) togglePanel(false);
      return;
    }
    if (event.metaKey || event.ctrlKey || event.altKey || editing) return;
    if (event.key.toLowerCase() === 'c') setTool(commenting ? 'pointer' : 'comment');
    else if (event.key.toLowerCase() === 'v') setTool('pointer');
  });
}
