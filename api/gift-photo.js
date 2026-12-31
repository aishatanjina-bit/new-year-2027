import { rpc, putPhoto, getPhoto, missing } from '../lib/supabase.js';
import { limited, json, sameOrigin, guard, same, sha } from '../lib/http.js';
import { find } from '../lib/wish.js';
import { cleanImage } from '../lib/image.js';
const idx = v => /^[0-5]$/.test(v || '') ? +v : -1, MAX = 4.2e6;
export const GET = guard(async req => {
  if (missing().length) return json({ error: 'not configured' }, 503); if (await limited(req, 'photo-read', 3000, 600)) return json({ error: 'Too many requests.' }, 429); const q = new URL(req.url).searchParams, i = idx(q.get('i')), g = await find(q.get('t')), p = g?.status === 'live' && g.photos[i]; if (!p) return json({ error: 'Not found.' }, 404);
  const s = await getPhoto(p.path); if (!s) return json({ error: 'Not found.' }, 404); return new Response(s, { headers: { 'content-type': p.mime, 'cache-control': 'private, max-age=86400', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox", 'x-robots-tag': 'noindex', 'cross-origin-resource-policy': 'same-origin' } });
});
export const POST = guard(async req => {
  if (missing().length) return json({ error: 'not configured' }, 503); if (!sameOrigin(req)) return json({ error: 'Not allowed.' }, 403); if (+(req.headers.get('content-length') || 0) > MAX) return json({ error: 'That photo is too large.' }, 413); if (await limited(req, 'photo-up', 400, 3600)) return json({ error: 'Too many uploads. Try again later.' }, 429);
  const q = new URL(req.url).searchParams, i = idx(q.get('i')), g = await find(q.get('t')); if (!g || !same(sha('k' + (req.headers.get('x-gift-key') || '')), g.delete_hash)) return json({ error: 'Not found.' }, 404); if (g.status === 'live' || i < 0 || i >= g.count) return json({ error: 'Not allowed.' }, 400);
  const raw = await req.arrayBuffer(); if (raw.byteLength > MAX) return json({ error: 'That photo is too large.' }, 413); const p = cleanImage(raw); if (!p) return json({ error: 'That file is not a photo we can use.' }, 415);
  const path = `${g.id}/${i}`; await putPhoto(path, p.bytes, p.mime); if (!await rpc('ny_photo_save', { p_id: g.id, p_position: i, p_path: path, p_mime: p.mime, p_width: p.w, p_height: p.h })) return json({ error: 'Not allowed.' }, 400); return json({ ok: true }, 201);
});
