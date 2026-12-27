export type GazeTarget = Element | { x: number; y: number } | 'rest' | null;

export interface GazeHandle {
  lookAt: (target: GazeTarget) => void;
  remeasure: () => void;
  stop: () => void;
}

export interface GazeOptions {
  settle?: number;
  snap?: number;
  target?: GazeTarget;
}

const smoothstep = (t: number) => t * t * (3 - 2 * t);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const damp = (dt: number, settle = 110) => (settle <= 0 ? 1 : 1 - Math.exp(-dt / settle));

function eps(width: number, travel: number): number {
  const scaled = (width / 100) * travel;
  return scaled > 0 ? clamp(0.15 / scaled, 0.002, 0.06) : 0.06;
}

const MAX_R = 0.97;

function eyeTensor(x: number, y: number, z: number) {
  const r2 = x * x + y * y;
  if (r2 < 1e-9) return { sx: 1, sy: 1, sh: 0 };
  const zm = Math.max(0, z);
  return {
    sx: (zm * x * x + y * y) / r2,
    sy: (zm * y * y + x * x) / r2,
    sh: ((zm - 1) * x * y) / r2,
  };
}

function projectSphere(mark: { x: number; y: number }, yaw: number, pitch: number) {
  const r2 = mark.x * mark.x + mark.y * mark.y;
  const inv = r2 > 1 ? 1 / Math.sqrt(r2) : 1;
  const x0 = mark.x * inv;
  const y0 = mark.y * inv;
  const z0 = Math.sqrt(Math.max(0, 1 - x0 * x0 - y0 * y0));
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const x1 = x0 * cy + z0 * sy;
  const z1 = z0 * cy - x0 * sy;
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const y2 = y0 * cp + z1 * sp;
  const z2 = z1 * cp - y0 * sp;
  const r = Math.hypot(x1, y2);
  const clamped = z2 <= 0 || r > MAX_R;
  const s = clamped ? MAX_R / (r || 1) : 1;
  const fx = x1 * s;
  const fy = y2 * s;
  const fz = clamped ? Math.sqrt(1 - MAX_R * MAX_R) : z2;
  const t0 = eyeTensor(x0, y0, z0);
  const t1 = eyeTensor(fx, fy, fz);
  return {
    dx: fx - mark.x,
    dy: fy - mark.y,
    sx: Math.min(1, t1.sx / (t0.sx || 1)),
    sy: Math.min(1, t1.sy / (t0.sy || 1)),
    t: 4 * (t1.sh - t0.sh),
  };
}

function measureEyes(svg: Element) {
  const body = svg.querySelector<SVGGElement>('.mo-bob > g:not(.mo-eyes)');
  const eyes = [...svg.querySelectorAll<SVGGElement>('.mo-eye')];
  if (!body || !eyes.length) return null;
  try {
    const box = body.getBBox();
    const shapes = [...body.querySelectorAll<SVGGeometryElement>('path,circle')];
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    const hit = (r: number, dx: number, dy: number) =>
      shapes.some((el) =>
        el.isPointInFill(new DOMPoint(cx + (r * box.width * dx) / 2, cy + (r * box.height * dy) / 2)),
      );
    let minScale = 1;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const dx = Math.cos(a);
      const dy = Math.sin(a);
      if (hit(1, dx, dy)) continue;
      let lo = 0;
      let hi = 1;
      for (let j = 0; j < 12; j++) {
        const mid = (lo + hi) / 2;
        if (hit(mid, dx, dy)) lo = mid;
        else hi = mid;
      }
      minScale = Math.min(minScale, lo);
    }
    let maxW = 0;
    let maxH = 0;
    const centers = eyes.map((eye) => {
      const b = eye.getBBox();
      maxW = Math.max(maxW, b.width / 2);
      maxH = Math.max(maxH, b.height / 2);
      return { x: b.x + b.width / 2 - cx, y: b.y + b.height / 2 - cy };
    });
    let rx = Math.max(1, (box.width / 2) * minScale - maxW);
    let ry = Math.max(1, (box.height / 2) * minScale - maxH);
    let furthest = 0;
    for (const c of centers) furthest = Math.max(furthest, Math.hypot(c.x / rx, c.y / ry));
    if (furthest > 0.85) {
      rx *= furthest / 0.85;
      ry *= furthest / 0.85;
    }
    return {
      marks: centers.map((c) => ({ x: c.x / rx, y: c.y / ry })),
      rx,
      ry,
    };
  } catch {
    return null;
  }
}

