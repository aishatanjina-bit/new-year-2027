// Local server: serves dist/ and runs the api/ functions against a local stand-in for Supabase.
import http from 'node:http'; import { readFile } from 'node:fs/promises'; import { extname, normalize, join } from 'node:path';
import { fakeSupabase } from './fake-supabase.mjs';
if (!process.env.SUPABASE_URL) { const f = await fakeSupabase(+process.env.FAKE_PORT || 0); process.env.SUPABASE_URL = f.url; process.env.SUPABASE_SECRET_KEY = 'sb_secret_local'; if (process.env.TEST_HOOKS) globalThis.__fake = f; } process.env.ADMIN_TOKEN ||= 'local-admin-key-please-change'; const port = +process.env.PORT || 3000;
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain', '.mp3': 'audio/mpeg' }; const H = JSON.parse(await readFile('vercel.json')).headers[0].headers.filter(h => h.key !== 'Strict-Transport-Security');
http.createServer(async (q, s) => {
  const u = new URL(q.url, 'http://' + q.headers.host); for (const h of H) s.setHeader(h.key, h.value);
  try {
    if (globalThis.__fake && u.pathname === '/__test') { Object.assign(globalThis.__fake.state, Object.fromEntries([...u.searchParams].map(([k, v]) => [k, +v]))); s.end(JSON.stringify({ files: globalThis.__fake.files.size, wishes: (await globalThis.__fake.db.query('select status, sender_name, recipient_name, parent_id, id, photo_count from wishes order by created_at')).rows })); return; }
    const a = u.pathname.match(/^\/api\/([a-z-]+)$/); if (a) { const m = await import(`../api/${a[1]}.js`), f = m[q.method]; if (!f) { s.writeHead(405).end(); return; } const c = []; for await (const x of q) c.push(x); const r = await f(new Request(u, { method: q.method, headers: q.headers, body: c.length ? Buffer.concat(c) : undefined })); s.writeHead(r.status, Object.fromEntries(r.headers)); s.end(Buffer.from(await r.arrayBuffer())); return; }
    const p = normalize(u.pathname === '/' ? '/index.html' : /^\/wish\/[\w-]{22}$/.test(u.pathname) ? '/wish.html' : u.pathname).replace(/^(\.\.[/\\])+/, ''); const b = await readFile(join('dist', p)); s.writeHead(200, { 'content-type': T[extname(p)] || 'application/octet-stream' }).end(b);
  } catch (e) { s.writeHead(e.code === 'ENOENT' || e.code === 'ERR_MODULE_NOT_FOUND' ? 404 : 500).end(); }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}  (admin key: ${process.env.ADMIN_TOKEN})`));
