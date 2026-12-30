-- New Year 2027: personal wishes, their photos, and the few counters the site needs.
-- Safe to run again: every statement checks what is already there.
-- Only the site's server functions (service role) may touch any of this. Browsers get nothing.

create table if not exists public.wishes (
  id             uuid primary key default gen_random_uuid(),
  token_hash     text not null unique,                 -- the public link is never stored, only its hash
  delete_hash    text not null,                        -- same for the private delete link
  request_hash   text not null unique,                 -- one attempt can never create two wishes
  content_hash   text not null,
  sender_name    text not null check (char_length(sender_name) between 1 and 40),
  recipient_name text not null check (char_length(recipient_name) between 1 and 40),
  message        text not null check (char_length(message) between 1 and 1200),
  parent_id      uuid references public.wishes (id) on delete set null,  -- the wish this one was passed on from
  photo_count    smallint not null check (photo_count between 1 and 6),
  status         text not null default 'draft' check (status in ('draft', 'live')),
  created_at     timestamptz not null default now(),
  live_at        timestamptz
);
create index if not exists wishes_parent_idx on public.wishes (parent_id);
create index if not exists wishes_drafts_idx on public.wishes (created_at) where status = 'draft';

create table if not exists public.wish_photos (
  wish_id   uuid not null references public.wishes (id) on delete cascade,
  position  smallint not null check (position between 0 and 5),
  caption   text not null default '' check (char_length(caption) <= 160),
  path      text,                                      -- filled in when the upload has arrived
  mime      text check (mime in ('image/jpeg', 'image/webp')),
  width     integer, height integer,
  primary key (wish_id, position)
);
create table if not exists public.rate_limits (key text primary key, hits integer not null, expires_at timestamptz not null);
create index if not exists rate_limits_expiry_idx on public.rate_limits (expires_at);
create table if not exists public.site_stats (day date not null, name text not null check (char_length(name) <= 40), hits bigint not null default 0, primary key (day, name));
create table if not exists public.app_config (id boolean primary key default true check (id), secret text not null);
insert into public.app_config (id, secret) values (true, replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')) on conflict (id) do nothing;

-- Row Level Security: on for every table, with no policy, so public and signed-in keys can read and write nothing.
alter table public.wishes      enable row level security;
alter table public.wish_photos enable row level security;
alter table public.rate_limits enable row level security;
alter table public.site_stats  enable row level security;
alter table public.app_config  enable row level security;
revoke all on public.wishes, public.wish_photos, public.rate_limits, public.site_stats, public.app_config from public, anon, authenticated;
grant select, insert, update, delete on public.wishes, public.wish_photos, public.rate_limits, public.site_stats to service_role;
grant select on public.app_config to service_role;

-- ---- functions the server calls ---------------------------------------------------------------------
create or replace function public.ny_secret() returns text language sql stable set search_path = '' as $$ select secret from public.app_config $$;

-- true when the caller has gone over the limit
create or replace function public.ny_limited(p_key text, p_max integer, p_seconds integer) returns boolean language plpgsql set search_path = '' as $$
declare n integer;
begin
  if random() < 0.02 then delete from public.rate_limits where expires_at < now(); end if;
  insert into public.rate_limits as r (key, hits, expires_at) values (p_key, 1, now() + make_interval(secs => p_seconds))
  on conflict (key) do update set hits = case when r.expires_at < now() then 1 else r.hits + 1 end, expires_at = case when r.expires_at < now() then excluded.expires_at else r.expires_at end
  returning hits into n;
  return n > p_max;
end $$;

create or replace function public.ny_count(p_names text[]) returns void language sql set search_path = '' as $$
  insert into public.site_stats as s (day, name, hits) select (now() at time zone 'Asia/Dhaka')::date, n, 1 from unnest(p_names) n
  on conflict (day, name) do update set hits = s.hits + 1 $$;
create or replace function public.ny_stats() returns jsonb language sql stable set search_path = '' as $$ select coalesce(jsonb_object_agg(name, total), '{}'::jsonb) from (select name, sum(hits) total from public.site_stats group by name) t $$;

create or replace function public.ny_wish_start(p jsonb) returns jsonb language plpgsql set search_path = '' as $$
declare w public.wishes; caps jsonb := p -> 'captions'; n integer := jsonb_array_length(p -> 'captions');
begin
  insert into public.wishes (token_hash, delete_hash, request_hash, content_hash, sender_name, recipient_name, message, parent_id, photo_count)
  values (p ->> 'token_hash', p ->> 'delete_hash', p ->> 'request_hash', p ->> 'content_hash', p ->> 'from', p ->> 'to', p ->> 'message', (select id from public.wishes where token_hash = p ->> 'parent_hash' and status = 'live'), n)
  on conflict (request_hash) do nothing returning * into w;
  if found then
    insert into public.wish_photos (wish_id, position, caption) select w.id, o - 1, c from jsonb_array_elements_text(caps) with ordinality t (c, o);
  else
    select * into w from public.wishes where request_hash = p ->> 'request_hash';
    if w.content_hash <> p ->> 'content_hash' then return jsonb_build_object('conflict', true); end if;
  end if;
  return jsonb_build_object('id', w.id, 'status', w.status, 'have', (select coalesce(jsonb_agg(position order by position), '[]'::jsonb) from public.wish_photos where wish_id = w.id and path is not null));
end $$;

create or replace function public.ny_wish_get(p_token_hash text) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', w.id, 'delete_hash', w.delete_hash, 'status', w.status, 'from', w.sender_name, 'to', w.recipient_name, 'message', w.message, 'created', w.created_at, 'count', w.photo_count,
    'photos', (select jsonb_agg(jsonb_build_object('caption', caption, 'path', path, 'mime', mime, 'w', width, 'h', height) order by position) from public.wish_photos where wish_id = w.id))
  from public.wishes w where w.token_hash = p_token_hash $$;

