create table if not exists public.vision2030_records (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null references auth.users(id) on delete cascade,
 record_type text not null check (record_type in ('settings','entry')),
 data jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
alter table public.vision2030_records enable row level security;
drop policy if exists "Vision 2030 users read own records" on public.vision2030_records;
create policy "Vision 2030 users read own records" on public.vision2030_records for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Vision 2030 users insert own records" on public.vision2030_records;
create policy "Vision 2030 users insert own records" on public.vision2030_records for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "Vision 2030 users update own records" on public.vision2030_records;
create policy "Vision 2030 users update own records" on public.vision2030_records for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Vision 2030 users delete own records" on public.vision2030_records;
create policy "Vision 2030 users delete own records" on public.vision2030_records for delete to authenticated using ((select auth.uid()) = user_id);
grant select,insert,update,delete on public.vision2030_records to authenticated;