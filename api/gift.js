import { rpc, missing } from '../lib/supabase.js';
import { limited, json, sameOrigin, body, guard, same, sha, mac } from '../lib/http.js';
import { check, find, destroy, sweep, TOKEN } from '../lib/wish.js';
const off = m => json({ error: 'Wish links are not switched on yet.', missing: m }, 503), gone = () => json({ error: 'This wish could not be found.' }, 404), HDR = { 'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex' };
export const GET = guard(async req => {
  const u = new URL(req.url), m = missing(); if (u.searchParams.has('status')) { if (!m.length) await rpc('ny_secret'); return json({ ready: !m.length, missing: m }); } if (m.length) return off(m); if (await limited(req, 'wish-read', 600, 600)) return json({ error: 'Too many requests. Try again in a few minutes.' }, 429);
  const g = await find(u.searchParams.get('t')); if (!g || g.status !== 'live') return gone(); return json({ from: g.from, to: g.to, message: g.message, created: g.created, photos: g.photos.map(({ caption, w, h }) => ({ caption, w, h })) }, 200, HDR);
});
export const POST = guard(async req => {
  const m = missing(); if (m.length) return off(m); if (!sameOrigin(req)) return json({ error: 'Not allowed.' }, 403); if (!/^application\/json/.test(req.headers.get('content-type') || '')) return json({ error: 'Not allowed.' }, 415); const b = await body(req, 12000); if (!b) return json({ error: 'That could not be read. Try again.' }, 400);
  if (b.action === 'start') {
    if (b.website || (typeof b.ms === 'number' && b.ms < 1500)) return json({ error: 'That was very quick. Try again.' }, 400); if (!/^[0-9a-f-]{36}$/.test(b.request || '')) return json({ error: 'That could not be read. Try again.' }, 400); const v = check(b); if (v.error) return json({ error: v.error }, 400);
    if (await limited(req, 'wish-hour', 60, 3600) || await limited(req, 'wish-day', 300, 86400)) return json({ error: 'You have made a lot of wishes in a short time. Try again later.' }, 429);
    // Both links come from this attempt's id, so pressing the button twice or retrying after a dropped connection gives the same wish.
    const token = (await mac('token:' + b.request)).subarray(0, 16).toString('base64url'), key = (await mac('delete:' + b.request)).subarray(0, 16).toString('base64url');
    const r = await rpc('ny_wish_start', { p: { ...v, token_hash: sha('t' + token), delete_hash: sha('k' + key), request_hash: sha('r' + b.request), content_hash: sha(JSON.stringify([v, b.parent || ''])), parent_hash: TOKEN.test(b.parent || '') ? sha('t' + b.parent) : null } });
    if (r.conflict) return json({ error: 'This wish has changed. Try again.' }, 409); await sweep().catch(e => console.error(e.message)); return json({ token, key, have: r.have, live: r.status === 'live' }, 201);
  }
  if (b.action === 'finish' || b.action === 'delete') {
    if (await limited(req, 'wish-key', 60, 3600)) return json({ error: 'Too many attempts. Try again in an hour.' }, 429); const g = await find(b.token); if (!g || typeof b.key !== 'string' || !same(sha('k' + b.key), g.delete_hash)) return gone();
    if (b.action === 'delete') { await destroy(g.id, g.count); return json({ deleted: true }); }
    return await rpc('ny_wish_finish', { p_id: g.id }) ? json({ live: true }) : json({ error: 'Some photos did not arrive. Try again.' }, 409);
  }
  return json({ error: 'Unknown action.' }, 400);
});
