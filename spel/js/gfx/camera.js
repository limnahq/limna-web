// Camera and gestures.
//
// The world is drawn 1:1 in art pixels and blown up by `z` device pixels per
// art pixel. At rest z is a whole number, so the pixels stay square on every
// screen; while fingers or springs are moving it may be anything.
//
// cam.x, cam.y = the world pixel (see px.js iso()) in the middle of the canvas.

import { iso, unIso } from './px.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Tiles the middle of the screen may rest on. Keeps the empty corners of the diamond out of sight. */
const REST = { x0: 5, y0: 5, x1: 51.5, y1: 44.5 };

export function createCamera(bounds, { reduced = false } = {}) {
  const cam = {
    x: 0, y: 0, z: 2, w: 1, h: 1, dpr: 1,
    zMin: 1, zMax: 6, zHome: 2,
    insets: { top: 0, right: 0, bottom: 0, left: 0 },
    held: false,
  };
  let vx = 0, vy = 0;               // inertia, world px per second
  let snap = null;                  // { z, ax, ay, wx, wy }: zoom spring towards a whole number, pinned at a point
  let move = null;                  // focus animation
  let placed = false;

  // ---- size and zoom levels ----
  cam.resize = (w, h, dpr) => {
    if (w === cam.w && h === cam.h && dpr === cam.dpr) return;
    const wasHome = !placed || cam.z === cam.zHome;
    cam.w = w; cam.h = h; cam.dpr = dpr;
    const cssW = w / dpr;
    let lo = 1;
    while ((w / lo) * (h / lo) > 1.35e6 || h / lo > bounds.h - 16) lo++;    // the farthest view: most of the farm, still quick to draw
    cam.zMin = lo;
    cam.zMax = Math.max(lo + 1, Math.min(lo + 5, Math.floor(Math.min(w, h) / 150)));
    // about 10 tiles across on a phone, just over 20 on a desktop
    const tiles = clamp(10 + ((cssW - 390) * 11.5) / 1050, 9, 24);
    let home = Math.max(1, Math.round(w / (tiles * 32)));
    while (home > lo && h / home < 250) home--;
    cam.zHome = clamp(home, cam.zMin, cam.zMax);
    snap = null;
    cam.z = wasHome ? cam.zHome : clamp(Math.round(cam.z), cam.zMin, cam.zMax);
    if (move) move.z1 = clamp(Math.round(move.z1), cam.zMin, cam.zMax);
    placed = true;
    settle();
  };

  // ---- bounds ----
  function rest(x, y) {
    const t = unIso(x, y);
    const p = iso(clamp(t.x, REST.x0, REST.x1), clamp(t.y, REST.y0, REST.y1));
    const hw = cam.w / cam.z / 2, hh = cam.h / cam.z / 2;
    const x0 = bounds.x + hw, x1 = bounds.x + bounds.w - hw;
    const y0 = bounds.y + hh, y1 = bounds.y + bounds.h - hh;
    return {
      x: x0 > x1 ? bounds.x + bounds.w / 2 : clamp(p.x, x0, x1),
      y: y0 > y1 ? bounds.y + bounds.h / 2 : clamp(p.y, y0, y1),
    };
  }
  function settle() { const r = rest(cam.x, cam.y); cam.x = r.x; cam.y = r.y; }

  // ---- moving it ----
  const stop = () => { vx = vy = 0; move = null; };
  /** Drag by device px. Past the edge it gets heavy. */
  cam.drag = (dx, dy) => {
    move = null;
    const nx = cam.x - dx / cam.z, ny = cam.y - dy / cam.z;
    const r = rest(nx, ny), over = Math.hypot(nx - r.x, ny - r.y), was = rest(cam.x, cam.y);
    const f = over > Math.hypot(cam.x - was.x, cam.y - was.y) ? 1 / (1 + over / 60) : 1;
    cam.x += (nx - cam.x) * f; cam.y += (ny - cam.y) * f;
  };
  cam.fling = (sx, sy) => {
    if (reduced) return;
    const k = 1 / cam.z, sp = Math.hypot(sx, sy) * k;
    if (sp < 40) return;
    const c = Math.min(1, 1500 / sp);
    vx = -sx * k * c; vy = -sy * k * c;
  };
  cam.grab = () => { stop(); snap = null; cam.held = true; };
  cam.release = () => { cam.held = false; if (cam.z !== Math.round(cam.z)) cam.snapTo(0); };

  /** Free zoom by a factor around a device px point. Stretches a little past the ends. */
  cam.zoomAt = (f, px, py) => {
    move = null; snap = null;
    const w = cam.toWorld(px, py);
    let z = cam.z * f;
    if (z > cam.zMax) z = cam.zMax + (z - cam.zMax) * 0.35;
    if (z < cam.zMin) z = cam.zMin - (cam.zMin - z) * 0.35;
    cam.z = clamp(z, cam.zMin * 0.8, cam.zMax * 1.15);
    pin(w, px, py);
  };
  const pin = (w, px, py) => { cam.x = w.x - (px - cam.w / 2) / cam.z; cam.y = w.y - (py - cam.h / 2) / cam.z; };
  /** Spring to a whole number. bias > 0 leans in, < 0 leans out. */
  cam.snapTo = (bias, px = cam.w / 2, py = cam.h / 2) => {
    const z = clamp(Math.round(cam.z + bias), cam.zMin, cam.zMax);
    snap = { z, px, py, w: cam.toWorld(px, py) };
    vx = vy = 0;
  };
  cam.stepZoom = (n, px = cam.w / 2, py = cam.h / 2) => {
    move = null;
    const from = snap ? snap.z : cam.z;
    const z = clamp(n > 0 ? Math.floor(from + 1e-6) + 1 : Math.ceil(from - 1e-6) - 1, cam.zMin, cam.zMax);
    snap = { z, px, py, w: cam.toWorld(px, py) };
    vx = vy = 0;
  };

  /** World px point in the middle of whatever the panels leave free. */
  function centredOn(wx, wy, z) {
    const i = cam.insets, d = cam.dpr;
    return { x: wx - ((i.left - i.right) * d) / 2 / z, y: wy - ((i.top - i.bottom) * d) / 2 / z };
  }
  cam.free = () => {
    const i = cam.insets, d = cam.dpr;
    return { w: Math.max(80, cam.w - (i.left + i.right) * d), h: Math.max(80, cam.h - (i.top + i.bottom) * d) };
  };
  /** Glide to a world px point. z = whole device px per art px, or null to keep. */
  cam.glide = (wx, wy, { z = null, ms = 650 } = {}) => {
    const z1 = clamp(Math.round(z ?? (snap ? snap.z : cam.z)), cam.zMin, cam.zMax);
    snap = null; vx = vy = 0;
    if (ms <= 0 || reduced) {
      const c = centredOn(wx, wy, z1);
      cam.z = z1; cam.x = c.x; cam.y = c.y; move = null; settle();
      return;
    }
    move = { t: 0, ms, x0: cam.x, y0: cam.y, z0: cam.z, wx, wy, z1 };
  };
  cam.busy = () => !!(move || snap || cam.held || vx || vy);

  cam.update = (dt) => {
    if (move) {
      move.t += dt * 1000;
      const t = Math.min(1, move.t / move.ms), k = ease(t);
      cam.z = t >= 1 ? move.z1 : Math.exp(Math.log(move.z0) + (Math.log(move.z1) - Math.log(move.z0)) * k);
      const keep = cam.z; cam.z = move.z1;
      const c = centredOn(move.wx, move.wy, move.z1), r = rest(c.x, c.y);   // aim where it is allowed to stop
      cam.z = keep;
      cam.x = move.x0 + (r.x - move.x0) * k; cam.y = move.y0 + (r.y - move.y0) * k;
      if (t >= 1) move = null;
      return;
    }
    if (snap) {
      const d = snap.z - cam.z;
      if (Math.abs(d) < 0.004 * snap.z || reduced) cam.z = snap.z;
      else cam.z += d * (1 - Math.exp(-dt * 16));
      pin(snap.w, snap.px, snap.py);
      if (cam.z === snap.z) snap = null;
    }
    if (cam.held) return;
    if (vx || vy) {
      cam.x += vx * dt; cam.y += vy * dt;
      const r = rest(cam.x, cam.y), out = Math.hypot(cam.x - r.x, cam.y - r.y);
      const f = Math.exp(-dt * (out > 0.5 ? 14 : 3.6));
      vx *= f; vy *= f;
      if (Math.hypot(vx, vy) < 6) vx = vy = 0;
    }
    if (!snap) {
      const r = rest(cam.x, cam.y), k = 1 - Math.exp(-dt * 11);
      if (Math.hypot(cam.x - r.x, cam.y - r.y) < 0.4) { if (!vx && !vy) { cam.x = r.x; cam.y = r.y; } }
      else { cam.x += (r.x - cam.x) * k; cam.y += (r.y - cam.y) * k; }
    }
  };

  // ---- projections (device px) ----
  cam.toWorld = (px, py) => ({ x: cam.x + (px - cam.w / 2) / cam.z, y: cam.y + (py - cam.h / 2) / cam.z });
  cam.toDevice = (wx, wy) => ({ x: (wx - cam.x) * cam.z + cam.w / 2, y: (wy - cam.y) * cam.z + cam.h / 2 });
  /**
   * The visible world in whole art px, and where its corner lands on the canvas in whole device px.
   * While a pinch is between two levels the size is that of the level further out, so that buffers
   * of that size only change when a level is crossed.
   */
  cam.view = () => {
    const level = cam.z >= cam.zMin ? Math.floor(cam.z + 1e-6) : cam.zMin * 0.8;
    const w = Math.ceil(cam.w / level) + 2, h = Math.ceil(cam.h / level) + 2;
    const left = cam.x - cam.w / 2 / cam.z, top = cam.y - cam.h / 2 / cam.z;
    const x = Math.floor(left - Math.floor((w - 2 - cam.w / cam.z) / 2)), y = Math.floor(top - Math.floor((h - 2 - cam.h / cam.z) / 2));
    return {
      x, y, z: cam.z, w, h,
      dx: Math.round((x - left) * cam.z), dy: Math.round((y - top) * cam.z),
    };
  };
  return cam;
}

