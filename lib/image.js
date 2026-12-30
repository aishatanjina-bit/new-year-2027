// Accepts only real JPEG and WebP files of a sensible size and drops metadata such as camera details and location.
const fits = (w, h) => w >= 16 && h >= 16 && w <= 4096 && h <= 4096;
function jpeg(b) {
  if (b.length < 200 || b[2] !== 0xff) return null; const out = [b.subarray(0, 2)]; let i = 2, w = 0, h = 0;
  while (i + 4 < b.length) {
    if (b[i] !== 0xff) return null; const m = b[i + 1]; if (m === 0xff) { i++; continue; } if (m === 0xda) { if (!w) return null; out.push(b.subarray(i)); break; }
    const len = (b[i + 2] << 8) | b[i + 3]; if (len < 2 || i + 2 + len > b.length) return null; if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) { h = (b[i + 5] << 8) | b[i + 6]; w = (b[i + 7] << 8) | b[i + 8]; if (!fits(w, h)) return null; }
    if (!((m >= 0xe1 && m <= 0xed) || m === 0xef || m === 0xfe)) out.push(b.subarray(i, i + 2 + len)); i += 2 + len;
  }
  return w && i + 4 < b.length ? { bytes: join(out), w, h, mime: 'image/jpeg' } : null;
}
function webp(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), id = i => String.fromCharCode(b[i], b[i + 1], b[i + 2], b[i + 3]), end = v.getUint32(4, true) + 8; if (b.length < 30 || end > b.length || end < 30) return null; let i = 12, w = 0, h = 0, img = false; const out = [];
  while (i + 8 <= end) { const t = id(i), n = v.getUint32(i + 4, true), d = i + 8, next = d + n + (n & 1); if (d + n > end) return null; let c = b.slice(i, Math.min(next, end));
    if (t === 'VP8X') { if (n < 10) return null; w = 1 + (b[d + 4] | b[d + 5] << 8 | b[d + 6] << 16); h = 1 + (b[d + 7] | b[d + 8] << 8 | b[d + 9] << 16); c[8] &= ~0x2c; out.push(c); } // no EXIF, XMP or ICC flags
    else if (t === 'VP8 ') { if (n < 10 || b[d + 3] !== 0x9d || b[d + 4] !== 1 || b[d + 5] !== 0x2a) return null; w ||= v.getUint16(d + 6, true) & 0x3fff; h ||= v.getUint16(d + 8, true) & 0x3fff; img = true; out.push(c); }
    else if (t === 'VP8L') { if (n < 5 || b[d] !== 0x2f) return null; const q = v.getUint32(d + 1, true); w ||= (q & 0x3fff) + 1; h ||= ((q >> 14) & 0x3fff) + 1; img = true; out.push(c); }
    else if (t === 'ALPH') out.push(c); else if (t === 'ANIM' || t === 'ANMF') return null; i = next; }
  if (!img || !fits(w, h)) return null; const body = join(out), r = new Uint8Array(12 + body.length); r.set(b.subarray(0, 12)); r.set(body, 12); new DataView(r.buffer).setUint32(4, r.length - 8, true); return { bytes: r, w, h, mime: 'image/webp' };
}
const join = a => { const r = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let o = 0; for (const x of a) { r.set(x, o); o += x.length; } return r; };
export function cleanImage(buf) { const b = new Uint8Array(buf); if (b[0] === 0xff && b[1] === 0xd8) return jpeg(b); if (b.length > 12 && String.fromCharCode(...b.subarray(0, 4)) === 'RIFF' && String.fromCharCode(...b.subarray(8, 12)) === 'WEBP') return webp(b); return null; }
