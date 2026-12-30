// Runs scenes on one clock. Every wait goes through here, so pausing, holding while someone types,
// skipping and jumping to midnight can never leave the visitor stuck.
const STOP = Symbol('stop');
export class Director {
  constructor(scenes) { this.scenes = scenes; this.waits = new Set(); this.holds = new Set(); this.token = 0; this.i = -1; this.onScene = null; let last = performance.now();
    const f = n => { const dt = Math.min(n - last, 100); last = n; this.tick(dt); requestAnimationFrame(f); }; requestAnimationFrame(f); }
  get stopped() { return this.holds.size > 0; }
  hold(why, on) { on ? this.holds.add(why) : this.holds.delete(why); }
  tick(dt) { if (this.stopped) return; for (const w of [...this.waits]) { w.left -= dt; if (w.left <= 0) { this.waits.delete(w); w.ok(); } } }
  extend(ms) { for (const w of this.waits) w.left = Math.max(w.left, ms); }
  // like setTimeout, but on the film's clock and forgotten when the scene changes
  after(ms, fn) { const w = { left: ms, ok: fn, no() { } }; this.waits.add(w); }
  halt() { this.token++; for (const w of this.waits) w.no(STOP); this.waits.clear(); }
  finishWait() { for (const w of [...this.waits]) { this.waits.delete(w); w.ok(); } }
  get name() { return this.scenes[this.i]?.name; }
  async play(from = 0) {
    const token = ++this.token; for (const w of this.waits) w.no(STOP); this.waits.clear(); this.holds.delete('typing');
    const ctx = { wait: ms => token !== this.token ? Promise.reject(STOP) : new Promise((ok, no) => this.waits.add({ left: ms, ok, no })), get live() { return token === this.token; } }; ctx.wait.token = token;
    for (this.i = from; this.i < this.scenes.length; this.i++) {
      const s = this.scenes[this.i]; if (s.when && !s.when()) continue; this.onScene && this.onScene(s);
      try { await s.run(ctx); } catch (e) { if (e !== STOP) console.warn(s.name, e); }
      if (token !== this.token) return;
    }
  }
  index(name) { return this.scenes.findIndex(s => s.name === name); }
  goto(name) { return this.play(this.index(name)); }
  skip() { if (this.i < this.scenes.length - 1) this.play(this.i + 1); }
}
