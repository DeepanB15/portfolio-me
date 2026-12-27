import { gsap, CustomEase } from './motion';

export interface AgentDef {
  name: string;
  color: string;
  job: string;
  avatar?: string;
  face: { shape: number; hue: number };
}

export interface AgentGait {
  curve?: number;
  ease: string;
  pace?: number;
  swerve?: number;
  flinch?: boolean;
  overshoot?: number;
  distracted?: boolean;
  straight?: boolean;
  snap?: number;
  adjust?: boolean;
  approach?: boolean;
}

export interface BlobLook {
  hue?: number;
  tone?: number;
  contrast?: boolean;
  normalize?: boolean;
  background?: false | 'circle' | 'square' | 'squircle';
  palette?: Partial<{ bg: string; head: string; eye: string }>;
  traits?: Record<string, number | number[]>;
  size?: number;
  title?: string;
}

export const AGENTS: AgentDef[] = [
  { name: 'Miles Morales', color: 'var(--agent-cyan)', job: 'Copy', avatar: '/me/agents/miles-morales.webp', face: { shape: 0.82, hue: 235 } },
  { name: 'Spider-Gwen', color: 'var(--agent-pink)', job: 'Front-end', avatar: '/me/agents/spider-gwen.webp', face: { shape: 0.93, hue: 345 } },
  { name: 'Peter Parker', color: 'var(--agent-purple)', job: 'Motion', avatar: '/me/agents/peter-parker.webp', face: { shape: 0.965, hue: 298 } },
  { name: 'Spider-Man India', color: 'var(--agent-orange)', job: 'Data', avatar: '/me/agents/spider-man-india.webp', face: { shape: 0.99, hue: 34 } },
  { name: 'Spider-Man Noir', color: 'var(--agent-slate)', job: 'Design system', avatar: '/me/agents/spider-man-noir.webp', face: { shape: 0.54, hue: 264 } },
  { name: 'Spider-Punk', color: 'var(--agent-amber)', job: 'Quality', avatar: '/me/agents/spider-punk.webp', face: { shape: 0.1, hue: 69 } },
  { name: 'Spider-Man 2099', color: 'var(--agent-green)', job: 'Assets', avatar: '/me/agents/spider-man-2099.webp', face: { shape: 0.89, hue: 152 } },
];

export const agentInfo = (name: string): AgentDef | null =>
  AGENTS.find((a) => a.name === name) || null;

export const agentLook = (name: string): BlobLook => {
  const face = agentInfo(name)?.face;
  return face ? { hue: face.hue, traits: { shape: face.shape } } : {};
};

CustomEase.create(
  'gait.sneak',
  'M0,0 C0.22,0 0.3,0.14 0.4,0.22 C0.48,0.28 0.54,0.29 0.6,0.3 C0.74,0.34 0.8,0.92 1,1',
);

const GAITS: Record<string, AgentGait> = {
  'Peter Parker': { curve: 0.8, ease: 'sine.inOut', pace: 0.75 },
  'Spider-Man India': { curve: 1.6, ease: 'gait.sneak', swerve: 0.25, flinch: true },
  'Miles Morales': { curve: 1.8, ease: 'power1.inOut', overshoot: 0.1, distracted: true },
  'Spider-Man 2099': { straight: true, ease: 'back.out(1.7)', pace: 1.7 },
  'Spider-Man Noir': { straight: true, ease: 'expo.out', snap: 8 },
  'Spider-Gwen': { curve: 0.8, ease: 'power3.out', adjust: true },
  'Spider-Punk': { curve: 1.3, ease: 'sine.inOut', pace: 0.8, approach: true },
};

export function getGait(who: string | AgentGait | { name?: string; a?: { name?: string } } | null | undefined): AgentGait | null {
  if (!who) return null;
  if (typeof who === 'string') return GAITS[who] || null;
  if ('ease' in who && who.ease) return who as AgentGait;
  const name = 'name' in who ? who.name : undefined;
  const nested = 'a' in who ? who.a?.name : undefined;
  return GAITS[name ?? nested ?? ''] || null;
}

