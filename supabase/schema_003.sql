-- Parte 3: dinero (ingresos, gastos y ahorro). Pégalo en Supabase > SQL Editor > Run.
create table if not exists public.money (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind        text not null check (kind in ('income','expense','saving')),
  amount      integer not null check (amount > 0),
  note        text,
  occurred_on date not null,
  created_at  timestamptz not null default now()
);
create index if not exists money_user_idx on public.money (user_id, occurred_on desc);
alter table public.money enable row level security;

drop policy if exists "money_select_own" on public.money;
create policy "money_select_own" on public.money for select to authenticated using (user_id = auth.uid());
drop policy if exists "money_insert_own" on public.money;
create policy "money_insert_own" on public.money for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "money_delete_own" on public.money;
create policy "money_delete_own" on public.money for delete to authenticated using (user_id = auth.uid());

grant select, insert, delete on public.money to authenticated;
