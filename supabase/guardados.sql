-- Ya aplicado en el proyecto MansoDex de Supabase. Una fila por cuenta, que solo puede leer y cambiar su dueño.
-- json y no jsonb: conserva el orden de las claves, que la web usa para comparar equipos
create table public.guardados (
  usuario uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  datos json not null check (json_typeof(datos) = 'object' and octet_length(datos::text) < 2000000),
  version integer not null default 1,
  actualizado timestamptz not null default now()
);
alter table public.guardados enable row level security;
revoke all on public.guardados from anon, authenticated;
grant select, insert, update on public.guardados to authenticated;
create policy "leer lo propio" on public.guardados for select to authenticated using ((select auth.uid()) = usuario);
create policy "crear lo propio" on public.guardados for insert to authenticated with check ((select auth.uid()) = usuario);
create policy "cambiar lo propio" on public.guardados for update to authenticated using ((select auth.uid()) = usuario) with check ((select auth.uid()) = usuario);
