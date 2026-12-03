/* Home page cover: a starfield with fighter flybys, and a full-screen space battle behind a button.
   Plain canvas 2D, no libraries. */
(() => {
  'use strict';

  const TAU = Math.PI * 2;
  const mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const reduced = () => !!(mq && mq.matches);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const wrapA = a => { a %= TAU; if (a > Math.PI) a -= TAU; else if (a < -Math.PI) a += TAU; return a; };
  const shade = (c, k) => 'rgb(' + Math.round(c[0] * k) + ',' + Math.round(c[1] * k) + ',' + Math.round(c[2] * k) + ')';

  function segDist(x1, y1, x2, y2, px, py) {
    const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy;
    const t = l2 ? clamp(((px - x1) * dx + (py - y1) * dy) / l2, 0, 1) : 0;
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  function sprite(stops, size) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = size;
    const g = cv.getContext('2d'), h = size / 2;
    const gr = g.createRadialGradient(h, h, 0, h, h, h);
    for (const [o, col] of stops) gr.addColorStop(o, col);
    g.fillStyle = gr;
    g.fillRect(0, 0, size, size);
    return cv;
  }
  let SPR = null;
  function sprites() {
    if (SPR) return SPR;
    SPR = {
      fire: sprite([[0, 'rgba(255,255,235,1)'], [0.2, 'rgba(255,230,150,0.95)'], [0.45, 'rgba(255,140,50,0.7)'], [0.72, 'rgba(190,50,20,0.25)'], [1, 'rgba(110,20,10,0)']], 64),
      flash: sprite([[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,248,225,0.55)'], [1, 'rgba(255,220,180,0)']], 64),
      smoke: sprite([[0, 'rgba(105,104,112,0.6)'], [0.55, 'rgba(70,70,80,0.3)'], [1, 'rgba(40,40,50,0)']], 64),
      eng: sprite([[0, 'rgba(255,235,210,1)'], [0.3, 'rgba(255,125,70,0.65)'], [1, 'rgba(255,60,30,0)']], 32),
      star: sprite([[0, 'rgba(255,255,255,0.9)'], [0.3, 'rgba(200,220,255,0.25)'], [1, 'rgba(160,190,255,0)']], 32)
    };
    return SPR;
  }
  function blit(c, img, x, y, r, a) {
    if (a <= 0 || r <= 0) return;
    c.globalAlpha = Math.min(1, a);
    c.drawImage(img, x - r, y - r, r * 2, r * 2);
  }

  /* ---------- Rebel fighter, seen from above, nose along +x. L = length in px. ----------
     The four wings stand open in an X. Rolling the ship turns that X, so each wing's
     projected span is cos(angle + roll); wings below the body are drawn first. */
  const RB = { wing: [198, 202, 209], hull: [216, 220, 226], eng: [150, 156, 166], dark: [40, 45, 54], red: [208, 60, 48] };
  const DIH = 0.24;

  function rebelWing(c, L, k) {
    const lit = 0.6 + 0.4 * Math.abs(k);
    const y0 = 0.045 * k * L, y1 = 0.46 * k * L;
    c.fillStyle = shade(RB.wing, lit);
    c.beginPath();
    c.moveTo(-0.05 * L, y0); c.lineTo(-0.17 * L, y1); c.lineTo(-0.31 * L, y1); c.lineTo(-0.40 * L, y0);
    c.closePath(); c.fill();
    const lead = r => -0.05 - 0.12 * (r - 0.045) / 0.415, trail = r => -0.40 + 0.09 * (r - 0.045) / 0.415;
    c.fillStyle = shade(RB.red, 0.7 + 0.3 * Math.abs(k));
    c.beginPath();
    c.moveTo(lead(0.25) * L, 0.25 * k * L); c.lineTo(lead(0.31) * L, 0.31 * k * L);
    c.lineTo(trail(0.31) * L, 0.31 * k * L); c.lineTo(trail(0.25) * L, 0.25 * k * L);
    c.closePath(); c.fill();
    const ye = 0.12 * k * L, ew = 0.046 * L;
    c.fillStyle = shade(RB.eng, lit);
    c.fillRect(-0.56 * L, ye - ew, 0.44 * L, ew * 2);
    c.fillStyle = shade(RB.dark, 1);
    c.fillRect(-0.15 * L, ye - ew, 0.035 * L, ew * 2);
    const cw = 0.016 * L;
    c.fillStyle = shade(RB.eng, lit);
    c.fillRect(-0.31 * L, y1 - cw, 0.30 * L, cw * 2);
    c.fillRect(-0.02 * L, y1 - cw * 0.45, 0.30 * L, cw * 0.9);
    c.fillRect(0.24 * L, y1 - cw * 0.9, 0.06 * L, cw * 1.8);
  }

  function rebelBody(c, L, roll) {
    const p = [[-0.52, 0.055], [-0.42, 0.066], [-0.08, 0.066], [0.10, 0.05], [0.36, 0.032], [0.50, 0.016], [0.54, 0]];
    c.fillStyle = shade(RB.hull, 1);
    c.beginPath();
    c.moveTo(p[0][0] * L, -p[0][1] * L);
    for (const q of p) c.lineTo(q[0] * L, -q[1] * L);
    for (let i = p.length - 1; i >= 0; i--) c.lineTo(p[i][0] * L, p[i][1] * L);
    c.closePath(); c.fill();
    c.fillStyle = shade(RB.red, 0.9);
    c.fillRect(0.30 * L, -0.034 * L, 0.04 * L, 0.068 * L);
    const off = -Math.sin(roll) * 0.05 * L;
    c.fillStyle = shade(RB.dark, 1);
    c.beginPath();
    c.moveTo(0.17 * L, off); c.lineTo(0.08 * L, off - 0.036 * L); c.lineTo(-0.02 * L, off - 0.04 * L);
    c.lineTo(-0.02 * L, off + 0.04 * L); c.lineTo(0.08 * L, off + 0.036 * L);
    c.closePath(); c.fill();
    c.fillStyle = 'rgba(150,190,235,0.55)';
    c.fillRect(0.02 * L, off - 0.022 * L, 0.07 * L, 0.012 * L);
    c.fillStyle = '#e8ecf2';
    c.beginPath(); c.arc(-0.09 * L, off, 0.032 * L, 0, TAU); c.fill();
    c.fillStyle = '#3d6fb8';
    c.beginPath(); c.arc(-0.09 * L, off, 0.014 * L, 0, TAU); c.fill();
  }

  function drawRebel(c, L, roll) {
    const w = [DIH, -DIH, Math.PI - DIH, Math.PI + DIH]
      .map(al => ({ k: Math.cos(al + roll), z: Math.sin(al + roll) }))
      .sort((p, q) => p.z - q.z);
    for (const x of w) if (x.z < 0) rebelWing(c, L, x.k);
    rebelBody(c, L, roll);
    for (const x of w) if (x.z >= 0) rebelWing(c, L, x.k);
    c.globalCompositeOperation = 'lighter';
    const S = sprites(), fl = 0.85 + 0.15 * Math.random();
    for (const x of w) blit(c, S.eng, -0.57 * L, 0.12 * L * x.k, 0.12 * L * fl, 0.85);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
  }

  /* ---------- Imperial fighter, seen from above, nose along +x. S = distance between the panels. ----------
     The two hexagonal panels stand upright, so from above they are thin bars; when the
     fighter rolls, their faces turn towards us and the hexagons open up. */
  const TI = { panel: [34, 38, 47], frame: [122, 132, 146], hull: [176, 183, 193], dark: [22, 25, 31] };

  function tiePanel(c, S, yc, sn) {
    const R = 0.56 * S, hx = R * 0.866, t = 0.035 * S;
    c.fillStyle = shade(TI.frame, 0.85);
    c.fillRect(-hx, yc - t, hx * 2, t * 2);
    const f = Math.abs(sn);
    if (f < 0.04) return;
    const v = [[0, R], [hx, R / 2], [hx, -R / 2], [0, -R], [-hx, -R / 2], [-hx, R / 2]];
    c.beginPath();
    v.forEach(([x, z], i) => { const y = yc - z * sn; if (i) c.lineTo(x, y); else c.moveTo(x, y); });
    c.closePath();
    c.fillStyle = shade(TI.panel, 0.8 + 0.6 * f);
    c.fill();
    c.strokeStyle = shade(TI.frame, 0.75 + 0.3 * f);
    c.lineWidth = Math.max(0.8, 0.045 * S);
    c.stroke();
    c.lineWidth = Math.max(0.5, 0.02 * S);
    c.beginPath();
    for (const [x, z] of v) { c.moveTo(0, yc); c.lineTo(x * 0.97, yc - z * sn * 0.97); }
    c.stroke();
  }

  function tieBall(c, S) {
    const rb = 0.21 * S;
    const g = c.createRadialGradient(-rb * 0.35, -rb * 0.35, rb * 0.1, 0, 0, rb);
    g.addColorStop(0, '#dde2ea'); g.addColorStop(0.6, '#9ca4b0'); g.addColorStop(1, '#5a616c');
    c.fillStyle = g;
    c.beginPath(); c.arc(0, 0, rb, 0, TAU); c.fill();
    c.fillStyle = shade(TI.dark, 1);
    c.beginPath(); c.ellipse(rb * 0.6, 0, rb * 0.34, rb * 0.62, 0, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(140,150,165,0.85)';
    c.lineWidth = Math.max(0.5, rb * 0.08);
    c.beginPath();
    c.moveTo(rb * 0.6, -rb * 0.6); c.lineTo(rb * 0.6, rb * 0.6);
    c.moveTo(rb * 0.28, 0); c.lineTo(rb * 0.93, 0);
    c.stroke();
  }

  function drawTie(c, S, roll) {
    const cs = Math.cos(roll), sn = Math.sin(roll), rb = 0.21 * S;
    const sides = [-1, 1].map(sd => ({ sd, yc: sd * 0.5 * S * cs, z: sd * 0.5 * S * sn })).sort((p, q) => p.z - q.z);
    const pylon = s => {
      const y0 = s.sd * rb * 0.7, y1 = s.yc;
      c.fillStyle = shade(TI.hull, 0.75);
      c.fillRect(-0.07 * S, Math.min(y0, y1), 0.14 * S, Math.abs(y1 - y0));
    };
    pylon(sides[0]); tiePanel(c, S, sides[0].yc, sn);
    tieBall(c, S);
    pylon(sides[1]); tiePanel(c, S, sides[1].yc, sn);
  }

  /* Big Dipper, in the favicon's own coordinates (x, y, radius). */
  const DIPPER = [[4, 10, 2], [9, 8, 2], [13.5, 10, 2], [18, 13, 1.8], [27, 11, 2.3], [27, 20, 2.1], [18, 21, 2]];
  const DIPPER_LINE = [0, 1, 2, 3, 4, 5, 6, 3];

  /* ---------- One scene: the cover band ('hero') or the full-screen battle ('battle'). ---------- */
  class World {
    constructor(canvas, mode) {
      this.cv = canvas;
      this.c = canvas.getContext('2d');
      this.mode = mode;
      this.bg = document.createElement('canvas');
      this.fg = document.createElement('canvas');
      this.ground = null; this.hz = null;
      this.ships = []; this.bolts = []; this.parts = []; this.stars = []; this.queue = [];
      this.t = 0; this.w = 0; this.h = 0; this.dpr = 1; this.u = 0.8;
      this.score = { R: 0, E: 0 };
      this.nextEvt = 0.35; this.started = false; this.dip = null;
      this.running = false; this.raf = 0; this.last = 0;
      this.onScore = null;
      this.avoid = [];
      this.loop = this.loop.bind(this);
    }

    resize() {
      const r = this.cv.getBoundingClientRect();
      const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (w === this.w && h === this.h && dpr === this.dpr) return false;
      const ow = this.w, oh = this.h;
      this.w = w; this.h = h; this.dpr = dpr;
      this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr);
      this.u = this.mode === 'battle' ? clamp(Math.min(w, h) / 820, 0.72, 1.15) : 0.8;
      if (ow && oh) for (const s of this.ships) { s.x *= w / ow; s.y *= h / oh; }
      this.makeStars();
      this.refresh();
      return true;
    }

    /* In light mode the cover ends in a planet whose lit surface is the page colour (this.ground).
       The curve dips by `sag` px in the middle and still shows `edge` px at the two sides. */
    horizonGeo() {
      const w = this.w, h = this.h, sag = clamp(0.045 * w, 24, 64), edge = 18;
      const R = (w * w / 4 + sag * sag) / (2 * sag), top = h - edge - sag;
      return { R, cx: w / 2, cy: top + R, top };
    }

    refresh() {
      this.hz = this.ground && this.mode === 'hero' ? this.horizonGeo() : null;
      this.paintBg();
      this.paintFg();
    }

    paintFg() {
      const z = this.hz;
      if (!z) return;
      const f = this.fg;
      f.width = this.cv.width; f.height = this.cv.height;
      const g = f.getContext('2d');
      g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      const q = g.createRadialGradient(z.cx, z.cy, z.R - 30, z.cx, z.cy, z.R);
      q.addColorStop(0, this.ground); q.addColorStop(0.6, this.ground); q.addColorStop(0.9, '#fdfbf6'); q.addColorStop(1, '#ffffff');
      g.fillStyle = q;
      g.beginPath(); g.arc(z.cx, z.cy, z.R, 0, TAU); g.fill();
    }

    makeStars() {
      const w = this.w, h = this.h, st = [];
      const n = Math.round(clamp(w * h / 1700, 90, 950));
      for (let i = 0; i < n; i++) {
        const z = Math.random();
        st.push({
          x: Math.random() * w, y: Math.random() * h, z,
          r: z > 0.95 ? rnd(1.1, 1.6) : z > 0.7 ? rnd(0.75, 1.05) : rnd(0.45, 0.75),
          b: rnd(0.3, 0.95), ph: rnd(0, TAU), f: rnd(0.4, 1.8),
          col: Math.random() < 0.12 ? 1 : Math.random() < 0.08 ? 2 : 0
        });
      }
      this.dip = null;
      if (this.mode === 'hero' && w >= 1060) {
        const sc = Math.min(11, w / 120), x0 = w * 0.74, y0 = h * 0.12;
        this.dip = DIPPER.map(([x, y, r]) => ({ x: x0 + (x - 4) * sc, y: y0 + (y - 8) * sc, z: 1, r: r * 0.62, b: 1, ph: rnd(0, TAU), f: rnd(0.3, 0.8), col: 0 }));
        st.push(...this.dip);
      }
      st.sort((a, b) => a.col - b.col);
      this.stars = st;
    }

    paintBg() {
      const b = this.bg, w = this.w, h = this.h;
      b.width = this.cv.width; b.height = this.cv.height;
      const g = b.getContext('2d');
      g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      const lg = g.createLinearGradient(0, 0, 0, h);
      lg.addColorStop(0, '#04070f'); lg.addColorStop(1, this.mode === 'hero' ? '#0b1226' : '#080d1c');
      g.fillStyle = lg; g.fillRect(0, 0, w, h);
      const M = Math.max(w, h);
      const neb = (x, y, r, col) => {
        const q = g.createRadialGradient(x, y, 0, x, y, r);
        q.addColorStop(0, col); q.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2);
      };
      neb(w * 0.8, h * 0.2, M * 0.42, 'rgba(84,48,140,0.20)');
      neb(w * 0.12, h * 0.9, M * 0.38, 'rgba(24,92,130,0.17)');
      neb(w * 0.45, h * 0.05, M * 0.28, 'rgba(140,46,80,0.09)');
      if (this.mode === 'battle') this.paintPlanet(g, w, h);
      const z = this.hz;
      if (z) {
        let q = g.createRadialGradient(z.cx, z.cy, z.R - 1, z.cx, z.cy, z.R + 80);
        q.addColorStop(0, 'rgba(185,220,255,0.95)'); q.addColorStop(0.08, 'rgba(140,190,255,0.5)');
        q.addColorStop(0.4, 'rgba(100,150,255,0.14)'); q.addColorStop(1, 'rgba(90,140,255,0)');
        g.fillStyle = q; g.fillRect(0, Math.max(0, z.top - 90), w, h);
        const gx = w * 0.84, gy = z.cy - Math.sqrt(z.R * z.R - (gx - z.cx) * (gx - z.cx)), gr = Math.min(240, w * 0.3);
        q = g.createRadialGradient(gx, gy, 0, gx, gy, gr);
        q.addColorStop(0, 'rgba(255,232,200,0.5)'); q.addColorStop(0.25, 'rgba(255,200,150,0.16)'); q.addColorStop(1, 'rgba(255,190,140,0)');
        g.fillStyle = q; g.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
      }
      if (this.dip) {
        g.strokeStyle = 'rgba(138,184,238,0.16)'; g.lineWidth = 1; g.lineJoin = 'round';
        g.beginPath();
        DIPPER_LINE.forEach((k, i) => { const p = this.dip[k]; if (i) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y); });
        g.stroke();
      }
    }

    paintPlanet(g, w, h) {
      const R = Math.min(w, h) * 0.6, cx = w * 0.9, cy = h + R * 0.42;
      let q = g.createRadialGradient(cx, cy, R * 0.96, cx, cy, R * 1.14);
      q.addColorStop(0, 'rgba(110,170,255,0.32)'); q.addColorStop(1, 'rgba(110,170,255,0)');
      g.fillStyle = q; g.beginPath(); g.arc(cx, cy, R * 1.14, 0, TAU); g.fill();
      q = g.createRadialGradient(cx - R * 0.5, cy - R * 0.6, R * 0.05, cx, cy, R);
      q.addColorStop(0, '#6d90bd'); q.addColorStop(0.5, '#2b466c'); q.addColorStop(1, '#0a1325');
      g.fillStyle = q; g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.fill();
      g.save();
      g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.clip();
      g.globalAlpha = 0.06; g.strokeStyle = '#cfe0ff'; g.lineWidth = R * 0.05;
      for (let i = 0; i < 6; i++) {
        g.beginPath(); g.ellipse(cx, cy + R * 0.25, R * (0.5 + i * 0.12), R * (0.18 + i * 0.05), -0.25, Math.PI, TAU); g.stroke();
      }
      g.restore();
      const mr = Math.min(w, h) * 0.035, mx = w * 0.18, my = h * 0.22;
      q = g.createRadialGradient(mx - mr * 0.4, my - mr * 0.4, mr * 0.1, mx, my, mr);
      q.addColorStop(0, '#b9b4ad'); q.addColorStop(1, '#3a3836');
      g.fillStyle = q; g.beginPath(); g.arc(mx, my, mr, 0, TAU); g.fill();
    }

    boltSpeed() { return (this.mode === 'battle' ? 640 : 700) * this.u; }

    mk(side, x, y, a, o) {
      const u = this.u, R = side === 'R';
      const sp = this.mode === 'hero' ? clamp(this.w / 6, 150, 250) * (R ? 1 : 1.08) : (R ? 160 : 182) * u;
      const s = Object.assign({
        side, x, y, a, vmax: sp, turn: R ? 2.3 : 2.8, hp: R ? 3 : 2,
        L: 44 * u, S: 30 * u, r: (R ? 14 : 12.5) * u,
        cd: rnd(0.4, 1.2), shots: 0, roll: 0, w: 0, mode: 'attack', mt: 0, ev: 1, ext: a,
        alive: true, gone: false, t: 0, boost: 0, smokeT: 0, alt: 1, ph: rnd(0, TAU),
        tgt: null, rt: 0, trail: [], trT: 0, wantFire: false
      }, o || {});
      s.hp0 = s.hp;
      s.v = s.vmax * (1 + 3.5 * s.boost * s.boost);
      s.vx = Math.cos(a) * s.v; s.vy = Math.sin(a) * s.v;
      this.ships.push(s);
      return s;
    }

    reset() {
      this.ships = []; this.bolts = []; this.parts = []; this.queue = [];
      this.t = 0; this.score = { R: 0, E: 0 }; this.started = false; this.nextEvt = 0.35;
      if (this.onScore) this.onScore(this.score);
      if (this.mode !== 'battle') return;
      const nE = clamp(Math.round(this.w * this.h / 165000), 4, 9), nR = Math.max(3, nE - 2);
      for (let i = 0; i < nR; i++) this.queue.push({ at: 0.15 + i * 0.28 + rnd(0, 0.15), side: 'R' });
      for (let i = 0; i < nE; i++) this.queue.push({ at: 0.45 + i * 0.24 + rnd(0, 0.15), side: 'E' });
    }

    /* fighters jump in from their own side: rebels from the left, the Empire from the right */
    warpIn(side) {
      const L = side === 'R';
      const x = L ? -40 : this.w + 40, y = rnd(0.2, 0.88) * this.h;
      this.mk(side, x, y, (L ? 0 : Math.PI) + rnd(-0.3, 0.3), { boost: 1 });
    }

    heroEvents() {
      if (this.t < this.nextEvt) return;
      if (this.ships.length) { this.nextEvt = this.t + 0.5; return; }
      const kinds = ['chase', 'hunt', 'joust'];
      this.spawnFlyby(this.started ? kinds[(Math.random() * 3) | 0] : 'hunt');
      this.started = true;
      this.nextEvt = this.t + rnd(7, 12);
    }

    spawnFlyby(kind) {
      const W = this.w, H = this.hz ? this.hz.top : this.h, dir = Math.random() < 0.5 ? 1 : -1;
      const x0 = dir > 0 ? -60 : W + 60, x1 = dir > 0 ? W + 120 : -120;
      const y0 = rnd(0.28, 0.72) * H, y1 = rnd(0.28, 0.72) * H;
      const a0 = Math.atan2(y1 - y0, x1 - x0);
      const behind = (d, dy) => [x0 - dir * d, y0 + dy];
      if (kind === 'chase') {
        const r = this.mk('R', x0, y0, a0, { hp: 99, role: 'run', ex: x1, ey: y1 });
        for (const [d, dy] of [[110, -26], [175, 30]]) {
          const [x, y] = behind(d, dy);
          this.mk('E', x, y, a0, { role: 'chase', tgt: r, hp: 99, ex: x1, vmax: r.vmax * 1.04 });
        }
      } else if (kind === 'hunt') {
        const e = this.mk('E', x0, y0, a0, { hp: 2, role: 'run', ex: x1, ey: y1 });
        for (const [d, dy] of [[120, 22], [180, -28]]) {
          const [x, y] = behind(d, dy);
          this.mk('R', x, y, a0, { role: 'chase', tgt: e, hp: 99, ex: x1, vmax: e.vmax * 1.03 });
        }
      } else {
        const ya = rnd(0.3, 0.7) * H, yb = clamp(ya + rnd(-0.15, 0.15) * H, 0.25 * H, 0.75 * H);
        const r = this.mk('R', x0, ya, dir > 0 ? 0 : Math.PI, { hp: 99, role: 'joust', ex: x1 });
        const e = this.mk('E', x1 - dir * 60, yb, dir > 0 ? Math.PI : 0, { hp: 1, role: 'joust', ex: x0 - dir * 60 });
        r.tgt = e; e.tgt = r;
      }
    }

    thinkHero(s) {
      const H = this.hz ? this.hz.top : this.h, W = this.w, m = 0.14 * H;
      let des;
      const t = s.tgt;
      if (s.role === 'run' || !t || !t.alive || t.gone) {
        if (s.role !== 'run') { s.role = 'run'; s.ey = clamp(s.y, 0.25 * H, 0.75 * H); }
        des = Math.atan2(s.ey - s.y, s.ex - s.x) + Math.sin(s.t * 2.1 + s.ph) * 0.42;
      } else {
        const dx = t.x - s.x, dy = t.y - s.y, d = Math.hypot(dx, dy);
        if (s.role === 'joust' && (d < 140 * this.u || Math.cos(Math.atan2(dy, dx) - s.a) < 0)) {
          s.role = 'run'; s.ey = clamp(s.y, 0.25 * H, 0.75 * H);
          return s.a;
        }
        const lead = d / this.boltSpeed() * 0.9;
        des = Math.atan2(t.y + t.vy * lead - s.y, t.x + t.vx * lead - s.x);
        const on = x => x > 10 && x < W - 10;
        if (d < 440 && Math.abs(wrapA(des - s.a)) < 0.12 && on(s.x) && on(t.x)) s.wantFire = true;
      }
      let vx = Math.cos(des), vy = Math.sin(des);
      if (s.y < m) vy += (m - s.y) / m * 2; else if (s.y > H - m) vy -= (s.y - H + m) / m * 2;
      if (s.t > 1.5 && (s.x < -150 || s.x > W + 150 || s.y < -150 || s.y > this.h + 150)) s.gone = true;
      return Math.atan2(vy, vx);
    }

    pick(s) {
      let best = null, bd = Infinity;
      for (const o of this.ships) {
        if (!o.alive || o.side === s.side || o.boost > 0.5) continue;
        const d = Math.hypot(o.x - s.x, o.y - s.y) * rnd(0.75, 1.25);
        if (d < bd) { bd = d; best = o; }
      }
      return best;
    }

    thinkBattle(s, dt) {
      const u = this.u, W = this.w, H = this.h;
      s.rt -= dt;
      if (!s.tgt || !s.tgt.alive || s.rt <= 0) { s.tgt = this.pick(s); s.rt = rnd(2.5, 5); }
      if (s.mode !== 'attack') { s.mt -= dt; if (s.mt <= 0) s.mode = 'attack'; }
      const t = s.tgt;
      let des = s.a;
      if (s.mode === 'attack') {
        if (t) {
          const dx = t.x - s.x, dy = t.y - s.y, d = Math.hypot(dx, dy);
          const lead = d / this.boltSpeed() * 0.9;
          des = Math.atan2(t.y + t.vy * lead - s.y, t.x + t.vx * lead - s.x);
          const off = Math.abs(wrapA(des - s.a));
          if (d < 420 * u && off < 0.09) s.wantFire = true;
          if (d < 75 * u && off < 0.8) { s.mode = 'extend'; s.mt = rnd(0.8, 1.5); s.ext = s.a + rnd(-0.6, 0.6); }
          else if (Math.random() < dt * 0.12) { s.mode = 'evade'; s.mt = rnd(0.35, 0.7); s.ev = Math.random() < 0.5 ? -1 : 1; }
        } else des = s.a + Math.sin(s.t * 0.8 + s.ph) * 0.6;
      }
      if (s.mode === 'extend') des = s.ext;
      else if (s.mode === 'evade') des = s.a + s.ev * 1.5;
      let vx = Math.cos(des), vy = Math.sin(des);
      const R = 60 * u;
      for (const o of this.ships) {
        if (o === s || !o.alive) continue;
        const ex = s.x - o.x, ey = s.y - o.y, dd = ex * ex + ey * ey;
        if (dd > R * R || dd < 1e-4) continue;
        const d = Math.sqrt(dd), f = (1 - d / R) * 1.6;
        vx += ex / d * f; vy += ey / d * f;
      }
      const m = 80 * u, top = 64;
      if (s.x < m) vx += (m - s.x) / m * 2.6;
      if (s.x > W - m) vx -= (s.x - W + m) / m * 2.6;
      if (s.y < top + m) vy += (top + m - s.y) / m * 2.6;
      if (s.y > H - m) vy -= (s.y - H + m) / m * 2.6;
      return Math.atan2(vy, vx);
    }

    fly(s, dt) {
      s.t += dt;
      let des = s.a;
      if (s.boost > 0) s.boost = Math.max(0, s.boost - dt / 0.6);
      if (s.boost < 0.35) des = this.mode === 'hero' ? this.thinkHero(s) : this.thinkBattle(s, dt);
      const w = clamp(wrapA(des - s.a) * 3.4, -s.turn, s.turn);
      s.w += (w - s.w) * Math.min(1, dt * 8);
      s.a = wrapA(s.a + s.w * dt);
      const rmax = s.side === 'R' ? 0.95 : 0.55;
      s.roll += (clamp(-s.w * 0.42, -rmax, rmax) - s.roll) * Math.min(1, dt * 5);
      const want = s.vmax * (s.mode === 'evade' || s.mode === 'extend' ? 1.22 : 1) * (1 + 3.5 * s.boost * s.boost);
      s.v = s.boost > 0 ? want : s.v + (want - s.v) * Math.min(1, dt * 2.5);
      s.vx = Math.cos(s.a) * s.v; s.vy = Math.sin(s.a) * s.v;
      s.x += s.vx * dt; s.y += s.vy * dt;
      s.trT -= dt;
      if (s.trT <= 0) { s.trT = 0.035; s.trail.push(s.x, s.y); if (s.trail.length > 28) s.trail.splice(0, 2); }
      if (s.hp < s.hp0 && s.hp < 50) { s.smokeT -= dt; if (s.smokeT <= 0) { s.smokeT = 0.05; this.puff(s); } }
      if (s.cd > 0) s.cd -= dt;
      if (s.wantFire && s.cd <= 0) this.fire(s);
      s.wantFire = false;
    }

    fire(s) {
      const B = this.boltSpeed(), ca = Math.cos(s.a), sa = Math.sin(s.a);
      let pts;
      if (s.side === 'R') {
        s.alt = -s.alt;
        const k1 = Math.cos(s.alt * DIH + s.roll), k2 = Math.cos(Math.PI - s.alt * DIH + s.roll);
        pts = [[0.3 * s.L, 0.46 * s.L * k1], [0.3 * s.L, 0.46 * s.L * k2]];
        s.cd = ++s.shots % 4 ? 0.2 : rnd(0.9, 1.6);
      } else {
        pts = [[0.24 * s.S, -0.08 * s.S], [0.24 * s.S, 0.08 * s.S]];
        s.cd = ++s.shots % 5 ? 0.15 : rnd(0.8, 1.4);
      }
      const err = rnd(-0.035, 0.035), conv = 240 * this.u;
      for (const [px, py] of pts) {
        const x = s.x + px * ca - py * sa, y = s.y + px * sa + py * ca;
        const a = s.a + err + Math.atan2(-py, conv);
        this.bolts.push({ x, y, px: x, py: y, d: 0, vx: Math.cos(a) * B + s.vx * 0.5, vy: Math.sin(a) * B + s.vy * 0.5, life: 1.1, side: s.side });
        this.parts.push({ k: 'muzzle', x, y, vx: s.vx, vy: s.vy, t: 0, life: 0.08, r1: 5 * this.u, side: s.side });
      }
    }

    moveBolts(dt) {
      const out = [];
      for (const b of this.bolts) {
        b.px = b.x; b.py = b.y;
        b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
        b.d += Math.hypot(b.vx, b.vy) * dt;
        let hit = null;
        for (const s of this.ships) {
          if (!s.alive || s.side === b.side || s.boost > 0.3) continue;
          if (segDist(b.px, b.py, b.x, b.y, s.x, s.y) < s.r) { hit = s; break; }
        }
        if (hit) { this.hit(hit, b); continue; }
        if (b.life > 0 && b.x > -60 && b.x < this.w + 60 && b.y > -60 && b.y < this.h + 60) out.push(b);
      }
      this.bolts = out;
    }

    /* on the cover a fighter may only blow up in open space, never behind the text or the photo */
    isClear(x, y) {
      const W = this.w, H = this.h, pad = 22 * this.u, z = this.hz;
      if (x < 0.05 * W || x > 0.95 * W || y < 0.08 * H || y > 0.92 * H) return false;
      if (z && Math.hypot(x - z.cx, y - z.cy) < z.R + 26 * this.u) return false;
      for (const b of this.avoid) if (x > b.x0 - pad && x < b.x1 + pad && y > b.y0 - pad && y < b.y1 + pad) return false;
      return true;
    }

    hit(s, b) {
      if (!(this.mode === 'hero' && s.hp <= 1 && !this.isClear(s.x, s.y))) s.hp -= 1;
      if (s.hp <= 0) { this.boom(s); return; }
      const ang = Math.atan2(b.y - s.y, b.x - s.x);
      if (s.side === 'R') this.parts.push({ k: 'shield', x: s.x, y: s.y, vx: s.vx, vy: s.vy, t: 0, life: 0.3, r1: s.r * 1.45, ang });
      this.sparks(b.x, b.y, s.vx, s.vy, 6);
      if (this.mode === 'battle' && s.mode === 'attack') { s.mode = 'evade'; s.mt = rnd(0.5, 1.1); s.ev = Math.random() < 0.5 ? -1 : 1; }
    }

    sparks(x, y, vx, vy, n) {
      for (let i = 0; i < n; i++) {
        const a = rnd(0, TAU), v = rnd(90, 330) * this.u;
        this.parts.push({ k: 'spark', x, y, vx: vx + Math.cos(a) * v, vy: vy + Math.sin(a) * v, t: 0, life: rnd(0.25, 0.7) });
      }
    }

    puff(s) {
      const u = this.u;
      this.parts.push({ k: 'smoke', x: s.x - Math.cos(s.a) * 8 * u, y: s.y - Math.sin(s.a) * 8 * u, vx: s.vx * 0.15, vy: s.vy * 0.15, t: 0, life: 0.9, r0: 2.5 * u, r1: 10 * u, a0: 0.5 });
      if (Math.random() < 0.3) this.parts.push({ k: 'fire', x: s.x, y: s.y, vx: s.vx * 0.5, vy: s.vy * 0.5, t: 0, life: 0.18, r0: 2 * u, r1: 5 * u });
    }

    boom(s) {
      s.alive = false;
      const u = this.u, P = this.parts, vx = s.vx * 0.35, vy = s.vy * 0.35;
      if (this.mode === 'battle') {
        this.score[s.side === 'R' ? 'E' : 'R']++;
        if (this.onScore) this.onScore(this.score);
        this.queue.push({ at: this.t + rnd(1.8, 3.6), side: s.side });
      }
      if (!reduced()) P.push({ k: 'flash', x: s.x, y: s.y, vx, vy, t: 0, life: 0.18, r1: 70 * u });
      P.push({ k: 'ring', x: s.x, y: s.y, vx, vy, t: 0, life: 0.55, r1: 80 * u });
      for (let i = 0; i < 9; i++) {
        const a = rnd(0, TAU), v = rnd(8, 70) * u;
        P.push({ k: 'fire', x: s.x + rnd(-5, 5) * u, y: s.y + rnd(-5, 5) * u, vx: vx + Math.cos(a) * v, vy: vy + Math.sin(a) * v, t: 0, life: rnd(0.45, 0.95), r0: 4 * u, r1: rnd(14, 28) * u });
      }
      for (let i = 0; i < 6; i++) {
        const a = rnd(0, TAU), v = rnd(5, 30) * u;
        P.push({ k: 'smoke', x: s.x, y: s.y, vx: vx * 0.5 + Math.cos(a) * v, vy: vy * 0.5 + Math.sin(a) * v, t: 0, life: rnd(1.4, 2.4), r0: 8 * u, r1: rnd(26, 44) * u });
      }
      this.sparks(s.x, s.y, vx, vy, 18);
      const n = s.side === 'E' ? 2 : 4, E = s.side === 'E';
      for (let i = 0; i < n; i++) {
        const a = s.a + Math.PI / 2 + i * TAU / n + rnd(-0.4, 0.4), v = rnd(40, 110) * u;
        P.push({ k: 'piece', x: s.x, y: s.y, vx: vx + Math.cos(a) * v, vy: vy + Math.sin(a) * v, t: 0, life: rnd(1.3, 2), rot: s.a, vr: rnd(-7, 7),
          len: E ? 0.95 * s.S : 0.4 * s.L, wd: E ? 0.07 * s.S : 0.09 * s.L, col: E ? TI.frame : RB.wing });
      }
    }

    moveParts(dt) {
      const out = [];
      for (const p of this.parts) {
        p.t += dt;
        if (p.t >= p.life) continue;
        const drag = p.k === 'spark' ? 2.2 : p.k === 'smoke' ? 0.9 : p.k === 'piece' ? 0.25 : 1.4;
        const f = Math.max(0, 1 - drag * dt);
        p.vx *= f; p.vy *= f;
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.vr) p.rot += p.vr * dt;
        out.push(p);
      }
      this.parts = out.length > 900 ? out.slice(out.length - 900) : out;
    }

    step(dt) {
      this.t += dt;
      if (this.mode === 'hero') this.heroEvents();
      else if (this.queue.length) {
        const keep = [];
        for (const q of this.queue) { if (q.at > this.t) keep.push(q); else this.warpIn(q.side); }
        this.queue = keep;
      }
      for (const s of this.ships) if (s.alive) this.fly(s, dt);
      this.moveBolts(dt);
      this.moveParts(dt);
      if (this.ships.some(s => !s.alive || s.gone)) this.ships = this.ships.filter(s => s.alive && !s.gone);
      if (this.mode === 'battle') for (const s of this.stars) { s.x -= 5 * (0.2 + s.z) * dt; if (s.x < -2) s.x += this.w + 4; }
    }

    drawStars() {
      const c = this.c, cols = ['#ffffff', '#cddcff', '#ffe3bd'];
      let cur = -1;
      for (const s of this.stars) {
        if (s.col !== cur) { cur = s.col; c.fillStyle = cols[cur]; }
        c.globalAlpha = s.b * (0.72 + 0.28 * Math.sin(this.t * s.f + s.ph));
        if (s.r < 0.8) c.fillRect(s.x, s.y, s.r * 1.5, s.r * 1.5);
        else { c.beginPath(); c.arc(s.x, s.y, s.r, 0, TAU); c.fill(); }
      }
      c.globalCompositeOperation = 'lighter';
      const S = sprites();
      for (const s of this.stars) if (s.r > 1.1) blit(c, S.star, s.x, s.y, s.r * 4, 0.35 * s.b);
      c.globalCompositeOperation = 'source-over';
      c.globalAlpha = 1;
    }

    drawBolts() {
      const c = this.c, u = this.u, len = 24 * u;
      c.lineCap = 'round';
      c.globalAlpha = 1;
      for (const side of ['R', 'E']) {
        let any = false;
        c.beginPath();
        for (const b of this.bolts) {
          if (b.side !== side) continue;
          any = true;
          const sp = Math.hypot(b.vx, b.vy) || 1, l = Math.min(len, b.d);
          c.moveTo(b.x, b.y); c.lineTo(b.x - b.vx / sp * l, b.y - b.vy / sp * l);
        }
        if (!any) continue;
        c.strokeStyle = side === 'R' ? 'rgba(255,48,36,0.5)' : 'rgba(40,255,80,0.45)';
        c.lineWidth = 5 * u; c.stroke();
        c.strokeStyle = side === 'R' ? 'rgba(255,195,185,1)' : 'rgba(205,255,210,1)';
        c.lineWidth = 1.7 * u; c.stroke();
      }
    }

    draw() {
      const c = this.c, u = this.u, S = sprites();
      c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      c.globalCompositeOperation = 'source-over';
      c.globalAlpha = 1;
      c.drawImage(this.bg, 0, 0, this.w, this.h);
      this.drawStars();
      for (const p of this.parts) {
        const q = p.t / p.life;
        if (p.k === 'smoke') blit(c, S.smoke, p.x, p.y, p.r0 + (p.r1 - p.r0) * Math.sqrt(q), (p.a0 || 0.75) * (1 - q));
        else if (p.k === 'piece') {
          c.globalAlpha = 1 - q * q;
          c.save(); c.translate(p.x, p.y); c.rotate(p.rot);
          c.fillStyle = shade(p.col, 0.9 - 0.4 * q);
          c.fillRect(-p.len / 2, -p.wd / 2, p.len, p.wd);
          c.restore();
        }
      }
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'lighter';
      c.lineWidth = 1.2 * u;
      for (const s of this.ships) {
        const tr = s.trail, n = tr.length / 2;
        if (n < 2) continue;
        const col = s.side === 'R' ? '255,120,90,' : '140,165,255,';
        for (let i = 1; i < n; i++) {
          c.strokeStyle = 'rgba(' + col + (0.2 * i / n).toFixed(3) + ')';
          c.beginPath(); c.moveTo(tr[2 * i - 2], tr[2 * i - 1]); c.lineTo(tr[2 * i], tr[2 * i + 1]); c.stroke();
        }
      }
      c.globalCompositeOperation = 'source-over';
      for (const s of this.ships) {
        c.save(); c.translate(s.x, s.y); c.rotate(s.a);
        if (s.boost > 0.02) {
          c.globalCompositeOperation = 'lighter';
          const len = s.boost * 170 * u;
          const g = c.createLinearGradient(-len, 0, 0, 0);
          g.addColorStop(0, 'rgba(160,200,255,0)'); g.addColorStop(1, 'rgba(225,238,255,' + (0.8 * s.boost).toFixed(3) + ')');
          c.strokeStyle = g; c.lineWidth = 2.4 * u;
          c.beginPath(); c.moveTo(-len, 0); c.lineTo(0, 0); c.stroke();
          c.globalCompositeOperation = 'source-over';
        }
        if (s.side === 'R') drawRebel(c, s.L, s.roll); else drawTie(c, s.S, s.roll);
        c.restore();
      }
      c.globalCompositeOperation = 'lighter';
      this.drawBolts();
      for (const p of this.parts) {
        const q = p.t / p.life;
        switch (p.k) {
          case 'fire': blit(c, S.fire, p.x, p.y, p.r0 + (p.r1 - p.r0) * (1 - (1 - q) * (1 - q)), Math.pow(1 - q, 1.3)); break;
          case 'flash': blit(c, S.flash, p.x, p.y, p.r1 * (0.5 + 0.5 * q), (1 - q) * (1 - q)); break;
          case 'muzzle':
            c.globalAlpha = 0.9 * (1 - q);
            c.fillStyle = p.side === 'R' ? '#ff8a76' : '#8dff9e';
            c.beginPath(); c.arc(p.x, p.y, p.r1 * (1 - 0.5 * q), 0, TAU); c.fill();
            break;
          case 'spark':
            c.globalAlpha = 1 - q;
            c.strokeStyle = q < 0.3 ? '#fff6d0' : '#ffb347';
            c.lineWidth = 1.2;
            c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); c.stroke();
            break;
          case 'ring':
            c.globalAlpha = 0.55 * (1 - q);
            c.strokeStyle = '#ffd9a8';
            c.lineWidth = 2.2 * (1 - q) + 0.4;
            c.beginPath(); c.arc(p.x, p.y, p.r1 * (1 - (1 - q) * (1 - q)), 0, TAU); c.stroke();
            break;
          case 'shield':
            c.globalAlpha = 0.85 * (1 - q);
            c.strokeStyle = '#9fd0ff';
            c.lineWidth = 2;
            c.beginPath(); c.arc(p.x, p.y, p.r1, p.ang - 1.1, p.ang + 1.1); c.stroke();
            break;
        }
      }
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
      if (this.hz) {
        const d = this.dpr, y0 = Math.max(0, Math.round((Math.floor(this.hz.top) - 2) * d)), hh = this.fg.height - y0;
        if (hh > 0) c.drawImage(this.fg, 0, y0, this.fg.width, hh, 0, y0 / d, this.w, hh / d);
      }
    }

    start() {
      if (this.running) return;
      this.running = true;
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.loop);
    }
    stop() { this.running = false; cancelAnimationFrame(this.raf); }
    loop(now) {
      if (!this.running) return;
      const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
      this.last = now;
      this.step(dt);
      this.draw();
      this.raf = requestAnimationFrame(this.loop);
    }
    /* run the scene forward by `sec` seconds without waiting (used for checks) */
    advance(sec) { const h = 1 / 60; for (let k = 0; k < Math.round(sec * 60); k++) this.step(h); this.draw(); }
  }

  /* ---------- the cover band on the home page ---------- */
  /* boxes of every line of text, the photo and the button, in canvas coordinates */
  function avoidRects(root, cv) {
    const base = cv.getBoundingClientRect(), out = [], r = document.createRange();
    const add = b => { if (b.width && b.height) out.push({ x0: b.left - base.left, y0: b.top - base.top, x1: b.right - base.left, y1: b.bottom - base.top }); };
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      if (!n.nodeValue.trim()) continue;
      r.selectNodeContents(n);
      for (const b of r.getClientRects()) add(b);
    }
    root.querySelectorAll('img, button').forEach(el => add(el.getBoundingClientRect()));
    return out;
  }

  function initCover() {
    const box = document.querySelector('.cover');
    const cv = box && box.querySelector('canvas.fx');
    if (!cv) return null;
    const world = new World(cv, 'hero');
    const dark = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    const theme = () => { world.ground = dark && dark.matches ? null : getComputedStyle(document.body).backgroundColor; };
    theme();
    let visible = true, paused = false;
    const sync = () => {
      world.resize();
      if (reduced()) {
        world.stop();
        world.ships = []; world.bolts = []; world.parts = [];
        world.draw();
      } else if (visible && !paused) world.start();
      else world.stop();
    };
    const measure = () => { world.avoid = avoidRects(box, cv); };
    world.resize();
    measure();
    world.draw();
    if ('ResizeObserver' in window) {
      const ro = new ResizeObserver(() => { const changed = world.resize(); measure(); if (changed && !world.running) world.draw(); });
      ro.observe(box);
      ro.observe(cv);
    }
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; sync(); }).observe(box);
    if (mq && mq.addEventListener) mq.addEventListener('change', sync);
    if (dark && dark.addEventListener) dark.addEventListener('change', () => { theme(); world.refresh(); measure(); if (!world.running) world.draw(); });
    sync();
    return { world, pause(p) { paused = p; sync(); } };
  }

  /* ---------- the full-screen battle ---------- */
  const X_SVG = '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

  function initBattle(btn, cover) {
    let el = null, world = null, closeBtn = null, overflow = '', timer = 0;
    const onKey = e => {
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === 'Tab') { e.preventDefault(); closeBtn.focus(); }
    };
    const onResize = () => world.resize();
    function build() {
      el = document.createElement('div');
      el.className = 'swb';
      el.hidden = true;
      el.setAttribute('role', 'dialog');
      el.setAttribute('aria-modal', 'true');
      el.setAttribute('aria-label', 'Space battle');
      el.innerHTML = '<canvas aria-hidden="true"></canvas>' +
        '<div class="swb-hud" aria-hidden="true"><span class="r">Rebels</span><b class="sr">0</b><i>:</i><b class="se">0</b><span class="e">Empire</span></div>' +
        '<button type="button" class="swb-x" aria-label="Close the space battle">' + X_SVG + '</button>' +
        '<p class="swb-tip">Esc to close</p>';
      document.body.appendChild(el);
      world = new World(el.querySelector('canvas'), 'battle');
      const sr = el.querySelector('.sr'), se = el.querySelector('.se');
      world.onScore = sc => { sr.textContent = sc.R; se.textContent = sc.E; };
      closeBtn = el.querySelector('.swb-x');
      closeBtn.addEventListener('click', close);
    }
    function open() {
      if (!el) build();
      clearTimeout(timer);
      if (cover) cover.pause(true);
      if (el.hidden) overflow = document.documentElement.style.overflow;
      el.hidden = false;
      document.documentElement.style.overflow = 'hidden';
      world.resize(); world.reset(); world.draw(); world.start();
      void el.offsetWidth;
      el.classList.add('on');
      closeBtn.focus({ preventScroll: true });
      document.addEventListener('keydown', onKey);
      window.addEventListener('resize', onResize);
    }
    function close() {
      if (!el || el.hidden || !el.classList.contains('on')) return;
      el.classList.remove('on');
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
      timer = setTimeout(() => {
        el.hidden = true;
        world.stop();
        document.documentElement.style.overflow = overflow;
        if (cover) cover.pause(false);
      }, reduced() ? 0 : 320);
      btn.focus({ preventScroll: true });
    }
    btn.addEventListener('click', open);
    return { open, close, get world() { return world; } };
  }

  function boot() {
    sprites();
    const cover = initCover();
    const btn = document.querySelector('.fight');
    const battle = btn ? initBattle(btn, cover) : null;
    window.__spacefx = { cover, battle, World };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
