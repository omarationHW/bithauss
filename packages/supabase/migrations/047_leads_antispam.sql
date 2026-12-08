-- ============================================================
-- 047 · Leads: antispam
-- ============================================================
-- Hasta ahora el formulario de contacto insertaba el lead directo desde el
-- navegador con la llave pública (anon). La política de 012 exigía una
-- propiedad publicada, pero nada impedía que un script mandara miles de leads
-- válidos contra una propiedad real.
--
-- Desde esta versión el formulario manda el lead a /api/leads (servidor): ahí
-- se aplican límite por IP, campo trampa, tiempo mínimo y validación, y se
-- inserta con la service role.
--
-- IMPORTANTE: correr DESPUÉS de que esté desplegada la versión web con
-- /api/leads. Si se corre antes, el formulario viejo deja de poder guardar.
--
-- 1. Se quita el permiso de insertar leads desde el navegador.
-- 2. Tope en la base (aplica a cualquier camino, también a la API):
--    - el mismo correo no puede dejar más de 10 leads en una hora (un comprador
--      activo contacta varias propiedades);
--    - el mismo correo no puede repetir lead en la misma propiedad en 10 min.
-- ============================================================

-- ── 1. Sin inserción desde el navegador ─────────────────────
drop policy if exists "Anyone can create a lead" on leads;
revoke insert on table leads from anon, authenticated;

-- ── 2. Tope por correo ──────────────────────────────────────
create index if not exists idx_leads_email_created on leads (lower(email), created_at desc);

create or replace function public.leads_rate_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text := lower(trim(new.email));
  v_hour  int;
  v_dup   int;
begin
  select count(*) into v_hour
    from leads
   where lower(email) = v_email
     and created_at > now() - interval '1 hour';
  if v_hour >= 10 then
    raise exception 'Demasiados mensajes desde este correo; intenta más tarde'
      using errcode = 'P0001';
  end if;

  select count(*) into v_dup
    from leads
   where lower(email) = v_email
     and property_id = new.property_id
     and created_at > now() - interval '10 minutes';
  if v_dup > 0 then
    raise exception 'Demasiados mensajes: ya enviaste uno sobre esta propiedad'
      using errcode = 'P0001';
  end if;

  return new;
end;
$$;

revoke all on function public.leads_rate_guard() from public;

drop trigger if exists leads_rate_guard on leads;
create trigger leads_rate_guard
  before insert on leads
  for each row execute function public.leads_rate_guard();

-- ── Verificación ────────────────────────────────────────────
-- Debe regresar 0 filas (ninguna política de INSERT en leads):
--   select policyname from pg_policies where tablename = 'leads' and cmd = 'INSERT';
-- Debe regresar false para anon:
--   select has_table_privilege('anon', 'public.leads', 'INSERT');
