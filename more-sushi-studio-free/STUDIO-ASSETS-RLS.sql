-- Additive cloud media table; existing recipe rows and backups are unchanged.
create table if not exists public.mss_studio_assets_v1 (
 owner_id uuid not null default auth.uid(),
 asset_id text not null check (length(asset_id) between 1 and 512),
 revision uuid not null default gen_random_uuid(),
 digest text not null check (digest ~ '^[0-9a-f]{64}$'),
 payload jsonb not null check (jsonb_typeof(payload)='object' and octet_length(payload::text)<=30000000),
 saved_at timestamptz not null default now(),
 primary key(owner_id,asset_id)
);
alter table public.mss_studio_assets_v1 enable row level security;
revoke all on public.mss_studio_assets_v1 from public,anon,authenticated;
grant select,insert,update on public.mss_studio_assets_v1 to authenticated;
create policy mss_assets_owner_select on public.mss_studio_assets_v1 for select to authenticated using ((select auth.uid())=owner_id);
create policy mss_assets_owner_insert on public.mss_studio_assets_v1 for insert to authenticated with check ((select auth.uid())=owner_id);
create policy mss_assets_owner_update on public.mss_studio_assets_v1 for update to authenticated using ((select auth.uid())=owner_id) with check ((select auth.uid())=owner_id);
