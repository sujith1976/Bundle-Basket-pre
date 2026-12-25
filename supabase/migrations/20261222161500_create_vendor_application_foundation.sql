CREATE TABLE public.vendor_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  applicant_user_id uuid NOT NULL DEFAULT auth.uid()
    REFERENCES auth.users(id) ON DELETE RESTRICT,
  business_name text NOT NULL
    CHECK (
      business_name = pg_catalog.btrim(business_name)
      AND pg_catalog.char_length(business_name) BETWEEN 2 AND 160
    ),
  business_description text NOT NULL
    CHECK (pg_catalog.char_length(pg_catalog.btrim(business_description)) BETWEEN 1 AND 5000),
  business_type text NOT NULL
    CHECK (
      business_type = pg_catalog.btrim(business_type)
      AND pg_catalog.char_length(business_type) BETWEEN 1 AND 100
    ),
  business_location text NOT NULL
    CHECK (
      business_location = pg_catalog.btrim(business_location)
      AND pg_catalog.char_length(business_location) BETWEEN 1 AND 200
    ),
  contact_person_name text NOT NULL
    CHECK (
      contact_person_name = pg_catalog.btrim(contact_person_name)
      AND pg_catalog.char_length(contact_person_name) BETWEEN 1 AND 120
    ),
  contact_email text NOT NULL
    CHECK (
      contact_email = pg_catalog.btrim(contact_email)
      AND pg_catalog.char_length(contact_email) BETWEEN 3 AND 254
      AND contact_email ~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+[.][A-Z]{2,}$'
    ),
  contact_phone text NOT NULL
    CHECK (
      contact_phone = pg_catalog.btrim(contact_phone)
      AND pg_catalog.char_length(contact_phone) BETWEEN 7 AND 25
      AND contact_phone ~ '^[0-9+(). -]+$'
      AND contact_phone ~ '[0-9]'
    ),
  website_url text
    CHECK (
      website_url IS NULL
      OR (
        website_url = pg_catalog.btrim(website_url)
        AND pg_catalog.char_length(website_url) BETWEEN 8 AND 2048
        AND website_url ~* '^https?://'
      )
    ),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected')),
  submitted_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  reviewed_at timestamptz,
  reviewer_user_id uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  rejection_reason text
    CHECK (
      rejection_reason IS NULL
      OR pg_catalog.char_length(pg_catalog.btrim(rejection_reason)) BETWEEN 1 AND 2000
    ),
  vendor_id uuid UNIQUE
    REFERENCES public.vendors(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  CHECK (
    (status = 'pending'
      AND reviewed_at IS NULL
      AND reviewer_user_id IS NULL
      AND rejection_reason IS NULL
      AND vendor_id IS NULL)
    OR
    (status = 'approved'
      AND reviewed_at IS NOT NULL
      AND reviewer_user_id IS NOT NULL
      AND rejection_reason IS NULL
      AND vendor_id IS NOT NULL)
    OR
    (status = 'rejected'
      AND reviewed_at IS NOT NULL
      AND reviewer_user_id IS NOT NULL
      AND rejection_reason IS NOT NULL
      AND vendor_id IS NULL)
  )
);

CREATE TABLE public.vendor_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id uuid NOT NULL
    REFERENCES public.vendors(id) ON DELETE RESTRICT,
  user_id uuid NOT NULL
    REFERENCES auth.users(id) ON DELETE RESTRICT,
  role text NOT NULL
    CHECK (role IN ('owner', 'manager', 'staff')),
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'suspended', 'revoked')),
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  UNIQUE (vendor_id, user_id)
);

CREATE INDEX vendor_applications_applicant_submitted_at_idx
  ON public.vendor_applications (applicant_user_id, submitted_at DESC);
CREATE INDEX vendor_applications_status_submitted_at_idx
  ON public.vendor_applications (status, submitted_at DESC);
CREATE UNIQUE INDEX vendor_applications_one_pending_per_applicant_idx
  ON public.vendor_applications (applicant_user_id)
  WHERE status = 'pending';

CREATE INDEX vendor_memberships_user_status_idx
  ON public.vendor_memberships (user_id, status);
CREATE INDEX vendor_memberships_vendor_status_idx
  ON public.vendor_memberships (vendor_id, status);
CREATE UNIQUE INDEX vendor_memberships_one_active_owner_idx
  ON public.vendor_memberships (vendor_id)
  WHERE role = 'owner' AND status = 'active';

