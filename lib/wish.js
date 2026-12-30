// Rules for what goes into a wish, and the operations shared by the endpoints.
import { rpc, delPhotos } from './supabase.js';
import { sha } from './http.js';
export const MIN_PHOTOS = 1, MAX_PHOTOS = 6, TOKEN = /^[A-Za-z0-9_-]{22}$/;
const line = s => s.normalize('NFC').replace(/[\u0000-\u001f\u007f\u00ad\u200b\u200e\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, ' ').replace(/\s+/g, ' ').trim();
const text = s => s.normalize('NFC').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u00ad\u200b\u200e\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, ' ').replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
const LINK = /https?:|www\.|:\/\/|\b[a-z0-9-]{2,}\.(?:com|net|org|io|co|me|xyz|info|shop|store|app|link|top|ru|cn|bd)\b/i, len = s => [...s].length;
export function check(b) {
  if (!b || ['from', 'to', 'message'].some(k => typeof b[k] !== 'string') || !Array.isArray(b.captions)) return { error: 'Some details are missing. Go back and fill them in.' };
  const from = line(b.from), to = line(b.to), message = text(b.message); if (!to) return { error: 'Add the name of the person this is for.' }; if (!from) return { error: 'Your name is missing. Reload the page and enter it first.' }; if (len(to) > 40 || len(from) > 40) return { error: 'Keep each name under 40 characters.' };
  if (len(message) < 2) return { error: 'Write a short message.' }; if (len(message) > 600) return { error: 'Keep the message under 600 characters.' }; if (b.captions.length < MIN_PHOTOS) return { error: 'Add at least one photo.' }; if (b.captions.length > MAX_PHOTOS) return { error: `Add up to ${MAX_PHOTOS} photos.` };
  const captions = b.captions.map(c => line(typeof c === 'string' ? c : '')); if (captions.some(c => len(c) > 80)) return { error: 'Keep each caption under 80 characters.' }; if ([from, to, message, ...captions].some(s => LINK.test(s))) return { error: 'Web addresses are not allowed in a wish. Remove it and try again.' };
  return { from, to, message, captions };
}
export const find = token => TOKEN.test(token || '') ? rpc('ny_wish_get', { p_token_hash: sha('t' + token) }) : null;
export const folder = (id, n) => Array.from({ length: n }, (_, i) => `${id}/${i}`);
// Photos first: if storage fails, the record stays and the deletion can be tried again.
export async function destroy(id, count) { await delPhotos(folder(id, count)); return rpc('ny_wish_delete', { p_id: id }); }
export async function sweep() { for (const w of await rpc('ny_stale', { p_max: 3 })) await destroy(w.id, w.count).catch(e => console.error(e.message)); }
