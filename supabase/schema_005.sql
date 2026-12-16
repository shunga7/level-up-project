-- Parte 5: patrimonio (plata que tienes, plata que te deben, lo que debes y metas de ahorro).
-- Pégalo en Supabase > SQL Editor > Run.
create table if not exists public.accounts (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind       text not null check (kind in ('asset','owed','debt','goal')),
  name       text not null,
  amount     integer not null default 0 check (amount >= 0),
  target     integer check (target is null or target > 0),
  note       text,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
-- Si ya habías corrido una versión anterior, esto actualiza los tipos permitidos.
alter table public.accounts drop constraint if exists accounts_kind_check;
alter table public.accounts add constraint accounts_kind_check check (kind in ('asset','owed','debt','goal'));
alter table public.accounts enable row level security;

drop policy if exists "accounts_select_own" on public.accounts;
create policy "accounts_select_own" on public.accounts for select to authenticated using (user_id = auth.uid());
drop policy if exists "accounts_insert_own" on public.accounts;
create policy "accounts_insert_own" on public.accounts for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "accounts_update_own" on public.accounts;
create policy "accounts_update_own" on public.accounts for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "accounts_delete_own" on public.accounts;
create policy "accounts_delete_own" on public.accounts for delete to authenticated using (user_id = auth.uid());

grant select, insert, update, delete on public.accounts to authenticated;
