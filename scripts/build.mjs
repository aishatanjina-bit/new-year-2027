// Copies the site to dist/, prepares the database when Supabase is connected, and checks that nothing is missing.
import { cp, rm, readFile, writeFile, readdir, stat } from 'node:fs/promises';
const host = process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? 'https://' + process.env.VERCEL_PROJECT_PRODUCTION_URL : ''); const url = host.replace(/\/$/, '');
await rm('dist', { recursive: true, force: true }); await cp('public', 'dist', { recursive: true, filter: f => !/\/_[^/]*$/.test(f) });
await writeFile('dist/js/config.js', `window.NY = { api: true };\n`);
const src = (await readFile('dist/index.html', 'utf8')).replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<base href="/">'); const abs = h => url ? h.replace('content="img/og.jpg"', `content="${url}/img/og.jpg"`) : h;
await writeFile('dist/index.html', url ? abs(src).replace('<meta property="og:type"', `<link rel="canonical" href="${url}/">\n<meta property="og:url" content="${url}/">\n<meta property="og:type"`) : src);
// Every /wish/ link serves this page. Its preview is the same for everyone and carries no name, message or photo.
await writeFile('dist/wish.html', abs(src).replace(/<meta property="og:title"[^>]*>/, '<meta property="og:title" content="Someone made you a little New Year surprise">').replace(/<meta property="og:description"[^>]*>/, '<meta property="og:description" content="A New Year 2027 gift is waiting for you. Open it.">').replace(/<meta name="description"[^>]*>/, '<meta name="description" content="A New Year 2027 gift is waiting for you.">\n<meta name="robots" content="noindex, nofollow, noarchive">'));
await writeFile('dist/robots.txt', 'User-agent: *\nDisallow: /moderate.html\nDisallow: /api/\n');
const css = await readFile('dist/css/site.css', 'utf8'), refs = [...src.matchAll(/(?:src|href)="((?!https?:|#|data:|\/")[^"]+)"/g)].map(m => m[1]).concat([...css.matchAll(/url\(\.\.\/([^)]+)\)/g)].map(m => m[1]), ['city.webp', 'city-m.webp', 'mask.webp', 'mask-m.webp', 'relight.webp', 'bokeh.webp', 'lantern.webp', 'cover.webp', 'paper.webp', 'og.jpg'].map(f => 'img/' + f), ['intro', 'groove', 'build', 'party'].map(f => `audio/${f}.mp3`)); const n = (await readdir('dist/img/env')).length;
for (const r of new Set(refs)) await stat('dist/' + r).catch(() => { throw new Error('Missing file: ' + r); }); if (n !== 56) throw new Error('Expected 56 envelope frames, found ' + n); console.log('Built dist/' + (url ? ' for ' + url : ''));

const db = process.env.POSTGRES_URL_NON_POOLING || process.env.POSTGRES_URL;
if (!db) console.log('Supabase is not connected, so wish links stay switched off and the page says so.');
else try {
  const { default: pg } = await import('pg'); const u = new URL(db); u.searchParams.delete('sslmode'); u.searchParams.delete('supa'); const c = new pg.Client({ connectionString: u.href, ssl: /^(localhost|127\.)/.test(u.hostname) ? false : { rejectUnauthorized: false }, connectionTimeoutMillis: 15000 });
  await c.connect(); await c.query('begin'); await c.query(await readFile('supabase/schema.sql', 'utf8')); await c.query('commit'); await c.end(); console.log('Database, security rules and photo storage are ready.');
} catch (e) { console.warn('\nThe database could not be prepared: ' + e.message + '\nThe site still works, but wish links stay off. Run supabase/schema.sql in the Supabase SQL editor, or redeploy.\n'); }
