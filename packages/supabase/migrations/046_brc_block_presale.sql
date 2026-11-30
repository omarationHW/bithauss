-- ============================================================
-- 046 · No certificar preventas
-- ============================================================
-- BitHauss no certifica terrenos, remates ni preventas. Una preventa se
-- detecta por cómo se anuncia ("PREVENTA", "pre-venta", "pre venta") en el
-- título o la descripción; misma regla que apps/web/src/lib/presale.ts.
-- Se bloquea el envío (salir de BORRADOR), no el borrador ni los expedientes
-- que ya estaban en curso. Idempotente.
-- ============================================================

create or replace function public.is_presale_text(p_title text, p_description text)
returns boolean language sql immutable as $$
  -- "no es preventa", "sin preventa" o "ni preventa" dicen lo contrario.
  select regexp_replace(
           coalesce(p_title, '') || ' ' || coalesce(p_description, ''),
           '\m(no[[:space:]]+(es|son|está|esta|hay)[[:space:]]+((una?|de|en)[[:space:]]+)?|sin[[:space:]]+|ni[[:space:]]+)pre[[:space:]_–-]?ventas?\M',
           ' ', 'gi')
         ~* '\mpre[[:space:]_–-]?ventas?\M|\mpresale\M';
$$;

create or replace function public.brc_expedientes_block_presale()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status::text <> 'BORRADOR'
     and (tg_op = 'INSERT' or old.status::text = 'BORRADOR')
     and exists (select 1 from properties p
                  where p.id = new.property_id
                    and public.is_presale_text(p.title, p.description)) then
    raise exception 'La certificación BRC no aplica a preventas'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists brc_expedientes_block_presale on brc_expedientes;
create trigger brc_expedientes_block_presale
  before insert or update of status on brc_expedientes
  for each row execute function public.brc_expedientes_block_presale();
