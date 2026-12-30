import { Engine } from './engine.js';
import { Director } from './director.js';
import { Foil } from './foil.js';
import { Sound } from './audio.js';
import { gift, clockOffset, online, track } from './net.js';
import { TEXT, GIFT, ENDING } from './content.js';
// the wish maker is fetched only when somebody wants it
const maker = () => import('./gift.js'); let made = null;

const $ = id => document.getElementById(id), NY = window.NY || {}, base = '';
const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches, small = Math.min(screen.width, screen.height) < 700 || (navigator.deviceMemory || 8) < 4, WIDE = () => innerWidth > innerHeight;
const stage = $('stage'), live = $('live'), env = $('env'), book = $('book'), FRAMES = 56;

// ---- time: everyone counts to the same instant, midnight in Dhaka (UTC+6) -----------------------
const TARGET = Date.UTC(2026, 11, 31, 18, 0, 0); let offset = 0; const now = () => Date.now() + offset, left = () => TARGET - now(), isNew = () => left() <= 0;
const HASH = location.hash, WISH = location.pathname.match(/\/wish\/([A-Za-z0-9_-]{22})\/?$/)?.[1] || null;
if (HASH === '#after') offset = TARGET + 6e4 - Date.now(); else if (HASH !== '#midnight') clockOffset().then(o => { offset = o; });
const rehearse = () => { offset = TARGET - 32000 - Date.now(); S.rang = false; F.goto('countdown'); };

