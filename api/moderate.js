// For the site owner: visitor totals, and removal of a reported wish. It cannot list or open wishes.
import { rpc, missing } from '../lib/supabase.js';
import { limited, json, body, guard, isAdmin } from '../lib/http.js';
import { find, destroy } from '../lib/wish.js';
const gate = async req => { if (missing().length) return json({ error: 'not configured' }, 503); if (isAdmin(req)) return null; if (await limited(req, 'admin', 10, 3600)) return json({ error: 'Too many attempts. Try again in an hour.' }, 429); return json({ error: 'That key is not right.' }, 401); };
export const GET = guard(async req => await gate(req) || json({ stats: await rpc('ny_stats') }));
export const POST = guard(async req => { const no = await gate(req); if (no) return no; const b = await body(req), g = await find(String(b?.link || '').match(/([A-Za-z0-9_-]{22})(?:[/?#]|$)/)?.[1]); if (!g) return json({ error: 'No wish was found at that link.' }, 404); await destroy(g.id, g.count); return json({ deleted: true }); });
