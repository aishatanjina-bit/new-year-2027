import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { rpc } from './supabase.js';
let secret; const getSecret = async () => secret ||= await rpc('ny_secret');
export const sha = v => createHash('sha256').update(String(v)).digest('hex');
export const mac = async v => createHmac('sha256', await getSecret()).update(String(v)).digest();
export const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };
const ip = req => (req.headers.get('x-vercel-forwarded-for') || req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for') || 'local').split(',')[0].trim(), day = () => new Date().toISOString().slice(0, 10);
// Addresses are only ever stored scrambled with a key that changes daily, and expire with the limit.
export const limited = async (req, bucket, max, seconds) => rpc('ny_limited', { p_key: `${bucket}:${(await mac(ip(req) + day())).toString('hex').slice(0, 32)}`, p_max: max, p_seconds: seconds });
export const newToday = async req => !(await rpc('ny_limited', { p_key: 'seen:' + (await mac(`${ip(req)}|${req.headers.get('user-agent') || ''}|${day()}`)).toString('hex').slice(0, 32), p_max: 1, p_seconds: 90000 }));
export const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });
export function sameOrigin(req) { const o = req.headers.get('origin'); if (!o) return true; try { return new URL(o).host === (req.headers.get('x-forwarded-host') || req.headers.get('host')); } catch { return false; } }
export async function body(req, max = 2000) { const t = await req.text(); if (t.length > max) return null; try { const v = JSON.parse(t); return v && typeof v === 'object' && !Array.isArray(v) ? v : null; } catch { return null; } }
export function isAdmin(req) { const want = process.env.ADMIN_TOKEN || ''; return want.length >= 16 && same(sha(want), sha((req.headers.get('authorization') || '').replace(/^Bearer /, ''))); }
export const guard = fn => async req => { try { return await fn(req); } catch (e) { console.error(e.message); return e.setup ? json({ error: 'Wish links are not switched on yet.', missing: ['the database tables (redeploy once Supabase is connected)'] }, 503) : json({ error: 'Something went wrong. Try again.' }, 500); } };