// ---- session state: the name lives in this tab and nowhere else ----------------------------------
const S = { name: '', rang: false, gift: null, at: [.5, .5] };
const mem = { get: () => { try { return sessionStorage.getItem('ny27-name') || ''; } catch { return ''; } }, set: v => { try { sessionStorage.setItem('ny27-name', v); } catch { } } };
S.name = mem.get(); const clean = s => s.normalize('NFC').replace(/[\u0000-\u001f\u007f\u200b\u200e\u200f\u2028-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40);

// ---- visuals and sound --------------------------------------------------------------------------
let fx = null; const none = () => null, noFx = { to: none, snap: none, show: none, clear: none, launch: none, salvo: none, fan: none, word: none, scatter: none, guide: none, lanterns: none, spark: none, tap: none, start: none, toWorld: () => [0, 0], cur: {}, look: {} };
try { fx = new Engine($('sky'), { base, reduced, small }); } catch { document.body.classList.add('still'); fx = noFx; }
const sound = new Sound(base), foil = new Foil($('foil'));
fx.onBurst = s => { if (s.type === 'dud') return sound.dud(); sound.boom(Math.min(1.05, s.light * (s.size < .5 ? .5 : .95)), (s.x - (fx.cur.x || 0)) * .9, s.type === 'crackle' ? 1.6 : s.type === 'willow' || s.type === 'kamuro' ? .9 : .3); };
fx.onRise = s => { if (s.whistle || Math.random() < .16) sound.whistle(s.life, (s.x - (fx.cur.x || 0)) * .8); };
addEventListener('resize', () => fx.resize && fx.resize());
const LOOK = {
  night: { exp: 1, def: 0, city: .95, y: .06, x: -.05, z: 1.14, fw: 1, dust: 1.5, glow: .55, vig: .8, beam: 0 },
  city: { exp: 1.05, def: 0, city: .9, y: .05, x: .02, z: 1, fw: 1, dust: 1, glow: 1, vig: .65, beam: 0 },
  soft: { exp: 1, def: 1, city: .62, y: .10, x: .05, z: 1.12, fw: .8, dust: 1.6, glow: 1.1, vig: .7, beam: 0 },
  party: { exp: 1.1, def: 0, city: 1, y: .03, x: .04, z: 1, fw: 1, dust: .8, glow: 1.15, vig: .55, beam: 1 },
  clock: { exp: 1, def: .9, city: .6, y: .22, x: 0, z: 1.06, fw: .8, dust: 1.2, glow: 1, vig: .7, beam: .5 },
  show: { exp: 1.06, def: 0, city: .85, y: 0, x: 0, z: 1, fw: 1, dust: .15, glow: 1, vig: .55, beam: 0 },
};
const look = (n, s, o = {}) => fx.to({ ...LOOK[n], ...(n === 'show' && WIDE() ? { x: .2, y: .09 } : {}), ...o }, s);

// ---- words: gold dust gathers into the lettering, then the type itself lights up -------------------
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
const btn = (text, fn, cls = 'act') => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', fn); return b; };
const tell = t => { live.textContent = t; };
function put(node, text) { for (const p of text.split(/(\p{Extended_Pictographic}\uFE0F?)/u)) if (p) node.append(/\p{Extended_Pictographic}/u.test(p) && !/^\d/.test(p) ? el('span', 'emo', p) : document.createTextNode(p)); return node; }
const lines = (...l) => { const n = el('p', 'say'); for (const [t, c] of l) n.append(put(el('span', c || ''), t)); return n; };
const clear = () => { for (const n of [...stage.children]) if (!n.classList.contains('sr') && !n.classList.contains('out')) { if (n._w) for (const w of n._w) fx.scatter(w); n.classList.add('out'); setTimeout(() => n.remove(), 900); } };
const mode = c => { stage.className = c || ''; };
const wake = (n, src) => { (n._w ||= []).push(fx.word(n, { src: src || S.at })); const go = () => n.classList.add('on'); if (reduced || fx === noFx) go(); else D.after(900, go); };
async function phrase(ctx, node, hold, src) { stage.append(node); wake(node, src); tell(node.textContent); sound.sparkle(); await ctx.wait(900 + hold); }
const say = (ctx, text, hold = 2600, src) => phrase(ctx, lines([text]), hold, src);
// where a DOM point sits, for sparks that start there
const at = (x, y) => { S.at = [x / innerWidth, 1 - y / innerHeight]; };

// ---- the spark: flies a path, and in the entrance it lights the city as it passes -------------------
const smooth = k => k * k * (3 - 2 * k);
function entranceFlight(T) { // out of the visitor's name, up and round, then low across the skyline
  const [sx, sy] = fx.toWorld(S.at[0] * innerWidth, (1 - S.at[1]) * innerHeight), hw = Math.min(1.2, fx.halfWidth ? fx.halfWidth() * 1.25 : 1); fx.look.wake = fx.cur.wake = -hw - .75; const y0 = WIDE() ? .30 : .36;
  fx.guide((a, k) => { let x, y; if (k < .34) { const q = smooth(k / .34), an = q * 5.2; x = sx + (-hw - sx) * q * q + Math.sin(an) * .16 * (1 - q); y = sy + (y0 - sy) * q + Math.sin(an * .9) * .13; } else { const q = (k - .34) / .66; x = -hw + (2 * hw + .25) * smooth(q); y = y0 + .10 * Math.sin(q * 11) * (1 - q * .4) + .12 * q; fx.look.wake = fx.cur.wake = x + .34 + q * .55; } return [x, y]; }, T);
}
const littleSpark = (from, to, T = 1.5) => { const a = fx.toWorld(...from), b = fx.toWorld(...to); fx.guide((_, k) => { const q = smooth(k), s = Math.sin(k * Math.PI); return [a[0] + (b[0] - a[0]) * q + s * .16 * Math.sin(k * 7), a[1] + (b[1] - a[1]) * q + s * .20]; }, T); };

// ---- envelope -----------------------------------------------------------------------------------
const frames = []; let framesReady = null; const ec = env.querySelector('canvas').getContext('2d');
const loadEnvelope = () => framesReady ||= Promise.all([...Array(FRAMES).keys()].map(i => { const im = new Image(); im.decoding = 'async'; im.src = `${base}img/env/${String(i).padStart(2, '0')}.webp`; frames[i] = im; return im.decode().catch(() => { frames[i] = null; }); }));
function drawEnvelope(p) { const f = p * (FRAMES - 1), i = frames[Math.round(f)] || frames.find(Boolean); if (!i) return; ec.clearRect(0, 0, 720, 720); ec.drawImage(i, 0, 0); }
// the visitor's card: a signature, an ornamented line and one large gold phrase
const SWASH = 'M100 -3C99 4 92 9.6 78 10.4 60 11.3 46 7.6 28 8 17 8.2 8 9.8 0 13.4 8 8.8 17 6.7 28 6.3 46 5.7 60 9.1 77 8.3 89 7.7 97 3.4 100 -3Z';
const GOLDLINE = 'M1 9.6C22 3.6 52 1.6 78 3.4 86 4 93 5 99 6.8 92 5.9 85 5.3 78 4.9 52 3.4 24 5 1 9.6Z';
const stroke = (cls, d) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 100 14'); s.setAttribute('preserveAspectRatio', 'none'); s.setAttribute('class', cls); p.setAttribute('d', d); s.append(p); return s; };
function signCard(ink, [name, mid, big, star]) {
  const n = el('span', 'c-name'), t = el('span', 'c-ink', name), m = el('span', 'c-mid'), y = el('span', 'c-big'), g = el('span', 'c-gold', big); n.append(t, stroke('c-swash', SWASH)); m.append(el('i', 'c-orn'), el('span', '', mid), el('i', 'c-orn r')); const u = el('span', 'c-under'); u.append(g, stroke('c-line', GOLDLINE)); y.append(u, el('span', 'c-star', star)); ink.classList.add('card'); ink.append(n, m, y);
  let z = 13.5; do { n.style.setProperty('--nm', z + 'cqw'); z -= .5; } while (z > 5.5 && t.offsetWidth > ink.clientWidth * .78); if (t.offsetWidth > ink.clientWidth * .84) n.classList.add('long');
}
const cardFonts = n => Promise.all([document.fonts.load('400 40px "Alex Brush"', n), document.fonts.load('italic 800 40px "Card Serif"'), document.fonts.load('italic 500 40px "Card Serif"')]).catch(() => { });
async function envelope(ctx, words, hold) {
  const [a, b] = words; if (words.length > 2) cardFonts(a);
  await Promise.race([loadEnvelope(), ctx.wait(3500)]); look('soft', 1.6); drawEnvelope(0); $('ink').replaceChildren(); $('ink').classList.remove('card'); env.className = 'on'; const r = env.querySelector('.fly').getBoundingClientRect(); littleSpark([innerWidth * .5, innerHeight * .12], [r.left + r.width / 2, r.top + r.height * .5], 1.5); sound.whoosh(); await ctx.wait(1650);
  env.classList.add('glow'); sound.sparkle(); const T = 3000; let popped = false; for (let e = 0; e < T; e += 24) { const p = e / T; drawEnvelope(p); if (p > .26 && !popped) { popped = true; foil.burst(r.left + r.width / 2, r.top + r.height * .42, 80); sound.pop(); sound.chime(93, .12, .1); } await ctx.wait(24); } drawEnvelope(1);
  const ink = $('ink'); if (words.length > 2) { await Promise.race([cardFonts(a), ctx.wait(1500)]); signCard(ink, words); } else ink.append(put(el('span', ''), a), put(el('b', ''), b)); requestAnimationFrame(() => requestAnimationFrame(() => env.classList.add('read'))); tell(words.join(' ')); sound.chime(86, .14, .25); sound.chime(90, .14, .4); sound.chime(98, .14, .55); await ctx.wait(hold); env.classList.add('away'); sound.whoosh(); await ctx.wait(650);
}

// ---- countdown ----------------------------------------------------------------------------------
const parts = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60]; }, two = n => String(n).padStart(2, '0');
let clockEl = null, finalEl = null, lastSec = -1;
function tickClock() {
  const ms = left(), p = parts(ms), s = Math.max(0, Math.ceil(ms / 1000)), mini = $('mini'), show = S.mini && !clockEl && !finalEl && ms > 0; mini.hidden = !show; if (show) mini.textContent = `${p[0] ? p[0] + 'd ' : ''}${two(p[1])}:${two(p[2])}:${two(p[3])} to 2027`;
  if (clockEl) [...clockEl.querySelectorAll('b')].forEach((b, i) => { const v = i ? two(p[i]) : String(p[i]); if (b.textContent !== v) b.textContent = v; });
  if (s !== lastSec) { lastSec = s; if (finalEl && s > 0 && s <= 10) { finalEl.replaceChildren(el('i', '', String(s))); tell(String(s)); sound.tick(s === 1); } }
  // midnight belongs to the main film; someone opening a gift or writing one is left in peace
  const free = S.started && S.name && !S.gift && !$('gift').open; if (free && ms > 0 && ms < 21000 && D.name !== 'countdown') { closePanels(); F.goto('countdown'); } if (free && ms <= 0 && !S.rang && S.wasBefore) { S.rang = true; if (D.name !== 'countdown') { closePanels(); F.goto('fireworks'); } }
}
setInterval(tickClock, 100);