export function attachGaze(el: Element, opts: GazeOptions = {}): GazeHandle {
  const htmlEl = el as HTMLElement | SVGElement;
  if (htmlEl.tagName === 'IMG') {
    return { lookAt() {}, remeasure() {}, stop() {} };
  }
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const settle = opts.settle ?? 110;
  const snapDist = opts.snap ?? 1.6;

  let cx = 0;
  let cy = 0;
  let radius = 1;
  let width = 1;
  let travel = 0;
  let px = -1e6;
  let py = -1e6;
  let curX = 0;
  let curY = 0;
  let lastX = 0;
  let lastY = 0;
  let hold = 0;
  let lastHold = 0;
  let lastTime = 0;
  let rafId = 0;
  let active = false;
  let dirty = false;
  let fixedPoint: { x: number; y: number } | null = null;
  let targetEl: Element | null = null;
  let rest = false;
  let holdGoal = 1;

  let eyesGroup: Element = htmlEl;
  let eyeNodes: Element[] = [];
  let marks: Array<{ x: number; y: number }> = [];
  let rx = 50;
  let ry = 50;
  let yawScale = 0;
  let pitchScale = 0;

  const measure = () => {
    const m = measureEyes(htmlEl);
    if (m) {
      marks = m.marks;
      rx = m.rx;
      ry = m.ry;
    }
  };

  const bindNodes = () => {
    eyesGroup = htmlEl.querySelector('.mo-eyes') ?? htmlEl;
    eyeNodes = [...htmlEl.querySelectorAll('.mo-eye')];
    measure();
  };

  const updateTargetEl = () => {
    if (!targetEl) return;
    const r = targetEl.getBoundingClientRect();
    fixedPoint = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };

  const remeasure = () => {
    updateTargetEl();
    const r = htmlEl.getBoundingClientRect();
    cx = r.left + r.width / 2;
    cy = r.top + r.height / 2;
    radius = Math.max(1, Math.min(r.width, r.height) / 2);
    width = Math.max(1, r.width);
    travel = parseFloat(getComputedStyle(eyesGroup).getPropertyValue('--mo-track-travel')) || 0;
    if (!marks.length) measure();
    yawScale = travel / rx;
    pitchScale = travel / ry;
  };

  const tick = (now: number) => {
    rafId = 0;
    const dt = lastTime ? Math.min(now - lastTime, 64) : 16;
    lastTime = now;
    if (!eyesGroup.isConnected) {
      bindNodes();
      remeasure();
      lastX = lastY = Infinity;
    }
    const k = damp(dt, settle);
    const dx = rest ? 0 : (fixedPoint ? fixedPoint.x : px) - cx;
    const dy = rest ? 0 : (fixedPoint ? fixedPoint.y : py) - cy;
    const dist = Math.hypot(dx, dy);
    const mag = radius > 0 ? smoothstep(Math.min(1, dist / (radius * 0.55))) : 1;
    const tx = dist > 0 ? (dx / dist) * mag : 0;
    const ty = dist > 0 ? (dy / dist) * mag : 0;
    const step = Math.hypot(tx - curX, ty - curY) > snapDist ? 1 : k;
    curX += (tx - curX) * step;
    curY += (ty - curY) * step;

    const tol = eps(width, travel);
    let keepGoing = false;
    if (Math.abs(tx - curX) <= tol && Math.abs(ty - curY) <= tol) {
      curX = tx;
      curY = ty;
    } else {
      keepGoing = true;
    }

    hold += (holdGoal - hold) * k;
    if (Math.abs(holdGoal - hold) <= 0.01) hold = holdGoal;
    else keepGoing = true;

    if (Math.abs(hold - lastHold) > 0.01) {
      lastHold = hold;
      htmlEl.style.setProperty('--mo-track-hold', hold.toFixed(3));
      keepGoing = true;
    }

    if (Math.abs(curX - lastX) > tol || Math.abs(curY - lastY) > tol) {
      lastX = curX;
      lastY = curY;
      const gStyle = (eyesGroup as HTMLElement | SVGElement).style;
      gStyle.setProperty('--mo-track-x', curX.toFixed(3));
      gStyle.setProperty('--mo-track-y', curY.toFixed(3));
      for (let i = 0; i < marks.length && i < eyeNodes.length; i++) {
        const proj = projectSphere(marks[i], curX * yawScale, curY * pitchScale);
        const idx = i + 1;
        gStyle.setProperty(`--mo-gz-dx${idx}`, (proj.dx * rx).toFixed(3));
        gStyle.setProperty(`--mo-gz-dy${idx}`, (proj.dy * ry).toFixed(3));
        gStyle.setProperty(`--mo-gz-sx${idx}`, proj.sx.toFixed(4));
        gStyle.setProperty(`--mo-gz-sy${idx}`, proj.sy.toFixed(4));
        gStyle.setProperty(`--mo-gz-t${idx}`, proj.t.toFixed(3));
      }
      keepGoing = true;
    }

    if (keepGoing || dirty) {
      dirty = false;
      rafId = requestAnimationFrame(tick);
    } else {
      lastTime = 0;
    }
  };

  const kick = () => {
    if (!active) return;
    dirty = true;
    if (!rafId) rafId = requestAnimationFrame(tick);
  };

  const onMove = (ev: PointerEvent) => {
    px = ev.clientX;
    py = ev.clientY;
    kick();
  };
  const onLeave = () => {
    px = -1e6;
    py = -1e6;
    kick();
  };
  const onLayout = () => {
    remeasure();
    kick();
  };

  const ro = new ResizeObserver(onLayout);

  const start = () => {
    if (active) return;
    active = true;
    bindNodes();
    remeasure();
    ro.observe(htmlEl);
    if (targetEl) ro.observe(targetEl);
    addEventListener('pointermove', onMove, { passive: true });
    addEventListener('pointerleave', onLeave, { passive: true });
    addEventListener('scroll', onLayout, { passive: true, capture: true });
    addEventListener('resize', onLayout, { passive: true });
    kick();
  };

  const stop = () => {
    if (!active) return;
    active = false;
    ro.disconnect();
    removeEventListener('pointermove', onMove);
    removeEventListener('pointerleave', onLeave);
    removeEventListener('scroll', onLayout, { capture: true });
    removeEventListener('resize', onLayout);
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    lastTime = 0;
    curX = curY = lastX = lastY = hold = lastHold = 0;
    const gStyle = (eyesGroup as HTMLElement | SVGElement).style;
    gStyle.removeProperty('--mo-track-x');
    gStyle.removeProperty('--mo-track-y');
    for (let i = 1; i <= eyeNodes.length; i++) {
      for (const p of ['dx', 'dy', 'sx', 'sy', 't']) {
        gStyle.removeProperty(`--mo-gz-${p}${i}`);
      }
    }
    htmlEl.style.removeProperty('--mo-track-hold');
  };

  const syncEnv = () => {
    if (finePointer.matches && !reduced.matches) start();
    else stop();
  };

  const setTarget = (t: GazeTarget) => {
    if (targetEl && active) ro.unobserve(targetEl);
    targetEl = null;
    fixedPoint = null;
    rest = t === null || t === 'rest';
    holdGoal = t === null ? 0 : 1;
    if (t && typeof t === 'object') {
      if ('getBoundingClientRect' in t) {
        targetEl = t;
        if (active) ro.observe(t);
        updateTargetEl();
      } else {
        fixedPoint = { x: t.x, y: t.y };
      }
    }
  };

  finePointer.addEventListener('change', syncEnv);
  reduced.addEventListener('change', syncEnv);
  syncEnv();
  setTarget(opts.target ?? null);

  return {
    lookAt(t: GazeTarget) {
      setTarget(t);
      kick();
    },
    remeasure: onLayout,
    stop() {
      stop();
      finePointer.removeEventListener('change', syncEnv);
      reduced.removeEventListener('change', syncEnv);
    },
  };
}
