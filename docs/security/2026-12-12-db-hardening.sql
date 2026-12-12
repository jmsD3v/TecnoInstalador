-- ─────────────────────────────────────────────────────────────────────────────
-- TecnoInstalador · Endurecimiento de la base (12/12/2026)
--
-- NO está en supabase/migrations a propósito: corre directo sobre producción,
-- así que se aplica a mano desde el SQL Editor de Supabase, después de revisarlo.
-- Requiere que esté publicado el código de esta rama (la página de reseñas ya no
-- lee review_invites con la clave pública y los pagos escriben con la clave de servicio).
--
-- Qué arregla:
--  1. Cualquiera podía listar TODOS los links de reseña (token + email/teléfono del cliente).
--  2. Cualquiera podía insertar reseñas directo con la clave pública, sin link.
--  3. Un instalador podía cambiar puntaje u ocultar sus propias reseñas (solo debe responder).
--  4. Un instalador podía subirse solo a PRO/PREMIUM o marcarse como verificado.
--  5. increment_stat y rls_auto_enable se podían llamar sin sesión (inflar estadísticas).
--  6. Funciones con search_path mutable (aviso de Supabase).
-- ─────────────────────────────────────────────────────────────────────────────

BEGIN;

-- 1 y 2: links de reseña y alta de reseñas solo vía API (clave de servicio)
DROP POLICY IF EXISTS "review_invites_token_read" ON public.review_invites;
DROP POLICY IF EXISTS "reviews_anyone_insert" ON public.reviews;

-- 3: el instalador solo puede escribir su respuesta, no el puntaje ni la visibilidad
REVOKE UPDATE ON public.reviews FROM anon, authenticated;
GRANT UPDATE (reply_from_installer, reply_at) ON public.reviews TO authenticated;

-- 4: columnas que solo cambian el sistema o el admin (clave de servicio)
CREATE OR REPLACE FUNCTION public.protect_installer_privileged_columns()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  col text;
  protected text[] := ARRAY[
    'plan', 'trial_ends_at', 'plan_expires_at', 'subscription_id',
    'is_verified', 'avg_rating', 'total_reviews', 'reviews_count',
    'referral_rewarded_at', 'is_active'
  ];
  new_row jsonb;
  old_row jsonb;
BEGIN
  -- Solo se limita a usuarios comunes; service_role y funciones del sistema pasan
  IF current_user NOT IN ('anon', 'authenticated') THEN
    RETURN NEW;
  END IF;

  new_row := to_jsonb(NEW);

  IF TG_OP = 'INSERT' THEN
    -- Un perfil nuevo siempre arranca en FREE, sin verificar y sin reseñas
    NEW := jsonb_populate_record(NEW, jsonb_build_object(
      'plan', 'FREE', 'trial_ends_at', NULL, 'plan_expires_at', NULL,
      'subscription_id', NULL, 'is_verified', false, 'avg_rating', 0,
      'total_reviews', 0, 'reviews_count', 0, 'referral_rewarded_at', NULL,
      'is_active', true
    ) - COALESCE((SELECT array_agg(k) FROM unnest(protected) k WHERE NOT new_row ? k), '{}'::text[]));
    RETURN NEW;
  END IF;

  -- UPDATE: se conservan los valores anteriores de las columnas protegidas
  old_row := to_jsonb(OLD);
  FOREACH col IN ARRAY protected LOOP
    IF old_row ? col AND new_row -> col IS DISTINCT FROM old_row -> col THEN
      new_row := jsonb_set(new_row, ARRAY[col], old_row -> col);
    END IF;
  END LOOP;
  NEW := jsonb_populate_record(NEW, new_row);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_installer_privileged_columns ON public.installers;
CREATE TRIGGER protect_installer_privileged_columns
  BEFORE INSERT OR UPDATE ON public.installers
  FOR EACH ROW EXECUTE FUNCTION public.protect_installer_privileged_columns();

-- El recálculo de puntaje lo dispara una reseña; corre como dueño para poder
-- actualizar las columnas protegidas
ALTER FUNCTION public.update_installer_rating() SECURITY DEFINER;

-- 5: estas funciones solo las usa el servidor
REVOKE EXECUTE ON FUNCTION public.increment_stat(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated;

-- 6: search_path fijo en las funciones que marcó Supabase
DO $$
DECLARE f record;
BEGIN
  FOR f IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN ('increment_stat', 'update_installer_rank',
                        'update_installer_rating', 'update_subscriptions_updated_at')
  LOOP
    EXECUTE format('ALTER FUNCTION %s SET search_path = public', f.sig);
  END LOOP;
END $$;

COMMIT;

-- Además, en el panel de Supabase (no es SQL):
--   Authentication → Providers → Email → activar "Leaked password protection".