// the picture may still be arriving on a slow connection; the night sky and gold dust hold the moment
let picturesReady = null; const assets = async ctx => { let d = false; picturesReady.then(() => { d = true; }); for (let t = 0; !d && t < 12000; t += 100) await ctx.wait(100); };

// ---- scenes -------------------------------------------------------------------------------------
const fresh = () => { if (!F.holds.has('user')) fx.start(); clear(); mode(''); env.classList.add('away'); setTimeout(() => { if (env.classList.contains('away')) env.className = ''; }, 700); book.classList.remove('on'); $('turn').hidden = true; $('letter').classList.remove('on'); clockEl = finalEl = null; fx.clearing = false; };
const sendBtn = extra => { const b = btn('Send Someone a Little Happiness ❤️', () => { extra?.(); S.muted = true; musicOn(false); open('gift'); }); b.classList.add('beat'); return b; };
async function grand(ctx) { // the big one
  fresh(); S.mini = !S.gift; look('show', isNew() ? .6 : 1.4); fx.lanterns(false); sound.drop(); fx.show('off'); S.at = [.5, WIDE() ? .66 : .68];
  const h = lines([TEXT.fireworks[0]], [TEXT.fireworks[1], 'big']); h.classList.add('grand'); mode('high'); fx.launch({ instant: true, type: 'kamuro', x: 0, y: .74, size: 1.3, colors: ['white', 'gold'] }); fx.launch({ instant: true, delay: .2, type: 'chrys', x: -.66, y: .56, colors: ['champagne', 'gold'] }); fx.launch({ instant: true, delay: .38, type: 'chrys', x: .68, y: .58, colors: ['gold', 'ember'] }); fx.salvo(6); fx.show('grand'); foil.cannons(120);
  await ctx.wait(350); let r = null; if (S.gift && !G().preview) { const w = el('div', 'gala'); r = el('div', 'row fade'); r.inert = true; r.append(sendBtn(() => track.feature('gift_back'))); w.append(h, r); stage.append(w); maker().catch(() => { }); } else stage.append(h); wake(h); tell('Happy New Year 2027!'); await ctx.wait(1600); if (r) { r.inert = false; r.classList.add('on'); } await ctx.wait(2600); hint(); fx.fan(); await ctx.wait(3200); fx.salvo(6); await ctx.wait(4600); clear(); await ctx.wait(700); fx.salvo(5); await ctx.wait(1900);
}
let hinted = false; function hint() { if (hinted) return; hinted = true; const n = $('hint'); n.textContent = matchMedia('(pointer:coarse)').matches ? 'Tap the sky' : 'Click the sky'; n.classList.add('on'); setTimeout(() => n.classList.remove('on'), 5200); }
async function entrance(ctx, text) { fresh(); S.mini = false; fx.show('off'); fx.lanterns(false); look('night', 1); const T = 5.6; entranceFlight(T); sound.to('intro', .6); sound.whoosh(); mode('high'); await ctx.wait(500); await say(ctx, text, 2500); look('city', 3); await ctx.wait(700); clear(); fx.launch({ type: 'chrys', x: -.55, size: .7, rise: .9, colors: ['champagne', 'gold'] }); fx.launch({ type: 'peony', x: .5, size: .65, delay: .3, rise: .9, colors: ['white', 'gold'] }); if (isNew()) fx.salvo(4); fx.look.wake = fx.cur.wake = 9; await ctx.wait(1500); }

