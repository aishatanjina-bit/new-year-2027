// Metallic foil confetti: every flake tumbles in 3D and catches one warm light.
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
export class Foil {
  constructor(cv) { this.cv = cv; this.c = cv.getContext('2d'); this.p = []; this.r = []; this.on = false; }
  rain(n = 230) {
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) n = 40; const d = Math.min(devicePixelRatio || 1, 1.75), w = innerWidth, h = innerHeight; this.cv.width = w * d; this.cv.height = h * d; this.d = d; if (w < 700) n = Math.round(n * .6);
    if (this.p.length > 420) return;
    for (let i = 0; i < n; i++) { const z = .45 + Math.random() ** 1.6 * 1.5; this.p.push({ x: Math.random() * w * 1.1 - w * .05, y: -20 - Math.random() * h * .95, z, w: (4 + Math.random() * 5) * z, h: (5 + Math.random() * 9) * z, vx: 0, vy: 60 + Math.random() * 60, a: Math.random() * 6.3, b: Math.random() * 6.3, g: Math.random() * 6.3, va: (Math.random() - .5) * 7, vb: 2 + Math.random() * 6, vg: (Math.random() - .5) * 3, t: Math.random() * 9, hue: Math.random(), end: 0 }); }
    if (!this.on) { this.on = true; this.last = performance.now(); requestAnimationFrame(t => this.step(t)); }
  }
  size() { const d = Math.min(devicePixelRatio || 1, 1.75), w = innerWidth * d | 0, h = innerHeight * d | 0; this.d = d; if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; } if (!this.on) { this.on = true; this.last = performance.now(); requestAnimationFrame(t => this.step(t)); } }
  flake(x, y, vx, vy, z) { return { x, y, z, w: (4 + Math.random() * 5) * z, h: (5 + Math.random() * 9) * z, vx, vy, a: Math.random() * 6.3, b: Math.random() * 6.3, g: Math.random() * 6.3, va: (Math.random() - .5) * 9, vb: 3 + Math.random() * 8, vg: (Math.random() - .5) * 4, t: Math.random() * 9, hue: Math.random(), end: 0, hot: 1 }; }
  // Two party cannons from the lower corners, with a few curling ribbons.
  cannons(n = 170, ribbons = 0) { if (innerWidth < 700) ribbons = Math.ceil(ribbons * .5); if (calm()) n = 26; if (innerWidth < 700) n = Math.round(n * .62); const W = innerWidth, H = innerHeight, k = Math.min(1.25, H / 800); for (let i = 0; i < n && this.p.length < 460; i++) { const L = i % 2, a = (.98 + Math.random() * .42) * (L ? 1 : 1), v = (900 + Math.random() * 1300) * k, z = .5 + Math.random() ** 1.5 * 1.3; this.p.push(this.flake(L ? -10 : W + 10, H * .98, Math.cos(a) * v * (L ? 1 : -1) * Math.min(1, W / 900 + .25), -Math.sin(a) * v, z)); } if (!calm()) for (let i = 0; i < ribbons; i++) { const L = i % 2, v = (900 + Math.random() * 700) * k; this.r.push({ x: L ? 0 : W, y: H * .96, vx: (40 + Math.random() * .9 * W) * (L ? 1 : -1), vy: -v, t: Math.random() * 6, z: .8 + Math.random() * .7, gold: i % 3 > 0 }); } this.size(); }
  burst(x, y, n = 70) { if (calm()) return; for (let i = 0; i < n && this.p.length < 460; i++) { const a = Math.random() * 6.28, v = 120 + Math.random() * 620; const f = this.flake(x, y, Math.cos(a) * v, Math.sin(a) * v - 260, .3 + Math.random() * .7); this.p.push(f); } this.size(); }
  ribbons(c, d, dt, H) { for (const r of this.r) { r.t += dt; const dr = Math.exp(-dt * 1.7); r.vx *= dr; r.vy = r.vy * dr + 190 * dt * r.z; r.vy = Math.min(r.vy, 95 * r.z); r.x += r.vx * dt + Math.sin(r.t * 1.4) * 16 * dt; r.y += r.vy * dt; const n = 30, S = 7 * r.z; let px, py; c.lineCap = 'round'; for (let i = 0; i <= n; i++) { const ph = i * .62 + r.t * 5, x = r.x + Math.sin(ph) * 9 * r.z * Math.min(1, i / 5) + Math.sin(i * .14 + r.t) * i * .9, y = r.y - i * S * .72 + Math.cos(ph) * 3; if (i) { const f = Math.cos(ph), l = .35 + .65 * Math.abs(f), hi = Math.max(0, f) ** 8; const b = r.gold ? [214, 154, 66] : [150, 28, 44]; c.strokeStyle = `rgb(${b.map(v => Math.min(255, v * l + 190 * hi) | 0)})`; c.lineWidth = (1.2 + 3.6 * Math.abs(f)) * r.z; c.setTransform(d, 0, 0, d, 0, 0); c.beginPath(); c.moveTo(px, py); c.lineTo(x, y); c.stroke(); } px = x; py = y; } } this.r = this.r.filter(r => r.y - 200 < H); }
  step(t) {
    const dt = Math.min((t - this.last) / 1000, .04); this.last = t; const { c, d } = this, W = innerWidth, H = innerHeight; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.cv.width, this.cv.height);
    this.ribbons(c, d, dt, H);
    for (const p of this.p) {
      p.t += dt; p.a += p.va * dt; p.b += p.vb * dt; p.g += p.vg * dt; const face = Math.cos(p.b), drag = .55 + .6 * Math.abs(face); p.vy += (115 * p.z * (1.6 - drag) - p.vy) * dt * 1.6; p.vx += (Math.sin(p.t * 1.3 + p.hue * 9) * 46 * p.z - p.vx) * dt * 1.5; p.x += p.vx * dt; p.y += p.vy * dt;
      const ca = Math.cos(p.a) * .35 + .65, sp = Math.max(0, Math.cos(p.b * 1 + p.a * .6)) ** 14, lum = .22 + .5 * Math.abs(face) + 1.4 * sp; const base = p.hue < .62 ? [222, 163, 74] : p.hue < .88 ? [240, 214, 164] : [140, 26, 40];
      const k = v => Math.min(255, v * lum + 210 * sp) | 0; const cg = Math.cos(p.g), sg = Math.sin(p.g); c.setTransform(cg * d * ca, sg * d * ca, -sg * d * face, cg * d * face, p.x * d, p.y * d);
      c.globalAlpha = p.z > 1.55 ? .55 : 1; c.fillStyle = `rgb(${k(base[0])},${k(base[1])},${k(base[2])})`; c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); if (p.z > 1.55) { c.globalAlpha = .22; c.fillRect(-p.w * .68, -p.h * .68, p.w * 1.36, p.h * 1.36); }
    }
    c.globalAlpha = 1; this.p = this.p.filter(p => p.y < H + 40); if (this.p.length || this.r.length) requestAnimationFrame(t => this.step(t)); else { this.on = false; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.cv.width, this.cv.height); }
  }
}
