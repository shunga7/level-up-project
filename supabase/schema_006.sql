-- Parte 6: registros de las páginas de categoría (peso, marcas de fuerza, ideas de video,
-- errores de LoL, lista de deseos, etc.). Una sola tabla flexible.
-- Pégalo en Supabase > SQL Editor > Run.
create table if not exists public.entries (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  type        text not null,
  data        jsonb not null default '{}'::jsonb,
  occurred_on date not null default current_date,
  created_at  timestamptz not null default now()
);
create index if not exists entries_user_type_idx on public.entries (user_id, type, occurred_on desc);
alter table public.entries enable row level security;

drop policy if exists "entries_select_own" on public.entries;
create policy "entries_select_own" on public.entries for select to authenticated using (user_id = auth.uid());
drop policy if exists "entries_insert_own" on public.entries;
create policy "entries_insert_own" on public.entries for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "entries_update_own" on public.entries;
create policy "entries_update_own" on public.entries for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "entries_delete_own" on public.entries;
create policy "entries_delete_own" on public.entries for delete to authenticated using (user_id = auth.uid());

grant select, insert, update, delete on public.entries to authenticated;