// the ending: once a wish is made and its page is closed, a thank you, a last firework and a quiet sky
const goodbye = { name: 'goodbye', when: () => S.bye, async run(ctx) {
  S.bye = false; fresh(); mode('high'); fx.show('off'); fx.lanterns(false); look('show', 2.4, { y: WIDE() ? .13 : .03, beam: 0 }); S.at = [.5, .4]; await ctx.wait(500); fx.lanterns(true);
  await say(ctx, ENDING.thanks(made?.shared), 2500, [.5, .3]); clear(); fx.launch({ type: 'kamuro', x: 0, y: .62, size: 1.45, rise: 1.1, whistle: true, colors: ['white', 'gold'], free: true }); await ctx.wait(1200);
  const n = lines([ENDING.bye(isNew()), 'sub'], [S.gift ? S.gift.to : S.name, 'gold big2']), r = el('div', 'row fade'), w = el('div', 'end'); r.append(btn('Send a Wish to Someone Else', () => open('gift', made?.shared), 'act quiet')); r.inert = true; w.append(n, r); stage.append(w); wake(n, [.5, .62]); tell(`${n.firstChild.textContent} ${n.lastChild.textContent}`); sound.sparkle();
  await ctx.wait(1500); fx.launch({ type: 'chrys', x: -.7, y: .5, size: .7, colors: ['champagne', 'gold'], free: true }); fx.launch({ type: 'chrys', x: .72, y: .54, size: .7, delay: .3, colors: ['gold', 'ember'], free: true });
  await ctx.wait(1600); r.inert = false; r.classList.add('on'); S.ended = true; } };
