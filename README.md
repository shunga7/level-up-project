# Project Level Up: The Road to Ball State (Season 01)

PWA personal de progresión (Next.js + Supabase). Quick Log con XP, rangos, historial con deshacer y exportación JSON/CSV.

## Puesta en marcha
1. Supabase > SQL Editor: pega y corre `supabase/schema.sql`.
1b. Corre también `supabase/schema_002.sql` (cadenas y revisión), `schema_003.sql` (dinero) `schema_004.sql` (ajustes sincronizados) `schema_005.sql` (patrimonio) y `schema_006.sql` (páginas de categoría).
2. Supabase > Authentication > Users: crea tu usuario (email + contraseña). Luego desactiva "Allow new users to sign up".
3. Vercel: importa este repo y agrega las variables `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (ver `.env.example`).
4. iPhone: abre la URL en Safari > Compartir > Añadir a pantalla de inicio.

## Pruebas
`npm test` corre las pruebas de la lógica de XP (`lib/xp.js`).
