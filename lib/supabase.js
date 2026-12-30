// The only file that talks to Supabase. Runs on the server; the secret key never reaches a browser.
const env = k => (process.env[k] || '').trim(); const BUCKET = 'wish-photos';
const url = () => (env('SUPABASE_URL') || env('NEXT_PUBLIC_SUPABASE_URL')).replace(/\/$/, ''), key = () => env('SUPABASE_SECRET_KEY') || env('SUPABASE_SERVICE_ROLE_KEY');
export const missing = () => [!url() && 'SUPABASE_URL', !key() && 'SUPABASE_SECRET_KEY'].filter(Boolean);
const head = () => ({ apikey: key(), authorization: `Bearer ${key()}` });
const call = async (path, init, ms = 12000) => fetch(url() + path, { ...init, headers: { ...head(), ...init.headers }, signal: AbortSignal.timeout(ms) });
export async function rpc(name, args = {}) { const r = await call('/rest/v1/rpc/' + name, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(args) }); if (!r.ok) { const b = await r.text(); throw Object.assign(new Error(`rpc ${name} ${r.status} ${b.slice(0, 160)}`), { setup: r.status === 404 || /PGRST202/.test(b) }); } const t = await r.text(); return t ? JSON.parse(t) : null; }
const at = p => p.split('/').map(encodeURIComponent).join('/');
export async function putPhoto(path, bytes, mime) { const r = await call(`/storage/v1/object/${BUCKET}/${at(path)}`, { method: 'POST', headers: { 'content-type': mime, 'x-upsert': 'true', 'cache-control': 'max-age=31536000' }, body: Buffer.from(bytes) }, 25000); if (!r.ok) throw new Error('storage put ' + r.status); await r.arrayBuffer(); }
export async function getPhoto(path) { const r = await call(`/storage/v1/object/authenticated/${BUCKET}/${at(path)}`, { method: 'GET' }, 20000); if (r.status === 400 || r.status === 404) return null; if (!r.ok) throw new Error('storage get ' + r.status); return r.body; }
export async function delPhotos(paths) { if (!paths.length) return; const r = await call(`/storage/v1/object/${BUCKET}`, { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prefixes: paths }) }); if (!r.ok) throw new Error('storage delete ' + r.status); await r.arrayBuffer(); }