export function applyGait(
  who: string | AgentGait | { name?: string; a?: { name?: string } } | null | undefined,
  vars: gsap.TweenVars,
  opts: { from?: { x: number; y: number } | null; k?: number } = {},
): gsap.TweenVars {
  const gait = getGait(who);
  if (!gait) return vars;
  const { from = null, k = 1 } = opts;
  const out: gsap.TweenVars = { ...vars, ease: gait.ease };
  const mp = vars.motionPath as { path: Array<{ x: number; y: number }>; curviness?: number } | undefined;
  const pts: Array<{ x: number; y: number }> | null = mp
    ? [...mp.path]
    : typeof vars.x === 'number' && typeof vars.y === 'number'
      ? [{ x: vars.x, y: vars.y }]
      : null;

  if (!pts || !pts.length) return out;
  const end = pts[pts.length - 1];

  if (gait.straight) {
    delete out.motionPath;
    const step = (gait.snap ?? 0) * k;
    const snap = (v: number) => (step ? Math.round(v / step) * step : v);
    out.x = snap(end.x);
    out.y = snap(end.y);
    return out;
  }

  const prev = pts.length > 1 ? pts[pts.length - 2] : from;
  if (prev) {
    const dx = end.x - prev.x;
    const dy = end.y - prev.y;
    if (Math.hypot(dx, dy) < 0.5) {
      delete out.motionPath;
      out.x = end.x;
      out.y = end.y;
      return out;
    }
    if (gait.swerve) {
      pts.splice(-1, 0, {
        x: prev.x + dx * 0.55 + dy * gait.swerve,
        y: prev.y + dy * 0.55 - dx * gait.swerve,
      });
    }
    if (gait.overshoot) {
      pts.splice(-1, 0, {
        x: end.x + dx * gait.overshoot,
        y: end.y + dy * gait.overshoot,
      });
    }
  }

  if (pts.length > 1) {
    delete out.x;
    delete out.y;
    out.motionPath = {
      ...mp,
      path: pts,
      curviness: (mp?.curviness ?? 1) * (gait.curve ?? 1),
    };
  }
  return out;
}

// --- Exact OKLCH color math + WCAG contrast clamping ---

interface Oklch {
  l: number;
  c: number;
  h: number;
}

function oklchToLinearRgb({ l, c, h }: Oklch): [number, number, number] {
  const rad = (h * Math.PI) / 180;
  const a = c * Math.cos(rad);
  const b = c * Math.sin(rad);
  const lp = l + 0.3963377774 * a + 0.2158037573 * b;
  const mp = l - 0.1055613458 * a - 0.0638541728 * b;
  const sp = l - 0.0894841775 * a - 1.291485548 * b;
  const l3 = lp * lp * lp;
  const m3 = mp * mp * mp;
  const s3 = sp * sp * sp;
  return [
    4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3,
    -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3,
    -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3,
  ];
}

const inGamut = (rgb: [number, number, number]) => rgb.every((v) => v >= -1e-4 && v <= 1.0001);

function clampLinearRgb(col: Oklch): [number, number, number] {
  let rgb = oklchToLinearRgb(col);
  if (!inGamut(rgb)) {
    let lo = 0;
    let hi = col.c;
    for (let i = 0; i < 12; i++) {
      const mid = (lo + hi) / 2;
      if (inGamut(oklchToLinearRgb({ ...col, c: mid }))) lo = mid;
      else hi = mid;
    }
    rgb = oklchToLinearRgb({ ...col, c: lo });
  }
  return [
    Math.min(1, Math.max(0, rgb[0])),
    Math.min(1, Math.max(0, rgb[1])),
    Math.min(1, Math.max(0, rgb[2])),
  ];
}