create or replace function public.ny_photo_save(p_id uuid, p_position integer, p_path text, p_mime text, p_width integer, p_height integer) returns boolean language plpgsql set search_path = '' as $$
begin
  update public.wish_photos f set path = p_path, mime = p_mime, width = p_width, height = p_height from public.wishes w where w.id = f.wish_id and w.status = 'draft' and f.wish_id = p_id and f.position = p_position;
  return found;
end $$;

-- goes live only when every photo has arrived
create or replace function public.ny_wish_finish(p_id uuid) returns boolean language plpgsql set search_path = '' as $$
begin
  update public.wishes w set status = 'live', live_at = coalesce(live_at, now()) where w.id = p_id and w.photo_count = (select count(*) from public.wish_photos where wish_id = p_id and path is not null);
  return found;
end $$;

create or replace function public.ny_wish_delete(p_id uuid) returns boolean language plpgsql set search_path = '' as $$ begin delete from public.wishes where id = p_id; return found; end $$;

-- attempts that were started and never finished
create or replace function public.ny_stale(p_max integer) returns jsonb language sql stable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'count', photo_count)), '[]'::jsonb) from (select id, photo_count from public.wishes where status = 'draft' and created_at < now() - interval '3 hours' order by created_at limit p_max) t $$;

do $$ declare f record; begin
  for f in select p.oid::regprocedure sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'ny\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig); execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;

-- ---- photo storage: a private bucket, images only ------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('wish-photos', 'wish-photos', false, 5242880, array['image/jpeg', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
-- Storage denies everyone without a policy. This one also overrules any broad policy added later.
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'wish photos: server only') then
    create policy "wish photos: server only" on storage.objects as restrictive for all to anon, authenticated using (bucket_id <> 'wish-photos') with check (bucket_id <> 'wish-photos');
  end if;
exception when insufficient_privilege then raise notice 'Storage policy skipped; the bucket is private and has no access policy.';
end $$;
notify pgrst, 'reload schema';
