# New Year 2027 (new file)

The approved New Year 2027 site with its design untouched, plus personal wishes stored in Supabase. `public/` is the site, `api/` holds the Vercel functions, `supabase/schema.sql` is the whole database.

## Put it live

1. **Deploy.** Open a terminal in this folder.
   - New project: run `npx vercel --prod` and accept the defaults.
   - Existing project, to keep its address: run `npx vercel link`, choose that project, then `npx vercel --prod`.
2. **Connect Supabase.** In Vercel open the project, then Storage, choose Supabase and connect it to this project (Production). Vercel fills in the keys. You do not copy anything.
3. **Deploy again** with `npx vercel --prod`. The build log must say `Database, security rules and photo storage are ready.`
4. **Check** `/api/gift?status` on your address. It should show `"ready":true`. Then send yourself a wish.

If step 3 cannot reach the database, open the Supabase SQL editor, paste `supabase/schema.sql`, run it, and deploy once more. Running it twice is safe.

Optional settings in Vercel > Settings > Environment Variables: `ADMIN_TOKEN` (a long random string) opens `/moderate.html`, with visitor totals and removal of a reported wish. `SITE_URL` (your own domain, for example `https://happy2027.com`) is used for share previews.

## See midnight before midnight

`/#midnight` asks for a name, then starts about 30 seconds before the New Year. `/#after` shows what visitors see in 2027. Both change only your own view. Reload after editing the address.

## Run it on your computer

`npm install`, `npm run dev`, then http://localhost:3000. This uses a local copy of the database that empties when you stop it. `npm test` runs the backend checks.

## How wishes are protected

- Every wish has its own random link and a separate private delete key. The database stores only hashes of both. The site no longer shows the delete link to senders; delete links copied earlier still work.
- Row Level Security is on for every table with no public access. The photo bucket is private. Only the server functions, which hold the Supabase secret key, can reach either.
- Photos are checked on the device and again on the server. Location and camera details are removed.
- A wish goes live only when every photo has arrived. Pressing the button twice, or trying again after a lost connection, never makes a second wish.
- The preview shown by WhatsApp or Facebook is the same for every wish and contains no name, message or photo.
- Deleting removes the wish and all its photos for good. A wish passed on to someone else stays separate and keeps working.
- Creating, uploading, opening and deleting are rate limited.

## Credits

The skyline, envelope, album cover, paper and lanterns are original renders. The music is an original score played with the FluidR3 GM soundfont by Frank Wen (MIT licence). Fonts: Fraunces, Nunito, La Belle Aurore, Tiro Bangla and Galada (SIL Open Font License).
