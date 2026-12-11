-- Run this once in your Supabase project's SQL Editor.
create table if not exists public.portfolio_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  record_type text not null check (record_type in ('stock','unit_trust','fixed_income','income','target')),
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.portfolio_records enable row level security;

create policy "Users can view their own records"
on public.portfolio_records for select
using (auth.uid() = user_id);

create policy "Users can add their own records"
on public.portfolio_records for insert
with check (auth.uid() = user_id);

create policy "Users can update their own records"
on public.portfolio_records for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users can delete their own records"
on public.portfolio_records for delete
using (auth.uid() = user_id);

create index if not exists portfolio_records_user_type_idx
on public.portfolio_records(user_id, record_type);
