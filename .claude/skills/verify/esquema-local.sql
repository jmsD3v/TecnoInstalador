-- SOLO PARA LA BASE LOCAL DE PRUEBA. No es una migración: no lo apliques en producción.
--
-- El código usa tablas y columnas que no están en supabase/migrations. Esto las
-- completa para poder levantar la app en local. `quote_requests` y `reviews_count`
-- salen de docs/superpowers/plans; el resto está deducido del código y puede
-- diferir de producción. Cuando el esquema real esté en migraciones, borrá este archivo.

ALTER TABLE installers
  ADD COLUMN IF NOT EXISTS titulo_profesional text,
  ADD COLUMN IF NOT EXISTS is_verified boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS reviews_count int NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS referral_code text UNIQUE,
  ADD COLUMN IF NOT EXISTS referred_by uuid REFERENCES installers(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS referral_rewarded_at timestamptz,
  ADD COLUMN IF NOT EXISTS banner_position_y int DEFAULT 50,
  ADD COLUMN IF NOT EXISTS wa_email_last_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS welcome_email_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS onboarding_nudge_sent_at timestamptz,
  ADD COLUMN IF NOT EXISTS upgrade_nudge_sent_at timestamptz;

CREATE TABLE IF NOT EXISTS quote_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  installer_id uuid NOT NULL REFERENCES installers(id) ON DELETE CASCADE,
  client_name text,
  client_phone text,
  job_description text,
  service text,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'won', 'lost')),
  notes text,
  auto_review_sent boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  installer_id uuid NOT NULL REFERENCES installers(id) ON DELETE CASCADE,
  type text NOT NULL,
  title text NOT NULL,
  body text,
  link text,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS custom_domains (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  installer_id uuid NOT NULL UNIQUE REFERENCES installers(id) ON DELETE CASCADE,
  domain text NOT NULL UNIQUE,
  verified boolean NOT NULL DEFAULT false,
  dns_verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS verification_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  installer_id uuid NOT NULL REFERENCES installers(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending',
  doc_urls text[] NOT NULL DEFAULT '{}',
  admin_note text,
  reviewed_at timestamptz,
  reviewed_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS profile_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  installer_id uuid NOT NULL REFERENCES installers(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['quote_requests', 'notifications', 'custom_domains', 'verification_requests', 'profile_events'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS "local_owner" ON %I', t);
    EXECUTE format(
      'CREATE POLICY "local_owner" ON %I FOR ALL USING (installer_id IN (SELECT id FROM installers WHERE user_id = auth.uid()))', t);
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