CREATE TRIGGER vendor_applications_set_updated_at
  BEFORE UPDATE ON public.vendor_applications
  FOR EACH ROW EXECUTE FUNCTION public.bundle_basket_catalog_set_updated_at();
CREATE TRIGGER vendor_memberships_set_updated_at
  BEFORE UPDATE ON public.vendor_memberships
  FOR EACH ROW EXECUTE FUNCTION public.bundle_basket_catalog_set_updated_at();

ALTER TABLE public.vendor_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendor_memberships ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.vendor_applications, public.vendor_memberships
FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.vendor_applications, public.vendor_memberships
TO authenticated;
GRANT INSERT (
  business_name,
  business_description,
  business_type,
  business_location,
  contact_person_name,
  contact_email,
  contact_phone,
  website_url
) ON TABLE public.vendor_applications
TO authenticated;

CREATE POLICY vendor_applications_select_own
  ON public.vendor_applications FOR SELECT TO authenticated
  USING (applicant_user_id = (SELECT auth.uid()));
CREATE POLICY vendor_applications_select_admin
  ON public.vendor_applications FOR SELECT TO authenticated
  USING (
    COALESCE(
      (SELECT auth.jwt() -> 'app_metadata' ->> 'vendor_admin'),
      'false'
    ) = 'true'
  );
CREATE POLICY vendor_applications_insert_own_pending
  ON public.vendor_applications FOR INSERT TO authenticated
  WITH CHECK (
    applicant_user_id = (SELECT auth.uid())
    AND status = 'pending'
    AND reviewed_at IS NULL
    AND reviewer_user_id IS NULL
    AND rejection_reason IS NULL
    AND vendor_id IS NULL
  );

CREATE POLICY vendor_memberships_select_own
  ON public.vendor_memberships FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));
CREATE POLICY vendor_memberships_select_admin
  ON public.vendor_memberships FOR SELECT TO authenticated
  USING (
    COALESCE(
      (SELECT auth.jwt() -> 'app_metadata' ->> 'vendor_admin'),
      'false'
    ) = 'true'
  );

CREATE FUNCTION public.approve_vendor_application(
  p_application_id uuid,
  p_vendor_image_url text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_application public.vendor_applications%ROWTYPE;
  v_reviewer_user_id uuid := auth.uid();
  v_slug_base text;
  v_slug text;
  v_vendor_id uuid;
BEGIN
  IF v_reviewer_user_id IS NULL
    OR COALESCE(auth.jwt() -> 'app_metadata' ->> 'vendor_admin', 'false') <> 'true' THEN
    RAISE EXCEPTION 'Administrator authorization is required.'
      USING ERRCODE = '42501';
  END IF;
  IF p_application_id IS NULL
    OR p_vendor_image_url IS NULL
    OR pg_catalog.char_length(pg_catalog.btrim(p_vendor_image_url)) NOT BETWEEN 1 AND 2048
    OR pg_catalog.btrim(p_vendor_image_url) !~* '^https://[^[:space:]]+$' THEN
    RAISE EXCEPTION 'A valid application and HTTPS vendor image URL are required.'
      USING ERRCODE = '22023';
  END IF;

  SELECT application.*
  INTO v_application
  FROM public.vendor_applications AS application
  WHERE application.id = p_application_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'The vendor application was not found.'
      USING ERRCODE = 'P0002';
  END IF;
  IF v_reviewer_user_id = v_application.applicant_user_id THEN
    RAISE EXCEPTION 'Administrators cannot review their own vendor applications.'
      USING ERRCODE = '42501';
  END IF;

  IF v_application.status = 'approved' AND v_application.vendor_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.vendor_memberships AS membership
      WHERE membership.vendor_id = v_application.vendor_id
        AND membership.user_id = v_application.applicant_user_id
        AND membership.role = 'owner'
        AND membership.status = 'active'
    ) THEN
      RAISE EXCEPTION 'The approved application is missing its active owner membership.'
        USING ERRCODE = '23514';
    END IF;
    RETURN v_application.vendor_id;
  END IF;

  IF v_application.status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending applications can be approved.'
      USING ERRCODE = '22023';
  END IF;

  v_slug_base := pg_catalog.btrim(
    pg_catalog.regexp_replace(
      pg_catalog.lower(pg_catalog.btrim(v_application.business_name)),
      '[^a-z0-9]+',
      '-',
      'g'
    ),
    '-'
  );
  IF v_slug_base = '' THEN
    v_slug_base := 'vendor';
  END IF;
  v_slug := pg_catalog.left(v_slug_base, 48)
    || '-'
    || pg_catalog.substr(pg_catalog.replace(p_application_id::text, '-', ''), 1, 12);

  INSERT INTO public.vendors (
    slug,
    name,
    tagline,
    location,
    image_url,
    status
  )
  VALUES (
    v_slug,
    pg_catalog.btrim(v_application.business_name),
    pg_catalog.btrim(v_application.business_type),
    pg_catalog.btrim(v_application.business_location),
    pg_catalog.btrim(p_vendor_image_url),
    'approved'
  )
  RETURNING id INTO v_vendor_id;

  INSERT INTO public.vendor_memberships (vendor_id, user_id, role, status)
  VALUES (v_vendor_id, v_application.applicant_user_id, 'owner', 'active');

  UPDATE public.vendor_applications
  SET status = 'approved',
      reviewed_at = pg_catalog.now(),
      reviewer_user_id = v_reviewer_user_id,
      rejection_reason = NULL,
      vendor_id = v_vendor_id
  WHERE id = p_application_id;

  RETURN v_vendor_id;