const film = [
  { name: 'name', when: () => !S.name, async run(ctx) { // the film starts only once we know who it is for
      fresh(); fx.show('off'); look('night', 1.5); fx.look.wake = fx.cur.wake = -9; await ctx.wait(120);
      const f = el('form', 'ask'), q = put(el('label', 'say on'), "Hey! What's your name? ✨"), i = el('input', 'field'), row = el('div', 'row'), note = el('p', 'note'); i.id = 'name'; q.htmlFor = 'name'; i.maxLength = 40; i.placeholder = 'Enter your name...'; i.autocomplete = 'off'; i.spellcheck = false; i.enterKeyHint = 'done'; i.setAttribute('autocapitalize', 'words'); note.id = 'name-note'; note.setAttribute('role', 'status'); i.setAttribute('aria-describedby', 'name-note');
      const go = el('button', 'act', 'Continue'); go.type = 'submit'; row.append(go); f.append(q, i, row, note); let len = 0; const m = document.createElement('canvas').getContext('2d');
      i.addEventListener('input', () => { note.textContent = ''; const r = i.getBoundingClientRect(); m.font = getComputedStyle(i).font; const [x, y] = fx.toWorld(r.left + r.width / 2 + Math.min(r.width / 2, m.measureText(i.value).width / 2), r.top + r.height * .55); fx.spark(x, y, i.value.length > len ? 9 : 4, { v: .16, vy: .05, life: .9, size: 5 }); len = i.value.length; });
      f.addEventListener('submit', e => { e.preventDefault(); const v = clean(i.value); if (!v) { note.textContent = 'Enter your name to begin.'; i.focus(); return; } const r = i.getBoundingClientRect(); at(r.left + r.width / 2, r.top + r.height / 2); const [x, y] = fx.toWorld(r.left + r.width / 2, r.top + r.height / 2); fx.spark(x, y, 90, { v: .42, vy: .1, life: 1.5, size: 6, r: .10 }); i.blur(); mem.set(v); S.wasBefore = !isNew(); S.name = v; track.feature('name'); if (!S.muted) musicOn(true); resume(); if (HASH === '#midnight') rehearse(); });
      f.classList.add('fade'); stage.append(f); requestAnimationFrame(() => f.classList.add('on')); tell(q.textContent); if (matchMedia('(hover:hover) and (pointer:fine)').matches) i.focus({ preventScroll: true }); while (!S.name) await ctx.wait(80); clear(); await ctx.wait(350); } },
  { name: 'newyear', when: () => isNew(), async run(ctx) { await assets(ctx); fx.look.wake = fx.cur.wake = 9; await grand(ctx); fx.show('off'); fx.to({ exp: 0 }, .7); await ctx.wait(900); fx.clear(); S.at = [.5, .5]; } },
  { name: 'entrance', async run(ctx) { await assets(ctx); loadEnvelope(); await entrance(ctx, TEXT.entrance); } },
  { name: 'greeting', async run(ctx) { fresh(); sound.to('groove', 1); look('city', 2, { y: .08 }); fx.lanterns(true); mode('high'); const [a, b] = TEXT.greeting(S.name); await phrase(ctx, lines([a, 'gold big2'], [b, 'sub']), 3000, [.5, .35]); clear(); await ctx.wait(600); } },
  { name: 'funny', async run(ctx) { // one rocket makes a poor decision, the next makes a very good one
      fresh(); mode('high'); fx.show('off'); look('city', 1.5, { y: .04 }); const n = lines([TEXT.funny[0]]); stage.append(n); wake(n); tell(TEXT.funny.join(' ')); fx.launch({ type: 'dud', x: -.16, y: .44, wob: .016, rise: 1.7, whistle: true, size: 1 }); await ctx.wait(3500);
      const b = lines([TEXT.funny[1], 'sub']); n.classList.add('up'); n.append(...b.childNodes); requestAnimationFrame(() => { (n._w ||= []).push(fx.word(n.lastChild, { src: S.at })); n.lastChild.classList.add('late'); D.after(700, () => n.lastChild.classList.add('on')); }); fx.launch({ type: 'kamuro', x: .34, y: .38, size: 1.05, rise: 1.1, whistle: true, colors: ['white', 'gold'], free: true }); fx.launch({ type: 'palm', x: -.66, y: .36, delay: .35, size: .8, colors: ['gold', 'ember'], free: true }); fx.launch({ type: 'chrys', x: .86, y: .40, delay: .6, size: .7, colors: ['burgundy', 'gold'], free: true }); await ctx.wait(3900); clear(); await ctx.wait(500); } },
  { name: 'envelope', async run(ctx) { fresh(); await envelope(ctx, TEXT.envelope(S.name), 2900); } },
  { name: 'celebrate', async run(ctx) { fresh(); look('party', 1); fx.lanterns(true); sound.to('party', .35); foil.cannons(170, 9); sound.pop(); fx.show('sustain'); tell('Golden confetti, lights and lanterns.'); await ctx.wait(1500); foil.cannons(120); sound.pop(); await ctx.wait(1700); fx.salvo(4); foil.rain(90); await ctx.wait(3100); } },
  { name: 'countdown', when: () => !isNew(), async run(ctx) {
      fresh(); S.mini = true; fx.show('off'); fx.lanterns(true); look('clock', 1.8); sound.to('build', .8); const w = el('div', 'wide'); clockEl = el('div', ''); clockEl.id = 'clock'; clockEl.setAttribute('role', 'timer'); clockEl.setAttribute('aria-label', 'Time until the New Year in Bangladesh'); for (const u of ['Days', 'Hours', 'Minutes', 'Seconds']) { const d = el('div'); d.append(el('b', '', '0'), el('span', '', u)); clockEl.append(d); } tickClock(); const n = el('p', 'note', TEXT.countdown[0]); w.append(clockEl, n); w.classList.add('fade'); stage.append(w); requestAnimationFrame(() => w.classList.add('on'));
      let t = 0; while (left() > 10050) { await ctx.wait(100); t += 100; if (left() > 9e4 && t === 1900) { n.classList.add('wink'); n.replaceChildren(); put(n, TEXT.countdown[1]); sound.pop(); } if (left() > 9e4 && t >= 3300) { clear(); clockEl = null; await ctx.wait(250); return; } }
      w.classList.add('out'); clockEl = null; look('clock', 5, { exp: .55, city: .35 }); finalEl = el('div', 'wide'); finalEl.id = 'final'; stage.append(finalEl); while (left() > 0) await ctx.wait(30); S.rang = true; finalEl.remove(); finalEl = null; } },
  { name: 'fireworks', run: grand },
  { name: 'final', async run(ctx) {
      fresh(); track.complete(); maker().catch(() => { }); mode('high'); fx.show('sustain'); fx.lanterns(true); look('show', 2, { y: WIDE() ? .13 : .03, beam: .5 }); fx.clearing = true; const n = lines(...TEXT.final.map(t => [t, 'late'])), w = el('div', 'end'), r = el('div', 'row fade'), note = el('p', 'note'); n.classList.add('triple'); note.setAttribute('role', 'status'); const go = sendBtn(); r.append(go); r.inert = true; w.append(n, r, note); stage.append(w); tell(n.textContent);
      for (const s of n.children) { (w._w ||= []).push(fx.word(s, { src: [.5, .3] })); D.after(650, () => s.classList.add('on')); sound.sparkle(); fx.salvo(2); await ctx.wait(1500); }
      await ctx.wait(500); r.inert = false; r.classList.add('on'); S.ended = true; } },
  goodbye,
];

