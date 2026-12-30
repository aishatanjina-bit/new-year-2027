// Totals only. No cookie, no id in the browser: a daily scrambled value that cannot be traced back tells a new visitor from a repeat.
import { rpc, missing } from '../lib/supabase.js';
import { limited, newToday, json, sameOrigin, body, guard } from '../lib/http.js';
const FEATURES = new Set(['name', 'tap', 'sound', 'gift_form', 'gift_preview', 'gift_created', 'gift_shared', 'gift_opened', 'gift_back']), DEVICES = new Set(['mobile', 'tablet', 'desktop']);
export const POST = guard(async req => {
  const none = new Response(null, { status: 204 }); if (missing().length || !sameOrigin(req) || req.headers.get('dnt') === '1' || req.headers.get('sec-gpc') === '1') return none; const b = await body(req, 400); if (!b) return json({ error: 'bad' }, 400); if (await limited(req, 'track', 90, 600)) return none;
  if (b.event === 'visit') await rpc('ny_count', { p_names: ['visits', ...(DEVICES.has(b.device) ? ['device_' + b.device] : []), await newToday(req) ? 'daily_visitors' : 'repeat_visits'] }); else if (b.event === 'complete') await rpc('ny_count', { p_names: ['completed'] }); else if (b.event === 'feature' && FEATURES.has(b.name)) await rpc('ny_count', { p_names: ['feature_' + b.name] }); else return json({ error: 'bad' }, 400); return none;
});
