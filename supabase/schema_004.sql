-- Parte 4: ajustes sincronizados (valores de XP, fecha de viaje, meta de ingresos, modo energía baja).
-- Pégalo en Supabase > SQL Editor > Run.
create table if not exists public.settings (
  user_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.settings enable row level security;

drop policy if exists "settings_select_own" on public.settings;
create policy "settings_select_own" on public.settings for select to authenticated using (user_id = auth.uid());
drop policy if exists "settings_insert_own" on public.settings;
create policy "settings_insert_own" on public.settings for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "settings_update_own" on public.settings;
create policy "settings_update_own" on public.settings for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

grant select, insert, update on public.settings to authenticated;