// ---- what someone sees when they open a gift ---------------------------------------------------------
let album = null; const G = () => S.gift;
async function fetchGift(token) {
  const r = await gift.load(token); if (!r.ok) throw Object.assign(new Error(), { gone: r.status === 404 }); const g = { from: r.from, to: r.to, message: r.message, token, photos: r.photos.map(p => ({ ...p, image: null })) };
  const get = async i => { const { picture } = await import('./engine.js'); for (let n = 0; n < 4; n++) try { g.photos[i].image = await picture(gift.photo(token, i)); g.arrived?.(i); return; } catch { await new Promise(z => setTimeout(z, 500 * (n + 1))); } g.photos[i].lost = true; g.arrived?.(i); };
  g.loading = get(0).then(() => { (async () => { const q = g.photos.map((_, i) => i).slice(1), w = async () => { while (q.length) await get(q.shift()); }; await Promise.all([w(), w()]); })(); }); return g;
}
const reading = t => Math.min(32000, 5200 + t.split(/\s+/).length * 420);
// The letter is drawn as one picture. As live text over the moving sky, some browsers dropped the lower lines after a moment.
const pieces = t => typeof Intl.Segmenter === 'function' ? [...new Intl.Segmenter().segment(t)].map(x => x.segment) : [...t];
function foldLines(c, text, w) {
  const out = []; for (const para of text.split('\n')) { let l = ''; for (let word of para.trim().split(/\s+/)) { const n = l ? l + ' ' + word : word; if (c.measureText(n).width <= w) { l = n; continue; } if (l) out.push(l); l = ''; if (c.measureText(word).width > w) { for (const ch of pieces(word)) { if (l && c.measureText(l + ch).width > w) { out.push(l); l = ''; } l += ch; } } else l = word; } out.push(l); } return out;
}
const PAD = 56; let paper = null; const loadPaper = () => paper ||= Object.assign(new Image(), { src: `${base}img/paper.webp` });
function drawLetter() {
  const page = $('page'), sheet = $('sheet'), W = sheet.clientWidth, H = sheet.clientHeight; if (!W || !S.gift?.message) return; const k = Math.min(3, Math.max(2, devicePixelRatio || 1)), c = page.getContext('2d'), padX = W * .10, padY = Math.min(W * .10, H * .09), w = W - padX * 2, room = H - padY * 2, sans = 'Fraunces,"Tiro Bangla",Georgia,serif';
  page.width = Math.round((W + PAD * 2) * k); page.height = Math.round((H + PAD * 2) * k); c.setTransform(k, 0, 0, k, PAD * k, PAD * k); if (paper?.naturalWidth) { c.save(); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 36 * k; c.shadowOffsetY = 22 * k; c.drawImage(paper, 0, 0, W, H); c.restore(); } c.fillStyle = '#34150f'; c.textBaseline = 'alphabetic'; let f, body, sign, total; const msg = G().message;
  // dozens of line breaks would make the writing tiny: then blank lines go first, and after that the breaks themselves
  for (const text of [msg, msg.replace(/\n\s*\n/g, '\n'), msg.replace(/\s*\n\s*/g, ' ')]) { for (f = Math.min(W * .072, 46); ; f *= .965) { c.font = `500 ${f}px ${sans}`; body = foldLines(c, text, w); c.font = `italic 500 ${f * 1.05}px ${sans}`; sign = foldLines(c, GIFT.sign(G().from), w); total = body.length * f * 1.46 + f * .9 + sign.length * f * 1.36; if (total <= room || f < 5) break; } if (f >= 11) break; }
  let y = padY + Math.max(0, (room - total) / 2) + f * 1.08; c.font = `500 ${f}px ${sans}`; c.textAlign = 'left'; for (const l of body) { c.fillText(l, padX, y); y += f * 1.46; } y += f * .9; c.font = `italic 500 ${f * 1.05}px ${sans}`; c.textAlign = 'right'; for (const l of sign) { c.fillText(l, W - padX, y); y += f * 1.36; } page.dataset.lines = body.length; page.dataset.size = f.toFixed(1);
}
addEventListener('resize', () => { if ($('letter').classList.contains('on')) drawLetter(); });
const giftFilm = [
  { name: 'gift-open', async run(ctx) { await assets(ctx); fx.look.wake = -9; loadEnvelope(); loadPaper(); S.at = [.5, .5]; await entrance(ctx, GIFT.open(G().to)); mode('high'); fx.lanterns(true); look('city', 2, { y: .08 }); await say(ctx, GIFT.tease, 2300, [.5, .35]); clear(); await ctx.wait(500); } },
  { name: 'gift-envelope', async run(ctx) { fresh(); sound.to('groove', 1); await envelope(ctx, GIFT.envelope, 2300); if (G().loading) { let t = 0, done = false; G().loading.then(() => { done = true; }); while (!done && t < 25000) { if (t === 800) { const n = el('p', 'note', 'Unwrapping your photos...'); stage.append(n); } await ctx.wait(200); t += 200; } clear(); } } },
  { name: 'gift-album', when: () => G().photos.length > 0, async run(ctx) {
      fresh(); fx.show('off'); fx.lanterns(false); if (!album) { const { Album } = await import('./album.js'); try { album = new Album($('album'), { base, small, reduced }); } catch { return plainAlbum(ctx); } } else album.destroy(); const me = G(); await album.fill(me.photos, { to: me.to, from: me.from }); me.arrived = i => album.place(i, me.photos[i]); me.photos.forEach((p, i) => { if ((p.image || p.lost) && !album.placed.has(i)) album.place(i, p); }); album.start(); book.classList.add('on'); $('turn').hidden = false; $('turn').classList.remove('live'); D.after(1100, () => { fx.running = false; }); let quiet = 0, moved = 0; const poke = () => { quiet = 7000; };
      const label = () => { const i = album.page, p = G().photos[i]; $('where').textContent = `${i + 1} of ${G().photos.length}`; $('back').disabled = i <= 0; tell(`Photo ${i + 1} of ${G().photos.length}. ${p.caption || ''}`); }; album.onTurn = () => sound.paper(); album.onPage = () => { moved = 0; label(); }; album.onTouch = poke; $('next').onclick = () => { poke(); if (!album.step(1)) S.closeBook = true; }; $('back').onclick = () => { poke(); album.step(-1); }; S.closeBook = false; S.keys = d => { poke(); if (!album.step(d) && d > 0) S.closeBook = true; };
      tell(`A photo album for ${G().to}`); await ctx.wait(2300); album.open(); sound.sparkle(); await ctx.wait(2000); $('turn').classList.add('live'); const dwell = () => { const c = album.wide() ? [album.page, album.page + 1].map(i => G().photos[i]?.caption || '').join(' ') : G().photos[album.page].caption || ''; return 3300 + c.split(/\s+/).length * 220 + (album.wide() && album.page > 0 && album.page < G().photos.length - 1 ? 1600 : 0); };
      while (!S.closeBook) { await ctx.wait(100); if (quiet > 0) { quiet -= 100; continue; } moved += 100; if (moved > dwell() && album.waiting() && moved < 20000) continue; if (moved > dwell()) { if (album.last) break; album.step(1); } } S.keys = null; $('turn').hidden = true; album.close(); sound.paper(); await ctx.wait(900); fx.start(); book.classList.remove('on'); await ctx.wait(700); album.stop(); } },
  { name: 'gift-message', async run(ctx) {
      fresh(); look('soft', 1.6); const L = $('letter'), m = $('msg'), s = $('sign'); m.textContent = G().message; s.replaceChildren(); put(s, GIFT.sign(G().from)); loadPaper(); await Promise.race([Promise.all([paper.decode(), document.fonts.load('500 40px Fraunces, "Tiro Bangla"', 'Aa' + G().message), document.fonts.load('italic 500 40px Fraunces, "Tiro Bangla"', 'Aa' + G().from)]).catch(() => { }), ctx.wait(1500)]); drawLetter(); L.classList.add('on'); sound.paper(); tell(`${G().message} With love, ${G().from}`); foil.burst(innerWidth / 2, innerHeight * .5, 40); await ctx.wait(reading(G().message)); L.classList.remove('on'); await ctx.wait(700); } },
  { name: 'fireworks', run: grand },
  { name: 'gift-final', async run(ctx) { fresh(); mode('high'); fx.show('sustain'); fx.clearing = true; look('show', 2, { y: WIDE() ? .13 : .03, beam: .4 }); fx.lanterns(true); const p = G().preview; const t = p ? 'That is what they will see.' : GIFT.back, n = lines([t]), r = el('div', 'row fade'), w = el('div', 'end'); w.append(n, r); stage.append(w); (w._w ||= []).push(fx.word(n, { src: [.5, .3] })); D.after(800, () => n.classList.add('on')); tell(t); sound.sparkle(); r.inert = true; await ctx.wait(1700); r.inert = false; if (p) r.append(btn('Back to my gift', leaveGift)); else r.append(btn(GIFT.again, () => { track.feature('gift_back'); open('gift'); })); requestAnimationFrame(() => r.classList.add('on')); S.ended = true; } },
  goodbye,
];
async function plainAlbum(ctx) { for (const p of G().photos.filter(p => p.image)) { const n = el('figure', 'fade'), i = document.createElement('canvas'); i.width = p.image.width; i.height = p.image.height; i.getContext('2d').drawImage(p.image, 0, 0); n.append(i); if (p.caption) n.append(el('figcaption', '', p.caption)); stage.append(n); requestAnimationFrame(() => n.classList.add('on')); tell(p.caption || 'Photo'); await ctx.wait(4200); clear(); await ctx.wait(700); } }
// leaving a preview returns to wherever the maker was opened from
function leaveGift() { S.gift = S.outer || null; S.outer = null; fx.clear(); fresh(); if (S.gift) R.goto('gift-final'); else F.goto('final'); open('gift'); }