/**
 * Pointer, wheel and keys -> camera, plus the few things the scene decides:
 *   on.sweepAt(p) -> true if a drag that starts here should harvest instead of pan
 *   on.sweepMove(p), on.sweepEnd(), on.tap(p), on.hover(p) -> css cursor
 * Points are { x, y } in css px relative to the canvas.
 */
export function attachGestures(canvas, cam, on) {
  const pts = new Map();
  let mode = null;                 // null | 'wait' | 'pan' | 'sweep' | 'pinch'
  let start = null, sweepable = false, pinch = null;
  let trail = [];                  // last positions, for the speed at release
  const keys = new Set();
  const off = [];
  const listen = (el, type, fn, opt) => { el.addEventListener(type, fn, opt); off.push(() => el.removeEventListener(type, fn, opt)); };

  canvas.style.touchAction = 'none';
  canvas.style.userSelect = canvas.style.webkitUserSelect = 'none';
  canvas.style.webkitTapHighlightColor = 'transparent';

  const at = (e) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  /** Speed at release, on the clock of the events: a phone that drops frames still gets its fling. */
  const speed = (now) => {
    const n = trail.length, b = trail[n - 1];
    if (n < 2 || now - b.t > 90) return [0, 0];                               // held still before letting go
    const a = trail.find((p, i) => b.t - p.t < 90 || i === n - 2), dt = Math.max(0.012, (b.t - a.t) / 1000);
    return [((b.x - a.x) / dt) * cam.dpr, ((b.y - a.y) / dt) * cam.dpr];
  };
  const twoFingers = () => {
    const [a, b] = [...pts.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(12, Math.hypot(a.x - b.x, a.y - b.y)) };
  };

  listen(canvas, 'pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 1) return;
    e.preventDefault();
    const p = at(e);
    pts.set(e.pointerId, p);
    try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic events have no capture */ }
    if (pts.size === 1) {
      cam.grab();
      start = { ...p, t: e.timeStamp, touch: e.pointerType !== 'mouse' };
      trail = [{ ...p, t: start.t }];
      sweepable = e.button === 0 && !!on.sweepAt(p);
      mode = 'wait';
      canvas.style.cursor = sweepable ? 'pointer' : 'grabbing';
    } else if (pts.size === 2) {
      if (mode === 'sweep') on.sweepEnd();
      mode = 'pinch';
      pinch = { ...twoFingers(), z0: cam.z };
    }
  });

  listen(canvas, 'pointermove', (e) => {
    const p = at(e);
    if (!pts.has(e.pointerId)) {
      if (e.pointerType === 'mouse' && !pts.size) canvas.style.cursor = on.hover(p) || 'grab';
      return;
    }
    const was = pts.get(e.pointerId);
    pts.set(e.pointerId, p);
    if (mode === 'pinch' && pts.size >= 2) {
      const n = twoFingers();
      cam.drag((n.x - pinch.x) * cam.dpr, (n.y - pinch.y) * cam.dpr);
      cam.zoomAt(n.d / pinch.d, n.x * cam.dpr, n.y * cam.dpr);
      pinch.x = n.x; pinch.y = n.y; pinch.d = n.d;
      return;
    }
    if (mode === 'wait' && Math.hypot(p.x - start.x, p.y - start.y) > (start.touch ? 8 : 4)) {
      mode = sweepable ? 'sweep' : 'pan';
      if (mode === 'sweep') on.sweepMove(start);
    }
    if (mode === 'pan') {
      cam.drag((p.x - was.x) * cam.dpr, (p.y - was.y) * cam.dpr);
      trail.push({ ...p, t: e.timeStamp });
      if (trail.length > 12) trail.shift();
    } else if (mode === 'sweep') {
      // fast fingers skip tiles, so walk along the coalesced points
      const more = e.getCoalescedEvents?.() || [];
      for (const c of more.length ? more : [e]) on.sweepMove(at(c));
    }
  });

  const up = (e) => {
    if (!pts.has(e.pointerId)) return;
    const p = at(e);
    pts.delete(e.pointerId);
    if (mode === 'pinch') {
      if (pts.size === 1) {                              // one finger left: carry on panning
        const c = [...pts.values()][0];
        cam.snapTo((cam.z - pinch.z0) * 0.25, pinch.x * cam.dpr, pinch.y * cam.dpr);
        mode = 'pan'; trail = [{ ...c, t: e.timeStamp }];
        return;
      }
    }
    if (pts.size) return;
    const m = mode; mode = null;
    canvas.style.cursor = 'grab';
    cam.release();
    if (m === 'sweep') on.sweepEnd();
    else if (m === 'pan' && e.type === 'pointerup') { const [sx, sy] = speed(e.timeStamp); cam.fling(sx, sy); }
    else if (m === 'wait' && e.type === 'pointerup' && e.timeStamp - start.t < 900) on.tap(p);
  };
  listen(canvas, 'pointerup', up);
  listen(canvas, 'pointercancel', up);
  listen(canvas, 'lostpointercapture', (e) => { if (pts.has(e.pointerId)) up(e); });

  // A mouse wheel notch is one whole zoom step. Trackpads send many small deltas: zoom freely, then snap.
  let wheelT = 0, wheelSum = 0, wheelAt = null, notchT = 0;
  listen(canvas, 'wheel', (e) => {
    e.preventDefault();
    const p = at(e), dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaMode === 2 ? e.deltaY * 200 : e.deltaY;
    const px = p.x * cam.dpr, py = p.y * cam.dpr;
    if (!e.ctrlKey && Math.abs(dy) >= 80) {
      const now = performance.now();
      if (now - notchT > 70) { notchT = now; cam.stepZoom(dy < 0 ? 1 : -1, px, py); }
      return;
    }
    cam.zoomAt(Math.exp(-dy * (e.ctrlKey ? 0.012 : 0.004)), px, py);
    wheelSum += -dy; wheelAt = [px, py];
    clearTimeout(wheelT);
    wheelT = setTimeout(() => { cam.snapTo(Math.sign(wheelSum) * 0.35, ...wheelAt); wheelSum = 0; }, 130);
  }, { passive: false });
  for (const t of ['gesturestart', 'gesturechange', 'contextmenu']) listen(canvas, t, (e) => e.preventDefault());

  // Keys work when nothing in the interface has focus.
  const PAN = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1] };
  const idle = () => { const f = document.activeElement; return !f || f === document.body || f === canvas; };
  const name = (e) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
  listen(window, 'keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || !idle()) return;
    const k = name(e);
    if (PAN[k]) { keys.add(k); e.preventDefault(); }
    else if (k === '+' || k === '=') cam.stepZoom(1);
    else if (k === '-') cam.stepZoom(-1);
  });
  listen(window, 'keyup', (e) => keys.delete(name(e)));
  listen(window, 'blur', () => keys.clear());

  let kx = 0, ky = 0;
  return {
    get sweeping() { return mode === 'sweep'; },
    get pointer() { return pts.size ? [...pts.values()][0] : null; },
    update(dt) {
      let tx = 0, ty = 0;
      if (keys.size && idle()) for (const k of keys) { tx += PAN[k][0]; ty += PAN[k][1]; }
      const f = 1 - Math.exp(-dt * 12);
      kx += (tx - kx) * f; ky += (ty - ky) * f;
      if (Math.abs(kx) + Math.abs(ky) > 0.02) cam.drag(-kx * 620 * dt * cam.dpr, -ky * 620 * dt * cam.dpr);
    },
    destroy() { off.forEach((fn) => fn()); clearTimeout(wheelT); },
  };
}
