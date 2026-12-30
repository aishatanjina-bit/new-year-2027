// Upbeat score in four layers that share one tempo and loop length, so they cross-fade in time.
// Everything else (whistles, booms, chimes, paper) is synthesised here. Nothing loads or plays until asked.
const LOOP = 8 * 4 * 60 / 124, PAD = .25, LAYERS = ['intro', 'groove', 'build', 'party'];
const N = m => 440 * 2 ** ((m - 69) / 12);
export class Sound {
  constructor(base = '') { this.base = base; this.on = false; this.layer = 'intro'; this.g = {}; this.src = {}; }
  build() {
    const x = this.x = new (window.AudioContext || window.webkitAudioContext)(); this.master = x.createGain(); this.master.gain.value = 0; const lim = x.createDynamicsCompressor(); lim.threshold.value = -8; lim.ratio.value = 10; lim.attack.value = .003; lim.release.value = .22; this.master.connect(lim).connect(x.destination);
    this.music = x.createGain(); this.music.gain.value = .62; this.fx = x.createGain(); this.fx.gain.value = .85; this.music.connect(this.master); this.fx.connect(this.master); for (const k of LAYERS) { const g = this.g[k] = x.createGain(); g.gain.value = 0; g.connect(this.music); }
    const len = x.sampleRate * 2 | 0, ir = x.createBuffer(2, len, x.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 4 * .6; } this.rev = x.createConvolver(); this.rev.buffer = ir; const w = x.createGain(); w.gain.value = .4; this.rev.connect(w).connect(this.master); this.fx.connect(this.rev);
    this.noise = x.createBuffer(1, x.sampleRate * 3, x.sampleRate); const n = this.noise.getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
    this.loading = Promise.all(LAYERS.map(async k => { const r = await fetch(`${this.base}audio/${k}.mp3`); if (!r.ok) throw new Error(k); return [k, await x.decodeAudioData(await r.arrayBuffer())]; })).then(b => { this.buf = Object.fromEntries(b); this.play(); }).catch(() => { });
  }
  play(at = this.x.currentTime + .05) { if (!this.buf) return; for (const k of LAYERS) { const o = this.src[k]; if (o) try { o.stop(at); } catch { } const s = this.src[k] = this.x.createBufferSource(); s.buffer = this.buf[k]; s.loop = true; s.loopStart = PAD; s.loopEnd = PAD + LOOP; s.connect(this.g[k]); s.start(at, PAD); } this.t0 = at; this.mix(.05); }
  mix(fade) { const t = this.x.currentTime; for (const k of LAYERS) { const g = this.g[k].gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(k === this.layer ? 1 : 0, t + fade); } }
  to(layer, fade = 1.1) { if (this.layer === layer) return; this.layer = layer; if (this.x) this.mix(fade); }
  // The moment the fireworks begin: the big arrangement starts on its downbeat.
  drop() { this.layer = 'party'; if (this.x && this.buf) this.play(this.x.currentTime + .02); }
  start() { if (!this.on) this.toggle(); }
  toggle() { if (!this.x) this.build(); this.on = !this.on; const x = this.x, g = this.master.gain; if (this.on) x.resume(); const t = x.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(this.on ? .85 : 0, t + (this.on ? .5 : .25)); if (!this.on) setTimeout(() => { if (!this.on) x.suspend(); }, 350); return this.on; }
  hush(h) { if (this.x && this.on) h ? this.x.suspend() : this.x.resume(); }
  ok() { return this.x && this.on; }
  tone(f0, f1, t, d, v, type = 'sine', pan = 0) { const x = this.x, o = x.createOscillator(), g = x.createGain(), p = x.createStereoPanner(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(1e-4, t + d); p.pan.value = pan; o.connect(g).connect(p).connect(this.fx); o.start(t); o.stop(t + d + .05); return o; }
  hiss(t, d, v, f0, f1, type = 'bandpass', q = 1, attack = .01) { const x = this.x, s = x.createBufferSource(), f = x.createBiquadFilter(), g = x.createGain(); s.buffer = this.noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + attack); g.gain.exponentialRampToValueAtTime(1e-4, t + d); s.connect(f).connect(g).connect(this.fx); s.start(t, Math.random()); s.stop(t + d + .05); }
  chime(m = 86, v = .10, at = 0) { if (!this.ok()) return; const t = this.x.currentTime + at; [[1, 1, 1.1], [2.76, .4, .5], [5.4, .16, .22]].forEach(([k, a, d]) => this.tone(N(m) * k, N(m) * k, t, d, v * a)); }
  sparkle(up = true) { const s = [74, 78, 81, 86, 90, 93, 98]; (up ? s : s.reverse()).forEach((m, i) => this.chime(m, .055, i * .055)); }
  whoosh() { if (this.ok()) this.hiss(this.x.currentTime, .8, .20, 300, 4200, 'bandpass', .8, .35); }
  pop() { if (this.ok()) { const t = this.x.currentTime; this.tone(520, 160, t, .12, .28); this.hiss(t, .10, .22, 3000, 900); } }
  paper() { if (this.ok()) { const t = this.x.currentTime; this.hiss(t, .42, .16, 1500, 5200, 'bandpass', .7, .12); this.hiss(t + .30, .22, .12, 3400, 900, 'bandpass', .9, .02); } }
  whistle(d = 1.2, pan = 0) { if (this.ok()) this.tone(620, 2300, this.x.currentTime, d, .045, 'sine', pan); }
  // the rocket that did not make better decisions
  dud() { if (!this.ok()) return; const t = this.x.currentTime; this.hiss(t, .34, .30, 2600, 500, 'bandpass', .6); const o = this.tone(980, 240, t + .16, .95, .10, 'triangle'), l = this.x.createOscillator(), g = this.x.createGain(); l.frequency.value = 7; g.gain.value = 26; l.connect(g).connect(o.frequency); l.start(t); l.stop(t + 1.3); }
  boom(size = 1, pan = 0, crackle = 0) {
    if (!this.ok()) return; const x = this.x, t = x.currentTime + .10 + .12 * Math.random(); this.tone(96, 32, t, .75, .62 * size, 'sine', pan * .6); this.hiss(t, 1.3, .42 * size, 1700, 120, 'lowpass', .5, .006);
    if (crackle) { const len = x.sampleRate * 1.6 | 0, b = x.createBuffer(1, len, x.sampleRate), d = b.getChannelData(0); for (let i = 0; i < 70 * crackle; i++) { const q = Math.random() ** 1.2 * (len - 900) | 0, a = Math.random() * (1 - q / len); for (let j = 0; j < 240; j++) d[q + j] += (Math.random() * 2 - 1) * a * Math.exp(-j / 34); } const c = x.createBufferSource(), g = x.createGain(), hp = x.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1800; g.gain.value = .15 * size; c.buffer = b; c.connect(hp).connect(g).connect(this.fx); c.start(t + .4); }
  }
  tick(last) { this.chime(last ? 98 : 86, .18); if (this.ok()) this.tone(180, 90, this.x.currentTime, .16, .4); }
}