const F = new Director(film), R = new Director(giftFilm); const D = { get cur() { return S.gift ? R : F; }, get name() { return this.cur.name; }, get stopped() { return F.stopped; }, hold(w, v) { F.hold(w, v); R.hold(w, v); }, extend(ms) { this.cur.extend(ms); }, after(ms, fn) { this.cur.after(ms, fn); } };
for (const d of [F, R]) { d.onScene = s => { document.body.dataset.scene = s.name; if (!['name', 'newyear', 'entrance', 'gift-open'].includes(s.name)) { fx.lead = null; fx.look.wake = fx.cur.wake = 9; } }; const play = d.play.bind(d); d.play = from => { (d === F ? R : F).halt(); return play(from); }; }
if (location.hostname === '127.0.0.1') window.__ny = { D, F, R, S, fx, left, sound, foil, get album() { return album; } };

// ---- small delights -----------------------------------------------------------------------------
addEventListener('pointerdown', e => { if (e.target.closest('button,a,input,textarea,dialog,label,#book,#letter,.bar')) return; if (fx.tap(e.clientX, e.clientY)) track.feature('tap'); });
let px = 0, py = 0; if (matchMedia('(hover:hover) and (pointer:fine)').matches && !reduced) addEventListener('pointermove', e => { if (Math.hypot(e.clientX - px, e.clientY - py) < 9 || D.stopped) return; px = e.clientX; py = e.clientY; const [x, y] = fx.toWorld(px, py); fx.spark(x, y, 1, { v: .02, life: .9, size: 3.6, g: 1.2 }); }, { passive: true });

// ---- controls -----------------------------------------------------------------------------------
const soundB = $('sound'), resume = () => { D.hold('user', false); if (fx !== noFx) fx.start(); if (book.classList.contains('on')) album?.start(); sound.hush(false); };
const togglePause = () => { if (F.holds.has('user')) resume(); else { D.hold('user', true); fx.running = false; album?.stop(); sound.hush(true); } };
function musicOn(want) { try { if (sound.on !== want) sound.toggle(); } catch { soundB.hidden = true; return; } soundB.setAttribute('aria-pressed', sound.on); soundB.setAttribute('aria-label', sound.on ? 'Mute' : 'Turn sound on'); }
soundB.onclick = () => { S.muted = sound.on; musicOn(!sound.on); if (sound.on) track.feature('sound'); };
addEventListener('keydown', e => { if (document.querySelector('dialog[open]') || /INPUT|TEXTAREA|BUTTON|A/.test(e.target.tagName)) return; if (e.key === ' ') { e.preventDefault(); togglePause(); } if (e.key === 'ArrowRight') S.keys?.(1); if (e.key === 'ArrowLeft') S.keys?.(-1); });
let idle; const stir = () => { document.body.classList.remove('idle'); clearTimeout(idle); idle = setTimeout(() => document.body.classList.add('idle'), 4000); }; for (const n of ['pointermove', 'pointerdown', 'keydown', 'focusin']) addEventListener(n, stir, { passive: true }); stir();
document.addEventListener('visibilitychange', () => sound.hush(document.hidden || F.holds.has('user')));

