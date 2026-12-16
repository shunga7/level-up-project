-- Parte 2: tareas/cadenas y revisión semanal.
-- Pégalo completo en Supabase > SQL Editor > New query > Run. Es seguro correrlo más de una vez.

create table if not exists public.tasks (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  chain_key   text not null,
  chain_label text not null,
  category    text not null check (category in
                ('lifestyle','wealth','languages','esports','physique','creator','style')),
  position    integer not null default 0,
  title       text not null,
  xp          integer not null default 20 check (xp >= 0),
  done_at     timestamptz,
  log_id      uuid,
  created_at  timestamptz not null default now()
);
create index if not exists tasks_user_idx on public.tasks (user_id, chain_key, position);
alter table public.tasks enable row level security;

drop policy if exists "tasks_select_own" on public.tasks;
create policy "tasks_select_own" on public.tasks for select to authenticated using (user_id = auth.uid());
drop policy if exists "tasks_insert_own" on public.tasks;
create policy "tasks_insert_own" on public.tasks for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "tasks_update_own" on public.tasks;
create policy "tasks_update_own" on public.tasks for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "tasks_delete_own" on public.tasks;
create policy "tasks_delete_own" on public.tasks for delete to authenticated using (user_id = auth.uid());

create table if not exists public.reviews (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  week_start   date not null,
  satisfaction integer not null check (satisfaction between 1 and 10),
  wins         text,
  blocker      text,
  next_step    text,
  created_at   timestamptz not null default now(),
  unique (user_id, week_start)
);
alter table public.reviews enable row level security;

drop policy if exists "reviews_select_own" on public.reviews;
create policy "reviews_select_own" on public.reviews for select to authenticated using (user_id = auth.uid());
drop policy if exists "reviews_insert_own" on public.reviews;
create policy "reviews_insert_own" on public.reviews for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "reviews_update_own" on public.reviews;
create policy "reviews_update_own" on public.reviews for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, insert, update, delete on public.tasks to authenticated;
grant select, insert, update on public.reviews to authenticated;
