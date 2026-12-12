CREATE TABLE public.customer_addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid()
    REFERENCES auth.users(id) ON DELETE CASCADE,
  label text NOT NULL DEFAULT 'Home'
    CHECK (pg_catalog.char_length(pg_catalog.btrim(label)) BETWEEN 1 AND 40),
  recipient_name text NOT NULL
    CHECK (pg_catalog.char_length(pg_catalog.btrim(recipient_name)) BETWEEN 1 AND 100),
  phone text NOT NULL
    CHECK (
      pg_catalog.char_length(pg_catalog.btrim(phone)) BETWEEN 7 AND 25
      AND pg_catalog.btrim(phone) ~ '^[0-9+(). -]+$'
      AND pg_catalog.btrim(phone) ~ '[0-9]'
    ),
  address_line1 text NOT NULL
    CHECK (pg_catalog.char_length(pg_catalog.btrim(address_line1)) BETWEEN 1 AND 200),
  address_line2 text
    CHECK (address_line2 IS NULL OR pg_catalog.char_length(pg_catalog.btrim(address_line2)) <= 200),
  landmark text
    CHECK (landmark IS NULL OR pg_catalog.char_length(pg_catalog.btrim(landmark)) <= 100),
  city text NOT NULL
    CHECK (pg_catalog.char_length(pg_catalog.btrim(city)) BETWEEN 1 AND 100),
  state text NOT NULL
    CHECK (pg_catalog.char_length(pg_catalog.btrim(state)) BETWEEN 1 AND 100),
  postal_code text NOT NULL
    CHECK (pg_catalog.char_length(pg_catalog.btrim(postal_code)) BETWEEN 3 AND 20),
  country text NOT NULL DEFAULT 'India'
    CHECK (pg_catalog.char_length(pg_catalog.btrim(country)) BETWEEN 1 AND 80),
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);

CREATE INDEX customer_addresses_user_created_at_idx
  ON public.customer_addresses (user_id, created_at DESC);

CREATE UNIQUE INDEX customer_addresses_one_default_per_user_idx
  ON public.customer_addresses (user_id)
  WHERE is_default;

CREATE FUNCTION public.bundle_basket_customer_addresses_before_write()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := pg_catalog.now();

  IF NEW.is_default THEN
    UPDATE public.customer_addresses
    SET is_default = false
    WHERE user_id = NEW.user_id
      AND id IS DISTINCT FROM NEW.id
      AND is_default;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER customer_addresses_before_write
  BEFORE INSERT OR UPDATE ON public.customer_addresses
  FOR EACH ROW EXECUTE FUNCTION public.bundle_basket_customer_addresses_before_write();

ALTER TABLE public.customer_addresses ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.customer_addresses
FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE
ON TABLE public.customer_addresses
TO authenticated;

CREATE POLICY customer_addresses_select_own
  ON public.customer_addresses FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY customer_addresses_insert_own
  ON public.customer_addresses FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY customer_addresses_update_own
  ON public.customer_addresses FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY customer_addresses_delete_own
  ON public.customer_addresses FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));