function luminance(col: Oklch): number {
  const [r, g, b] = clampLinearRgb(col);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(a: Oklch, b: Oklch): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

function ensureContrast(fg: Oklch, bg: Oklch, min: number): Oklch {
  if (contrastRatio(fg, bg) >= min) return fg;
  const dir = fg.l >= bg.l ? 1 : -1;
  for (const d of [dir, -dir]) {
    const cur = { ...fg };
    for (let i = 0; i < 60; i++) {
      cur.l = Math.min(1, Math.max(0, cur.l + d * 0.02));
      if (contrastRatio(cur, bg) >= min) return cur;
      if (cur.l === 0 || cur.l === 1) break;
    }
  }
  const dark: Oklch = { ...fg, l: 0, c: 0 };
  const light: Oklch = { ...fg, l: 1, c: 0 };
  return contrastRatio(dark, bg) >= contrastRatio(light, bg) ? dark : light;
}

function oklchToHex(col: Oklch): string {
  return (
    '#' +
    clampLinearRgb(col)
      .map((v) => {
        const s = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
        return Math.round(s * 255).toString(16).padStart(2, '0');
      })
      .join('')
  );
}

const TONE_TABLE: Array<[number, { l: number; c: number }]> = [
  [0.2, { l: 0.86, c: 0.085 }],
  [0.36, { l: 0.9, c: 0.028 }],
  [0.62, { l: 0.73, c: 0.135 }],
  [0.8, { l: 0.62, c: 0.165 }],
  [0.93, { l: 0.87, c: 0.16 }],
  [1, { l: 0.34, c: 0.035 }],
];

const DARK_REF: Oklch = { l: 0.145, c: 0, h: 0 };

function makePalette(hue: number, enforce = true, tone = 0): { bg: string; head: string; eye: string } {
  const entry = TONE_TABLE.find(([max]) => tone < max)?.[1] ?? TONE_TABLE[0][1];
  const head = ensureContrast({ l: entry.l, c: entry.c, h: hue }, DARK_REF, 1.5);
  const pal: Record<'bg' | 'head' | 'eye', Oklch> = {
    bg: { l: 0.965, c: 0.01, h: hue },
    head,
    eye: head.l >= 0.5 ? { l: 0.17, c: 0.02, h: hue } : { l: 0.97, c: 0.012, h: hue },
  };
  if (enforce) {
    pal.head = ensureContrast(pal.head, pal.bg, 1.25);
    pal.eye = ensureContrast(pal.eye, pal.head, 4.5);
  }
  return {
    bg: oklchToHex(pal.bg),
    head: oklchToHex(pal.head),
    eye: oklchToHex(pal.eye),
  };
}

// --- Deterministic hash RNG ---

const enc = new TextEncoder();

function mixBytes(seed: number, bytes: Uint8Array): number {
  let h = seed;
  for (let i = 0; i < bytes.length; i++) {
    h = Math.imul(h ^ bytes[i], 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return h;
}

function fmix(h: number): number {
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

function hashKey(str: string, normalize = true): number {
  const s = normalize ? str.normalize('NFC').trim().toLowerCase() : str;
  return mixBytes(1779033703 ^ s.length, enc.encode(s));
}

function hashFloat(seed: number, trait: string): number {
  return fmix(mixBytes(mixBytes(seed, Uint8Array.of(255)), enc.encode(trait))) / 4294967296;
}

interface TraitRng {
  (key: string): number;
  num: (key: string, min: number, max: number) => number;
  int: (key: string, min: number, max: number) => number;
  pick: <T>(key: string, list: T[]) => T;
  bool: (key: string, p?: number) => boolean;
  jitter: (key: string, amp: number) => number;
}

function makeRng(name: string, normalize = true, overrides?: Record<string, number | number[]>): TraitRng {
  const seed = hashKey(name, normalize);
  const fn = ((key: string) => {
    const ov = overrides?.[key];
    const v = Array.isArray(ov) ? ov[Math.floor(hashFloat(seed, key) * ov.length)] : ov;
    return v === undefined ? hashFloat(seed, key) : v > 0 ? (v < 1 ? v : 0.999999) : 0;
  }) as TraitRng;
  fn.num = (k, lo, hi) => lo + fn(k) * (hi - lo);
  fn.int = (k, lo, hi) => lo + Math.floor(fn(k) * (hi - lo + 1));
  fn.pick = (k, list) => list[Math.floor(fn(k) * list.length)];
  fn.bool = (k, p = 0.5) => fn(k) < p;
  fn.jitter = (k, amp) => (fn(k) * 2 - 1) * amp;
  return fn;
}

// --- SVG Path builders ---

const fmt = (n: number): string => {
  const v = Math.round(n * 100) / 100;
  return Object.is(v, -0) ? '0' : String(v);
};

function squirclePath({
  cx,
  cy,
  rx,
  ry,
  n = 4,
  rot = 0,
}: {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  n?: number;
  rot?: number;
}): string {
  const k = Math.min(1, (8 * 2 ** (-1 / n) - 4) / 3);
  const kx = rx * k;
  const ky = ry * k;
  const pts: Array<[number, number]> = [
    [rx, 0], [rx, ky], [kx, ry], [0, ry],
    [-kx, ry], [-rx, ky], [-rx, 0], [-rx, -ky],
    [-kx, -ry], [0, -ry], [kx, -ry], [rx, -ky], [rx, 0],
  ];
  const rad = (rot * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const p = (i: number) => {
    const [x, y] = pts[i];
    return `${fmt(cx + x * cos - y * sin)} ${fmt(cy + x * sin + y * cos)}`;
  };
  let d = `M${p(0)}`;
  for (let i = 1; i < 13; i += 3) d += `C${p(i)} ${p(i + 1)} ${p(i + 2)}`;
  return `${d}Z`;
}

function organicPath(cx: number, cy: number, rx: number, ry: number, radii: number[], rot = 0): string {
  const len = radii.length;
  const rad = (rot * Math.PI) / 180;
  const pts: Array<[number, number]> = radii.map((r, i) => {
    const a = rad + (2 * Math.PI * i) / len;
    return [cx + rx * r * Math.cos(a), cy + ry * r * Math.sin(a)];
  });
  const at = (i: number) => pts[((i % len) + len) % len];
  let d = `M${fmt(at(0)[0])} ${fmt(at(0)[1])}`;
  for (let i = 0; i < len; i++) {
    const [x0, y0] = at(i - 1);
    const [x1, y1] = at(i);
    const [x2, y2] = at(i + 1);
    const [x3, y3] = at(i + 2);
    d += `C${fmt(x1 + (x2 - x0) / 6)} ${fmt(y1 + (y2 - y0) / 6)} ${fmt(x2 - (x3 - x1) / 6)} ${fmt(y2 - (y3 - y1) / 6)} ${fmt(x2)} ${fmt(y2)}`;
  }
  return `${d}Z`;
}

function polyPath({
  cx,
  cy,
  rx,
  ry,
  sides = 6,
  round = 0.3,
  rot = 0,
}: {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  sides?: number;
  round?: number;
  rot?: number;
}): string {
  const s = round > 0 ? (round < 1 ? round / 2 : 0.5) : 0;
  const rad = (rot * Math.PI) / 180 - Math.PI / 2;
  const pts: Array<[number, number]> = Array.from({ length: sides }, (_, i) => {
    const a = rad + (2 * Math.PI * i) / sides;
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
  });
  const at = (i: number) => pts[((i % sides) + sides) % sides];
  const lerp = (a: number, b: number) => {
    const [x1, y1] = at(a);
    const [x2, y2] = at(b);
    return `${fmt(x1 + (x2 - x1) * s)} ${fmt(y1 + (y2 - y1) * s)}`;
  };
  let d = `M${lerp(0, -1)}`;
  for (let i = 0; i < sides; i++) {
    const [x, y] = at(i);
    d += `Q${fmt(x)} ${fmt(y)} ${lerp(i, i + 1)}`;
    if (s < 0.5) d += `L${lerp(i + 1, i)}`;
  }
  return `${d}Z`;
}

function capsuleRectPath(cx: number, cy: number, halfW: number, halfH: number): string {
  const x0 = fmt(cx - halfW);
  const x1 = fmt(cx + halfW);
  return `M${x0} ${fmt(cy - halfH)}H${x1}V${fmt(cy + halfH)}H${x0}Z`;
}

function dropletTipPath(cx: number, cy: number, rx: number, ry: number, tip: number): string {
  const k = Math.max(1.05, tip);
  const hw = rx * Math.sqrt(1 - 1 / (k * k));
  const y0 = cy - ry / k;
  const yTip = cy - k * ry;
  const lw = hw * 0.14;
  const yMid = y0 + 0.86 * (yTip - y0);
  return `M${fmt(cx - hw)} ${fmt(y0)}L${fmt(cx - lw)} ${fmt(yMid)}Q${fmt(cx)} ${fmt(yTip)} ${fmt(cx + lw)} ${fmt(yMid)}L${fmt(cx + hw)} ${fmt(y0)}Z`;
}

interface BodyGeom {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  n: number;
  rot: number;
  radii: number[];
  sides?: number;
  round?: number;
}

interface FaceBox {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}

interface ShapeDef {
  name: string;
  core: number;
  body?: (t: TraitRng, b: BodyGeom) => void;
  face?: (b: BodyGeom) => FaceBox;
  decorate?: (t: TraitRng, b: BodyGeom, dec: { petals: Array<{ cx: number; cy: number; r: number }>; extra: string[] }) => void;
  path?: (b: BodyGeom) => string;
}

const scaleFace = (factor: number) => (b: BodyGeom): FaceBox => ({
  cx: b.cx,
  cy: b.cy,
  rx: b.rx * factor,
  ry: b.ry * factor,
});

const organicFace = (b: BodyGeom): FaceBox => scaleFace(Math.min(...b.radii) * 0.95)(b);

const SHAPES: Array<[ShapeDef, number]> = [
  [{ name: 'round', core: 1 }, 0.22],
  [
    {
      name: 'organic',
      core: 0.98,
      path: (b) => organicPath(b.cx, b.cy, b.rx, b.ry, b.radii, b.rot),
      face: organicFace,
    },
    0.48,
  ],
  [
    {
      name: 'boxy',
      core: 0.86,
      body: (t, b) => {
        b.n = t.num('body.n', 3.4, 6);
        b.rot = t.num('body.rot', -20, 20);
      },
    },
    0.6,
  ],
  [
    {
      name: 'capsule',
      core: 1.02,
      body: (t, b) => {
        b.ry *= t.num('capsule.squat', 0.55, 0.68);
      },
      face: scaleFace(0.94),
      decorate: (_t, b, dec) => {
        for (const s of [-1, 1]) {
          dec.petals.push({ cx: b.cx + s * (b.rx - b.ry), cy: b.cy, r: b.ry });
        }
      },
      path: (b) => capsuleRectPath(b.cx, b.cy, b.rx - b.ry, b.ry),
    },
    0.7,
  ],
  [
    {
      name: 'nub',
      core: 0.88,
      decorate: (t, b, dec) => {
        const count = t.int('nub.n', 1, 2);
        for (let i = 0; i < count; i++) {
          const a = t.num(`nub.a${i}`, 0, 2 * Math.PI);
          dec.petals.push({
            cx: b.cx + Math.cos(a) * b.rx * 0.88,
            cy: b.cy + Math.sin(a) * b.rx * 0.88,
            r: b.rx * t.num(`nub.r${i}`, 0.24, 0.4),
          });
        }
      },
    },
    0.79,
  ],
  [
    {
      name: 'cloud',
      core: 0.78,
      face: organicFace,
      path: (b) => organicPath(b.cx, b.cy, b.rx, b.ry, b.radii, b.rot),
      decorate: (t, b, dec) => {
        const count = t.int('cloud.n', 4, 6);
        for (let i = 0; i < count; i++) {
          const a = Math.PI + (Math.PI * (i + 0.5)) / count;
          dec.petals.push({
            cx: b.cx + Math.cos(a) * b.rx * 0.8,
            cy: b.cy + Math.sin(a) * b.rx * 0.5,
            r: b.rx * t.num(`cloud.r${i}`, 0.44, 0.62),
          });
        }
      },
    },
    0.86,
  ],
  [
    {
      name: 'droplet',
      core: 0.78,
      body: (_t, b) => {
        b.cy += 0.22 * b.ry;
        b.n = 2;
      },
      face: (b) => ({ cx: b.cx, cy: b.cy + b.ry * 0.05, rx: b.rx * 0.88, ry: b.ry * 0.88 }),
      decorate: (t, b, dec) => {
        dec.extra.push(dropletTipPath(b.cx, b.cy, b.rx, b.ry, t.num('droplet.tip', 1.4, 1.65)));
      },
    },
    0.915,
  ],
  [
    {
      name: 'hexagon',
      core: 1.05,
      path: polyPath,
      face: scaleFace(0.84),
      body: (t, b) => {
        b.sides = 6;
        b.rot = t.num('body.rot', -12, 12);
        b.round = t.num('poly.round', 0.24, 0.5);
      },
    },
    0.95,
  ],
  [
    {
      name: 'sun',
      core: 0.7,
      decorate: (t, b, dec) => {
        const count = t.int('sun.n', 6, 9);
        const dist = b.rx * t.num('sun.dist', 1, 1.08);
        const r = b.rx * t.num('sun.r', 0.2, 0.26);
        const rot = t.num('sun.rot', 0, 2 * Math.PI);
        for (let i = 0; i < count; i++) {
          const a = rot + (2 * Math.PI * i) / count;
          dec.petals.push({ cx: b.cx + Math.cos(a) * dist, cy: b.cy + Math.sin(a) * dist, r });
        }
      },
    },
    0.98,
  ],
  [
    {
      name: 'triangle',
      core: 1.15,
      path: polyPath,
      body: (t, b) => {
        b.sides = 3;
        b.rot = t.num('body.rot', -5, 5);
        b.round = t.num('poly.round', 0.24, 0.5);
      },
      face: (b) => ({ cx: b.cx, cy: b.cy + b.ry * 0.1, rx: b.rx * 0.54, ry: b.ry * 0.36 }),
    },
    1,
  ],
];

function layoutBlob(t: TraitRng) {
  const shape = (SHAPES.find(([, max]) => t('shape') < max) ?? SHAPES[SHAPES.length - 1])[0];
  const r = t.num('body.r', 31, 38) * shape.core;
  const body: BodyGeom = {
    cx: 50 + t.jitter('body.x', 1.5),
    cy: 50 + t.jitter('body.y', 1.5),
    rx: r,
    ry: r * t.num('body.ratio', 0.92, 1.08),
    n: t.num('body.n', 1.9, 2.5),
    rot: 0,
    radii: Array.from({ length: t.int('body.pts', 6, 8) }, (_, i) => 1 + t.jitter(`body.r${i}`, 0.16)),
  };
  shape.body?.(t, body);
  const face = shape.face?.(body) ?? body;
  const dec: { petals: Array<{ cx: number; cy: number; r: number }>; extra: string[] } = {
    petals: [],
    extra: [],
  };
  shape.decorate?.(t, body, dec);

  const rx0 = body.rx;
  const eRx = t.num('eye.rx', 0.075, 0.105) * rx0;
  const ratio = t.num('eye.ratio', 1.9, 3.2);
  const scale = t.num('eye.scale', 0.78, 1.24);
  const stretch = t.num('eye.stretch', 0.85, 1.18);
  const gap = t.num('eye.gap', 0.1, 0.24) * rx0;
  const maxW = eRx * Math.max(1, scale);
  const maxH = eRx * ratio * Math.max(1, scale * stretch);
  const sep = maxW + rx0 * 0.03 + gap;
  const gx = t.jitter('gaze.x', 0.09) * face.rx;
  const gy = t.num('gaze.y', -0.2, 0.08) * face.ry;
  const dy = t.jitter('eye.dy', 0.04) * face.ry;
  const diag = Math.hypot(maxW, maxH);
  const bound = Math.hypot(
    (Math.abs(gx) + sep + diag) / face.rx,
    (Math.abs(gy) + Math.abs(dy) + diag) / face.ry,
  );
  const k = bound > 0.9 ? 0.9 / bound : 1;
  const v = eRx * k;
  const y = v * ratio;
  const d = sep * k;
  const maxLean = Math.min(12, (Math.asin(Math.max(0, Math.min(1, gap / maxH))) * 180) / Math.PI);
  const lean1 = t.num('eye.lean', -1, 1) * maxLean;
  const lean2 = Math.max(-12, Math.min(12, lean1 + t.jitter('eye.lean2', 3.5)));
  const cx = face.cx + gx * k;
  const cy = face.cy + gy * k;
  const eyeN = t.num('eye.n', 3.5, 6);

  return {
    draw: shape.path,
    body,
    petals: dec.petals,
    extra: dec.extra,
    eyes: [
      { cx: cx - d, cy, rx: v, ry: y, n: eyeN, rot: lean1 },
      { cx: cx + d, cy: cy + dy * k, rx: v * scale, ry: y * scale * stretch, n: eyeN, rot: lean2 },
    ],
  };
}

function renderBlobInner(
  layout: ReturnType<typeof layoutBlob>,
  palette: { head: string; eye: string },
  animated: boolean,
): string {
  const head =
    `<g fill="${palette.head}">` +
    layout.petals.map((p) => `<circle cx="${fmt(p.cx)}" cy="${fmt(p.cy)}" r="${fmt(p.r)}"/>`).join('') +
    layout.extra.map((d) => `<path d="${d}"/>`).join('') +
    `<path d="${layout.draw ? layout.draw(layout.body) : squirclePath(layout.body)}"/></g>`;
  const eyes =
    `<g fill="${palette.eye}"${animated ? ' class="mo-eyes"' : ''}>` +
    layout.eyes
      .map((e, i) => {
        const p = `<path d="${squirclePath(e)}"/>`;
        return animated
          ? `<g class="mo-eye" style="--mo-wrap:${i ? 1 : -1};--mo-lean:${fmt(e.rot)};transform-origin:${fmt(e.cx)}px ${fmt(e.cy)}px">${p}</g>`
          : p;
      })
      .join('') +
    '</g>';
  return animated ? `<g class="mo-breathe"><g class="mo-bob">${head}${eyes}</g></g>` : head + eyes;
}

function motionVarsFor(t: TraitRng): Record<string, string> {
  const blink = Math.round(t.num('motion.blink', 3500, 6500));
  const saccade = Math.round(t.num('motion.saccade', 4200, 7600));
  const lx = Math.round(t.num('motion.lookX', 1, 2.2) * 100) / 100;
  const ly = Math.round(t.num('motion.lookY', 0.8, 1.7) * 100) / 100;
  return {
    '--mo-phase': `${-Math.round(t.num('motion.phase', 0, 2800))}ms`,
    '--mo-bob-phase': `${-Math.round(t.num('motion.bob', 0, 3400))}ms`,
    '--mo-blink': `${blink}ms`,
    '--mo-blink-phase': `${-Math.round(t.num('motion.blinkPhase', 0, blink))}ms`,
    '--mo-look-x': String(lx * (t.bool('motion.lookXFlip') ? -1 : 1)),
    '--mo-look-mx': String(lx),
    '--mo-look-y': String(ly * (t.bool('motion.lookYFlip') ? -1 : 1)),
    '--mo-look-my': String(ly),
    '--mo-saccade': `${saccade}ms`,
    '--mo-saccade-phase': `${-Math.round(t.num('motion.saccadePhase', 0, saccade))}ms`,
  };
}

function buildBgPath(look: BlobLook, bgColor: string): { d: string; fill: string } | null {
  if (look.background === false || look.background === undefined) return null;
  const d =
    look.background === 'square'
      ? 'M0 0H100V100H0Z'
      : squirclePath({ cx: 50, cy: 50, rx: 50, ry: 50, n: look.background === 'circle' ? 2 : 6 });
  return { d, fill: bgColor };
}

const escXml = (s: string) =>
  s.replace(/[&<>]/g, (ch) => (ch === '&' ? '&amp;' : ch === '<' ? '&lt;' : '&gt;'));

export function createBlobSvgString(name: string, look: BlobLook = {}): string {
  const t = makeRng(name, look.normalize ?? true, look.traits);
  const palette = {
    ...makePalette(look.hue ?? t.num('hue', 0, 360), look.contrast ?? true, look.tone ?? t('tone')),
    ...look.palette,
  };
  const layout = layoutBlob(t);
  const bg = buildBgPath(look, palette.bg);
  const sizeAttr = look.size ? ` width="${look.size}" height="${look.size}"` : '';
  const title = look.title ? `<title>${escXml(look.title)}</title>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"${sizeAttr}>${title}${bg ? `<path d="${bg.d}" fill="${bg.fill}"/>` : ''}${renderBlobInner(layout, palette, false)}</svg>`;
}

export function createBlobDataUri(name: string, look: BlobLook = {}): string {
  const avatar = agentInfo(name)?.avatar;
  if (avatar) return avatar;
  return (
    'data:image/svg+xml,' +
    createBlobSvgString(name, look)
      .replace(/"/g, "'")
      .replace(/[%#<>{}|\\^[\]`]/g, (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`)
      .replace(/\s+/g, ' ')
  );
}

const SVG_NS = 'http://www.w3.org/2000/svg';

export function createBlobEl(
  name: string,
  opts: { animate?: boolean | 'hover' | 'always'; cls?: string; look?: BlobLook } = {},
): HTMLImageElement | SVGSVGElement {
  const { animate = false, cls = '', look = {} } = opts;
  const avatar = agentInfo(name)?.avatar;
  if (avatar) {
    const img = document.createElement('img');
    img.className = `cm-blob cm-blob--img ${cls}`.trim();
    img.src = avatar;
    img.alt = '';
    img.decoding = 'async';
    img.draggable = false;
    return img;
  }
  if (!animate) {
    const img = document.createElement('img');
    img.className = `cm-blob ${cls}`.trim();
    img.src = createBlobDataUri(name, look);
    img.alt = '';
    img.decoding = 'async';
    return img;
  }
  const t = makeRng(name, look.normalize ?? true, look.traits);
  const palette = {
    ...makePalette(look.hue ?? t.num('hue', 0, 360), look.contrast ?? true, look.tone ?? t('tone')),
    ...look.palette,
  };
  const layout = layoutBlob(t);
  const bg = buildBgPath(look, palette.bg);
  const vars: Record<string, string> = {
    ...motionVarsFor(t),
    '--mo-head': palette.head,
    '--mo-eye': palette.eye,
  };
  const rootCls = `mo-root${animate === 'always' ? ' mo-always' : ''}`;
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', `cm-blob ${cls}`.trim());
  svg.setAttribute(
    'style',
    Object.entries(vars)
      .map(([k, v]) => `${k}:${v}`)
      .join(';'),
  );
  svg.innerHTML =
    (bg ? `<path d="${bg.d}" fill="${bg.fill}"/>` : '') +
    `<g class="${rootCls}">${renderBlobInner(layout, palette, true)}</g>`;
  return svg;
}
