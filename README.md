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

## Atajos para registrar sin abrir la app a mano
Abre la app con un enlace y registra al instante (después de haber iniciado sesión una vez):
- `https://TU-APP.vercel.app/?log=gym` registra Gym Session.
- Claves: `gym`, `english`, `third_lang`, `ranked`, `tilt`, `replay`, `video`, `work`, `application`, `social`, `explore`, `sleep`, `rest`.
- `https://TU-APP.vercel.app/?tab=log` abre directo la pestaña Log.

En el iPhone: app Atajos > nuevo atajo > "Abrir URLs" con uno de esos enlaces > "Añadir a pantalla de inicio".
Cuidado: cada vez que abres el enlace se crea un registro (con los mismos topes y avisos de siempre).