// ---- panels: the film waits while one is open -----------------------------------------------------
const dialogs = [...document.querySelectorAll('dialog')]; const closePanels = () => { for (const d of dialogs) if (d.open) d.close(); };
async function open(id, fresh) {
  closePanels(); D.hold('panel', true); if (id === 'gift' && !made) try { made = await maker(); made.setupGift({ preview, privacy: () => open('privacy'), party: () => { foil.cannons(140, 6); sound.sparkle(); sound.pop(); } }); } catch { made = null; D.hold('panel', false); tell('The wish page could not be loaded. Check your connection and try again.'); return; }
  D.hold('panel', true); fx.running = false; $(id).showModal(); $(id).scrollTop = 0; if (id === 'gift') { track.feature('gift_form'); const g = S.gift; made.openGift(g ? { from: g.to, parent: g.token || '', fresh } : { from: S.name, fresh }); } else privacy();
}
for (const d of dialogs) { d.addEventListener('close', () => { if (dialogs.some(x => x.open)) return; D.hold('panel', false); if (fx !== noFx && !F.holds.has('user') && !book.classList.contains('on')) fx.start(); const t = d.id === 'gift' && made?.sent(); if (t && t !== S.thanked) { S.thanked = t; S.bye = true; D.cur.goto('goodbye'); } }); d.querySelector('.close').onclick = () => { d.close(); if (d.id === 'privacy') open('gift'); }; }
const preview = g => { closePanels(); S.outer = S.gift; S.gift = { ...g, preview: true }; fx.clear(); R.play(0); };
function privacy() {
  const p = $('priv'), a = t => p.append(el('p', '', t)); p.replaceChildren(); a('Your name stays in this browser session and is gone when you close it.');
  if (!online) { a('This version of the page has no server behind it. It stores nothing and collects no visit statistics.'); return; }
  a('A wish you send is stored so the other person can open it: both names, your message, your photos and captions, and the date. Only someone with its secret link can see it. Location and camera details are removed from photos. Your delete link removes the wish and every photo for good. Wishes are never listed publicly or used for anything else.'); a('We count visits, the kind of device and which features were used, as totals only. Nothing is stored in your browser for this, and names, messages and photos are never part of it. Vercel, which hosts this site, also counts visits with the country, device and browser, never your wish link. Do Not Track switches both off.');
}

const home = () => location.replace(new URL('.', document.baseURI).href);

// ---- go -----------------------------------------------------------------------------------------
(async () => {
  fx.snap({ ...LOOK.night, exp: 0, wake: -9 }); if (fx !== noFx) { picturesReady = fx.load().catch(() => { document.body.classList.add('still'); }); fx.start(); } else picturesReady = Promise.resolve();
  const fonts = Promise.all(['italic 500 60px Fraunces', '400 20px Nunito'].map(f => document.fonts.load(f))).catch(() => { }); document.fonts.load('500 60px Fraunces').catch(() => { }); picturesReady = Promise.all([picturesReady, fonts]); await Promise.race([fonts, new Promise(r => setTimeout(r, 1200))]);
  S.wasBefore = !isNew(); S.started = true; track.visit(); document.body.classList.add('ready');
  if (WISH) {
    addEventListener('hashchange', () => { if (/^#delete=/.test(location.hash)) location.reload(); }); // the wish is already open and its delete link is pasted into the same tab
    const key = HASH.match(/^#delete=([A-Za-z0-9_-]{22})$/)?.[1]; if (key) { look('soft', 1); fx.look.wake = fx.cur.wake = 9; S.gift = { hold: true }; (await maker()).removal(WISH, key, stage, home); return; }
    const begin = async () => { try { S.gift = await fetchGift(WISH); track.feature('gift_opened'); addEventListener('pointerup', () => { if (!S.muted && !sound.on) musicOn(true); }, { once: true }); R.play(0); } catch (e) { S.gift = { hold: true }; look('soft', 1); fx.look.wake = fx.cur.wake = 9; clear(); const w = el('div', 'ask'), h = el('p', 'say on', e.gone ? 'This gift is no longer here.' : 'The gift could not be opened.'), n = el('p', 'note', e.gone ? 'The link may be incomplete, or the sender may have removed it.' : 'Check your connection, then try again.'), r = el('div', 'row'); if (!e.gone) r.append(btn('Try again', () => { clear(); begin(); })); r.append(btn('Go to the New Year film', home, e.gone ? 'act' : 'act quiet')); w.append(h, n, r); stage.append(w); tell(h.textContent + ' ' + n.textContent); } }; await begin(); return;
  }
  if (HASH === '#midnight' && S.name) rehearse(); else F.play(0);
})();
