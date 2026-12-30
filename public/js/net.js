// Talks to the serverless functions when they are deployed. Without them it says so and sends nothing.
const NY = window.NY || {}; export const online = !!NY.api;
const j = async (path, opt = {}, ms = 9000) => { const c = new AbortController(), t = setTimeout(() => c.abort(), ms); try { const r = await fetch('api/' + path, { ...opt, signal: c.signal, headers: { 'content-type': 'application/json' } }); const b = await r.json().catch(() => ({})); return { ok: r.ok, status: r.status, ...b }; } catch { return { ok: false, status: 0 }; } finally { clearTimeout(t); } };
const post = (p, b) => j(p, { method: 'POST', body: JSON.stringify(b) }, 15000);
export async function clockOffset() { if (!online) return 0; const a = Date.now(), r = await j('time'), b = Date.now(); return r.ok && r.now && b - a < 4000 ? r.now - (a + b) / 2 : 0; }
export const gift = {
  status: () => online ? j('gift?status') : Promise.resolve({ ok: false, local: true }), load: t => j('gift?t=' + encodeURIComponent(t)), photo: (t, i) => `api/gift-photo?t=${encodeURIComponent(t)}&i=${i}`,
  start: b => post('gift', { action: 'start', ...b }), finish: (token, key) => post('gift', { action: 'finish', token, key }), remove: (token, key) => post('gift', { action: 'delete', token, key }),
  upload: (token, key, i, blob, onProgress) => new Promise(ok => { const x = new XMLHttpRequest(); x.open('POST', gift.photo(token, i)); x.setRequestHeader('content-type', blob.type); x.setRequestHeader('x-gift-key', key); x.timeout = 90000; x.upload.onprogress = e => e.lengthComputable && onProgress(e.loaded / e.total); x.onload = () => { let b = {}; try { b = JSON.parse(x.responseText); } catch { } ok({ ok: x.status < 300, status: x.status, ...b }); }; x.onerror = x.ontimeout = () => ok({ ok: false, status: 0 }); x.send(blob); }),
};
// Totals only: no cookie and no id in the browser. Nothing at all with Do Not Track.
const dnt = navigator.doNotTrack === '1' || navigator.globalPrivacyControl === true, device = () => { const s = Math.min(screen.width, screen.height); return s < 600 ? 'mobile' : s < 900 && navigator.maxTouchPoints ? 'tablet' : 'desktop'; };
function send(event, extra = {}) { if (!online || dnt) return; const b = JSON.stringify({ event, device: device(), ...extra }); try { if (navigator.sendBeacon && navigator.sendBeacon('api/track', new Blob([b], { type: 'application/json' }))) return; } catch { } post('track', { event, device: device(), ...extra }); }
const once = new Set(), first = (k, f) => { if (!once.has(k)) { once.add(k); f(); } };
export const track = { visit() { send('visit'); }, complete() { first('c', () => send('complete')); }, feature(name) { first(name, () => send('feature', { name })); } };
// Vercel's own visitor count. A wish link is a secret, so only "/wish" is ever reported, never the link itself.
export const visitUrl = u => { const x = new URL(u); return x.origin + (x.pathname.startsWith('/wish') ? '/wish' : '/'); };
if (online && !dnt && !/^(localhost|127\.|\[)/.test(location.hostname)) { window.va = function () { (window.vaq = window.vaq || []).push(arguments); }; window.va('beforeSend', e => ({ ...e, url: visitUrl(e.url) })); const s = document.createElement('script'); s.defer = true; s.src = '/_vercel/insights/script.js'; document.head.append(s); }
