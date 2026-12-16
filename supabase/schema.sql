-- Project Level Up: esquema de la base de datos.
-- Pégalo completo en Supabase > SQL Editor > New query > Run.
-- Es seguro correrlo más de una vez.

create table if not exists public.logs (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  activity_key   text not null,
  activity_label text not null,
  category       text not null check (category in
                   ('lifestyle','wealth','languages','esports','physique','creator','style')),
  xp_base        integer not null check (xp_base >= 0),
  xp_awarded     integer not null check (xp_awarded >= 0),
  formula        text,
  note           text,
  occurred_on    date not null,
  created_at     timestamptz not null default now(),
  undone_at      timestamptz
);

create index if not exists logs_user_day_idx on public.logs (user_id, occurred_on desc);

alter table public.logs enable row level security;

-- Cada persona solo ve y toca sus propios registros.
drop policy if exists "logs_select_own" on public.logs;
create policy "logs_select_own" on public.logs
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "logs_insert_own" on public.logs;
create policy "logs_insert_own" on public.logs
  for insert to authenticated with check (user_id = auth.uid());

-- Solo se permite actualizar (para deshacer). No hay política de borrado:
-- el historial no se borra, se marca como deshecho.
drop policy if exists "logs_update_own" on public.logs;
create policy "logs_update_own" on public.logs
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Permisos de la tabla para usuarios con sesión iniciada.
-- (Sin esto aparece "permission denied for table logs".)
grant usage on schema public to authenticated;
grant select, insert, update on public.logs to authenticated;