END;
$$;

CREATE FUNCTION public.reject_vendor_application(
  p_application_id uuid,
  p_rejection_reason text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_application public.vendor_applications%ROWTYPE;
  v_reviewer_user_id uuid := auth.uid();
  v_rejection_reason text;
BEGIN
  IF v_reviewer_user_id IS NULL
    OR COALESCE(auth.jwt() -> 'app_metadata' ->> 'vendor_admin', 'false') <> 'true' THEN
    RAISE EXCEPTION 'Administrator authorization is required.'
      USING ERRCODE = '42501';
  END IF;
  IF p_application_id IS NULL
    OR p_rejection_reason IS NULL
    OR pg_catalog.char_length(pg_catalog.btrim(p_rejection_reason)) NOT BETWEEN 1 AND 2000 THEN
    RAISE EXCEPTION 'A valid application and rejection reason are required.'
      USING ERRCODE = '22023';
  END IF;
  v_rejection_reason := pg_catalog.btrim(p_rejection_reason);

  SELECT application.*
  INTO v_application
  FROM public.vendor_applications AS application
  WHERE application.id = p_application_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'The vendor application was not found.'
      USING ERRCODE = 'P0002';
  END IF;
  IF v_reviewer_user_id = v_application.applicant_user_id THEN
    RAISE EXCEPTION 'Administrators cannot review their own vendor applications.'
      USING ERRCODE = '42501';
  END IF;

  IF v_application.status = 'rejected'
    AND v_application.reviewer_user_id = v_reviewer_user_id
    AND v_application.rejection_reason = v_rejection_reason THEN
    RETURN v_application.id;
  END IF;
  IF v_application.status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending applications can be rejected.'
      USING ERRCODE = '22023';
  END IF;

  UPDATE public.vendor_applications
  SET status = 'rejected',
      reviewed_at = pg_catalog.now(),
      reviewer_user_id = v_reviewer_user_id,
      rejection_reason = v_rejection_reason
  WHERE id = p_application_id;

  RETURN p_application_id;
END;
$$;

ALTER FUNCTION public.approve_vendor_application(uuid, text) OWNER TO postgres;
ALTER FUNCTION public.reject_vendor_application(uuid, text) OWNER TO postgres;

REVOKE ALL ON FUNCTION public.approve_vendor_application(uuid, text)
FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.reject_vendor_application(uuid, text)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.approve_vendor_application(uuid, text)
TO authenticated;
GRANT EXECUTE ON FUNCTION public.reject_vendor_application(uuid, text)
TO authenticated;

COMMENT ON TABLE public.vendor_applications IS
  'Vendor applications. Applicants can submit once while pending and read their own application; review fields change only through administrator-authorized functions.';
COMMENT ON TABLE public.vendor_memberships IS
  'Vendor membership. Authenticated users can read their own memberships; membership writes are reserved for trusted administrator operations.';
COMMENT ON FUNCTION public.approve_vendor_application(uuid, text) IS
  'Requires a signed app_metadata.vendor_admin=true claim. Provision that claim only through a trusted server-side Supabase Admin API workflow; never from user-editable metadata.';
COMMENT ON FUNCTION public.reject_vendor_application(uuid, text) IS
  'Requires a signed app_metadata.vendor_admin=true claim. Provision that claim only through a trusted server-side Supabase Admin API workflow; never from user-editable metadata.';
