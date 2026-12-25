ALTER TABLE public.products
  ADD COLUMN image_storage_path text,
  ADD COLUMN reviewer_user_id uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  ADD COLUMN reviewed_at timestamptz,
  ADD COLUMN rejection_reason text
    CHECK (
      rejection_reason IS NULL
      OR pg_catalog.char_length(pg_catalog.btrim(rejection_reason)) BETWEEN 1 AND 2000
    );

ALTER TABLE public.products
  DROP CONSTRAINT products_status_check,
  ADD CONSTRAINT products_status_check
    CHECK (status IN ('draft', 'pending_review', 'published', 'rejected', 'archived'));

ALTER TABLE public.products
  ADD CONSTRAINT products_review_metadata_check
    CHECK (
      status <> 'pending_review'
      OR (reviewed_at IS NULL AND reviewer_user_id IS NULL AND rejection_reason IS NULL)
    ),
  ADD CONSTRAINT products_rejected_metadata_check
    CHECK (
      status <> 'rejected'
      OR (
        reviewed_at IS NOT NULL
        AND reviewer_user_id IS NOT NULL
        AND rejection_reason IS NOT NULL
      )
    );

ALTER TABLE public.products
  ADD CONSTRAINT products_id_vendor_id_unique UNIQUE (id, vendor_id);

CREATE TABLE public.vendor_product_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id uuid NOT NULL
    REFERENCES public.vendors(id) ON DELETE RESTRICT,
  product_id uuid NOT NULL,
  submission_type text NOT NULL CHECK (submission_type IN ('initial', 'change')),
  submitted_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  proposed_name text NOT NULL CHECK (pg_catalog.length(pg_catalog.btrim(proposed_name)) > 0),
  proposed_description text NOT NULL DEFAULT '',
  proposed_image_storage_path text NOT NULL,
  proposed_tags text[] NOT NULL DEFAULT '{}',
  proposed_category_ids uuid[] NOT NULL,
  proposed_purpose_ids uuid[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected', 'withdrawn')),
  submitted_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  reviewed_at timestamptz,
  reviewer_user_id uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  rejection_reason text
    CHECK (
      rejection_reason IS NULL
      OR pg_catalog.char_length(pg_catalog.btrim(rejection_reason)) BETWEEN 1 AND 2000
    ),
  withdrawn_at timestamptz,
  withdrawn_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  FOREIGN KEY (product_id, vendor_id)
    REFERENCES public.products(id, vendor_id) ON DELETE RESTRICT,
  CHECK (
    (status = 'pending'
      AND reviewed_at IS NULL
      AND reviewer_user_id IS NULL
      AND rejection_reason IS NULL
      AND withdrawn_at IS NULL
      AND withdrawn_by IS NULL)
    OR
    (status = 'approved'
      AND reviewed_at IS NOT NULL
      AND reviewer_user_id IS NOT NULL
      AND rejection_reason IS NULL
      AND withdrawn_at IS NULL
      AND withdrawn_by IS NULL)
    OR
    (status = 'rejected'
      AND reviewed_at IS NOT NULL
      AND reviewer_user_id IS NOT NULL
      AND rejection_reason IS NOT NULL
      AND withdrawn_at IS NULL
      AND withdrawn_by IS NULL)
    OR
    (status = 'withdrawn'
      AND reviewed_at IS NULL
      AND reviewer_user_id IS NULL
      AND rejection_reason IS NULL
      AND withdrawn_at IS NOT NULL
      AND withdrawn_by IS NOT NULL)
  )
);

CREATE TABLE public.vendor_product_price_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id uuid NOT NULL
    REFERENCES public.vendors(id) ON DELETE RESTRICT,
  product_id uuid NOT NULL,
  changed_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  old_price numeric(12, 2) NOT NULL CHECK (old_price >= 0),
  old_original_price numeric(12, 2) NOT NULL CHECK (old_original_price >= old_price),
  new_price numeric(12, 2) NOT NULL CHECK (new_price >= 0),
  new_original_price numeric(12, 2) NOT NULL CHECK (new_original_price >= new_price),
  changed_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  FOREIGN KEY (product_id, vendor_id)
    REFERENCES public.products(id, vendor_id) ON DELETE RESTRICT
);

CREATE INDEX vendor_product_submissions_vendor_created_idx
  ON public.vendor_product_submissions (vendor_id, submitted_at DESC);
CREATE INDEX vendor_product_submissions_product_created_idx
  ON public.vendor_product_submissions (product_id, submitted_at DESC);
CREATE UNIQUE INDEX vendor_product_submissions_one_pending_per_product_idx
  ON public.vendor_product_submissions (product_id)
  WHERE status = 'pending';
CREATE INDEX vendor_product_price_history_product_changed_idx
  ON public.vendor_product_price_history (product_id, changed_at DESC);
CREATE INDEX vendor_product_price_history_vendor_changed_idx
  ON public.vendor_product_price_history (vendor_id, changed_at DESC);
CREATE INDEX products_image_storage_path_idx
  ON public.products (image_storage_path)
  WHERE image_storage_path IS NOT NULL;

CREATE TRIGGER vendor_product_submissions_set_updated_at
  BEFORE UPDATE ON public.vendor_product_submissions
  FOR EACH ROW EXECUTE FUNCTION public.bundle_basket_catalog_set_updated_at();

CREATE FUNCTION public.vendor_product_prevent_vendor_reassignment()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.vendor_id IS DISTINCT FROM OLD.vendor_id THEN
    RAISE EXCEPTION 'A product cannot be reassigned to another vendor.'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER products_vendor_id_immutable
  BEFORE UPDATE OF vendor_id ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.vendor_product_prevent_vendor_reassignment();

CREATE FUNCTION public.vendor_products_validate_stock()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.stock_quantity = 0 AND NEW.in_stock THEN
    RAISE EXCEPTION 'A product with zero tracked stock cannot be marked in stock.'
      USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER products_validate_stock
  BEFORE INSERT OR UPDATE OF stock_quantity, in_stock ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.vendor_products_validate_stock();

CREATE FUNCTION public.vendor_membership_has_role(
  p_vendor_id uuid,
  p_allowed_roles text[]
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p_vendor_id IS NOT NULL
    AND auth.uid() IS NOT NULL
    AND COALESCE(pg_catalog.cardinality(p_allowed_roles), 0) > 0
    AND EXISTS (
      SELECT 1
      FROM public.vendor_memberships AS membership
      JOIN public.vendors AS vendor ON vendor.id = membership.vendor_id
      WHERE membership.vendor_id = p_vendor_id
        AND membership.user_id = auth.uid()
        AND membership.status = 'active'
        AND vendor.status = 'approved'
        AND membership.role = ANY (p_allowed_roles)
    );
$$;

CREATE FUNCTION public.vendor_product_membership_has_role(
  p_product_id uuid,
  p_allowed_roles text[]
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p_product_id IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.products AS product
      WHERE product.id = p_product_id
        AND public.vendor_membership_has_role(product.vendor_id, p_allowed_roles)
    );
$$;

CREATE FUNCTION public.vendor_product_image_write_allowed(p_object_name text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_vendor_id uuid;
  v_product_id uuid;
  v_membership_id uuid;
  v_product_status text;
BEGIN
  IF p_object_name IS NULL
    OR p_object_name !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/[A-Za-z0-9][A-Za-z0-9._-]{0,127}$' THEN
    RETURN false;
  END IF;

  v_vendor_id := pg_catalog.split_part(p_object_name, '/', 1)::uuid;
  v_product_id := pg_catalog.split_part(p_object_name, '/', 2)::uuid;

  SELECT membership.id INTO v_membership_id
  FROM public.vendor_memberships AS membership
  JOIN public.vendors AS vendor ON vendor.id = membership.vendor_id
  WHERE membership.vendor_id = v_vendor_id
    AND membership.user_id = auth.uid()
    AND membership.status = 'active'
    AND membership.role IN ('owner', 'manager')
    AND vendor.status = 'approved'
  FOR SHARE OF membership, vendor;
  IF NOT FOUND THEN
    RETURN false;
  END IF;

  SELECT product.status INTO v_product_status
  FROM public.products AS product
  WHERE product.id = v_product_id
    AND product.vendor_id = v_vendor_id
  FOR SHARE;
  IF NOT FOUND
    OR v_product_status NOT IN ('draft', 'rejected', 'published') THEN
    RETURN false;
  END IF;

  RETURN v_product_status <> 'published'
    OR NOT EXISTS (
      SELECT 1
      FROM public.vendor_product_submissions AS submission
      WHERE submission.product_id = v_product_id
        AND submission.status = 'pending'
    );
END;
$$;

CREATE FUNCTION public.vendor_product_image_read_allowed(p_object_name text)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_vendor_id uuid;
  v_product_id uuid;
BEGIN
  IF p_object_name IS NULL
    OR p_object_name !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/[A-Za-z0-9][A-Za-z0-9._-]{0,127}$' THEN
    RETURN false;
  END IF;

  v_vendor_id := pg_catalog.split_part(p_object_name, '/', 1)::uuid;
  v_product_id := pg_catalog.split_part(p_object_name, '/', 2)::uuid;

  RETURN (
      public.vendor_membership_has_role(
        v_vendor_id, ARRAY['owner', 'manager', 'staff']
      )
      AND (
        EXISTS (
          SELECT 1
          FROM public.products AS product
          WHERE product.id = v_product_id
            AND product.vendor_id = v_vendor_id
            AND product.image_storage_path = p_object_name
        )
        OR EXISTS (
          SELECT 1
          FROM public.vendor_product_submissions AS submission
          WHERE submission.product_id = v_product_id
            AND submission.vendor_id = v_vendor_id
            AND submission.proposed_image_storage_path = p_object_name
        )
      )
    )
    OR (
      COALESCE(auth.jwt() -> 'app_metadata' ->> 'vendor_admin', 'false') = 'true'
      AND EXISTS (
        SELECT 1
        FROM public.vendor_product_submissions AS submission
        WHERE submission.product_id = v_product_id
          AND submission.vendor_id = v_vendor_id
          AND submission.proposed_image_storage_path = p_object_name
          AND submission.status = 'pending'
      )
    );
END;
$$;

CREATE FUNCTION public.vendor_product_image_lock(p_object_name text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF p_object_name IS NULL THEN
    RAISE EXCEPTION 'A product image path is required.'
      USING ERRCODE = '22023';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(
      'bundlebasket-product-images/' || p_object_name,
      0
    )
  );
END;
$$;

CREATE FUNCTION public.vendor_product_image_delete_allowed(p_object_name text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_vendor_id uuid;
  v_product_id uuid;
  v_membership_id uuid;
BEGIN
  IF p_object_name IS NULL
    OR p_object_name !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/[A-Za-z0-9][A-Za-z0-9._-]{0,127}$' THEN
    RETURN false;
  END IF;

  v_vendor_id := pg_catalog.split_part(p_object_name, '/', 1)::uuid;
  v_product_id := pg_catalog.split_part(p_object_name, '/', 2)::uuid;

  SELECT membership.id INTO v_membership_id
  FROM public.vendor_memberships AS membership
  JOIN public.vendors AS vendor ON vendor.id = membership.vendor_id
  WHERE membership.vendor_id = v_vendor_id
    AND membership.user_id = auth.uid()
    AND membership.status = 'active'
    AND membership.role IN ('owner', 'manager')
    AND vendor.status = 'approved'
  FOR SHARE OF membership, vendor;
  IF NOT FOUND THEN
    RETURN false;
  END IF;

  PERFORM public.vendor_product_image_lock(p_object_name);

  RETURN EXISTS (
      SELECT 1
      FROM public.products AS product
      WHERE product.id = v_product_id
        AND product.vendor_id = v_vendor_id
    )
    AND NOT EXISTS (
      SELECT 1
      FROM public.products AS product
      WHERE product.id = v_product_id
        AND product.vendor_id = v_vendor_id
        AND product.image_storage_path = p_object_name
    )
    AND NOT EXISTS (
      SELECT 1
      FROM public.vendor_product_submissions AS submission
      WHERE submission.product_id = v_product_id
        AND submission.vendor_id = v_vendor_id
        AND submission.proposed_image_storage_path = p_object_name
    );
END;
$$;

CREATE FUNCTION public.vendor_require_product_role(
  p_vendor_id uuid,
  p_allowed_roles text[]
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_membership_id uuid;
BEGIN
  SELECT membership.id INTO v_membership_id
  FROM public.vendor_memberships AS membership
  JOIN public.vendors AS vendor ON vendor.id = membership.vendor_id
  WHERE membership.vendor_id = p_vendor_id
    AND membership.user_id = auth.uid()
    AND membership.status = 'active'
    AND vendor.status = 'approved'
    AND membership.role = ANY (p_allowed_roles)
  FOR SHARE OF membership, vendor;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Active membership in an approved vendor with the required role is required.'
      USING ERRCODE = '42501';
  END IF;
END;
$$;

CREATE FUNCTION public.vendor_validate_product_taxonomy(
  p_category_ids uuid[],
  p_purpose_ids uuid[]
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_count bigint;
BEGIN
  IF p_category_ids IS NULL
    OR pg_catalog.cardinality(p_category_ids) = 0
    OR pg_catalog.array_position(p_category_ids, NULL) IS NOT NULL
    OR p_purpose_ids IS NULL
    OR pg_catalog.array_position(p_purpose_ids, NULL) IS NOT NULL THEN
    RAISE EXCEPTION 'At least one category is required; category and purpose IDs cannot be null.'
      USING ERRCODE = '22023';
  END IF;

  PERFORM category.id
  FROM public.categories AS category
  WHERE category.id = ANY (p_category_ids)
    AND category.is_active
  FOR SHARE;
  PERFORM purpose.id
  FROM public.purposes AS purpose
  WHERE purpose.id = ANY (p_purpose_ids)
    AND purpose.is_active
  FOR SHARE;

  SELECT pg_catalog.count(DISTINCT selected.id)
  INTO v_count
  FROM pg_catalog.unnest(p_category_ids) AS selected(id);
  IF v_count <> pg_catalog.cardinality(p_category_ids) THEN
    RAISE EXCEPTION 'Duplicate product category IDs are not allowed.'
      USING ERRCODE = '22023';
  END IF;

  SELECT pg_catalog.count(DISTINCT selected.id)
  INTO v_count
  FROM pg_catalog.unnest(p_purpose_ids) AS selected(id);
  IF v_count <> pg_catalog.cardinality(p_purpose_ids) THEN
    RAISE EXCEPTION 'Duplicate product purpose IDs are not allowed.'
      USING ERRCODE = '22023';
  END IF;

  SELECT pg_catalog.count(*)
  INTO v_count
  FROM public.categories AS category
  WHERE category.id = ANY (p_category_ids)
    AND category.is_active;
  IF v_count <> pg_catalog.cardinality(p_category_ids) THEN
    RAISE EXCEPTION 'Every selected category must exist and be active.'
      USING ERRCODE = '22023';
  END IF;

  SELECT pg_catalog.count(*)
  INTO v_count
  FROM public.purposes AS purpose
  WHERE purpose.id = ANY (p_purpose_ids)
    AND purpose.is_active;
  IF v_count <> pg_catalog.cardinality(p_purpose_ids) THEN
    RAISE EXCEPTION 'Every selected purpose must exist and be active.'
      USING ERRCODE = '22023';
  END IF;
END;
$$;

CREATE FUNCTION public.vendor_replace_product_taxonomy(
  p_product_id uuid,
  p_category_ids uuid[],
  p_purpose_ids uuid[]
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM public.vendor_validate_product_taxonomy(p_category_ids, p_purpose_ids);

  DELETE FROM public.product_categories
  WHERE product_id = p_product_id;
  INSERT INTO public.product_categories (product_id, category_id)
  SELECT p_product_id, selected.id
  FROM pg_catalog.unnest(p_category_ids) AS selected(id);

  DELETE FROM public.product_purposes
  WHERE product_id = p_product_id;
  INSERT INTO public.product_purposes (product_id, purpose_id)
  SELECT p_product_id, selected.id
  FROM pg_catalog.unnest(p_purpose_ids) AS selected(id);
END;
$$;

CREATE FUNCTION public.vendor_product_image_path(p_vendor_id uuid, p_product_id uuid, p_path text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF p_path IS NULL
    OR p_path !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/[A-Za-z0-9][A-Za-z0-9._-]{0,127}$' THEN
    RAISE EXCEPTION 'The product image must be an uploaded object for this vendor and product.'
      USING ERRCODE = '22023';
  END IF;

  IF pg_catalog.split_part(p_path, '/', 1)::uuid <> p_vendor_id
    OR pg_catalog.split_part(p_path, '/', 2)::uuid <> p_product_id THEN
    RAISE EXCEPTION 'The product image must be an uploaded object for this vendor and product.'
      USING ERRCODE = '22023';
  END IF;

  PERFORM public.vendor_product_image_lock(p_path);

  IF NOT EXISTS (
    SELECT 1
    FROM storage.objects AS object
    WHERE object.bucket_id = 'bundlebasket-product-images'
      AND object.name = p_path
  ) THEN
    RAISE EXCEPTION 'The product image must be an uploaded object for this vendor and product.'
      USING ERRCODE = '22023';
  END IF;

  RETURN p_path;
END;
$$;

CREATE FUNCTION public.vendor_create_product_draft(
  p_vendor_id uuid,
  p_name text,
  p_description text,
  p_price numeric,
  p_original_price numeric,
  p_tags text[],
  p_stock_quantity integer,
  p_in_stock boolean,
  p_category_ids uuid[],
  p_purpose_ids uuid[]
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_vendor_slug text;
  v_slug_base text;
  v_product_id uuid := pg_catalog.gen_random_uuid();
  v_slug text;
  v_price numeric(12, 2);
  v_original_price numeric(12, 2);
BEGIN
  PERFORM public.vendor_require_product_role(p_vendor_id, ARRAY['owner', 'manager']);
  PERFORM public.vendor_validate_product_taxonomy(p_category_ids, p_purpose_ids);

  IF p_price IS NULL
    OR p_original_price IS NULL
    OR p_price = 'NaN'::numeric
    OR p_original_price = 'NaN'::numeric
    OR p_price < 0
    OR p_original_price < 0
    OR p_price >= 9999999999.995::numeric
    OR p_original_price >= 9999999999.995::numeric THEN
    RAISE EXCEPTION 'Raw prices must be finite, non-negative, non-null, and fit numeric(12,2).'
      USING ERRCODE = '22023';
  END IF;

  v_price := p_price;
  v_original_price := p_original_price;
  IF p_name IS NULL OR pg_catalog.length(pg_catalog.btrim(p_name)) = 0
    OR p_description IS NULL
    OR p_tags IS NULL
    OR p_in_stock IS NULL
    OR p_stock_quantity < 0
    OR (p_stock_quantity = 0 AND p_in_stock) THEN
    RAISE EXCEPTION 'Invalid product details or stock values.'
      USING ERRCODE = '22023';
  END IF;
  IF v_price IS NULL
    OR v_original_price IS NULL
    OR v_price = 'NaN'::numeric
    OR v_original_price = 'NaN'::numeric
    OR v_price < 0
    OR v_price > 9999999999.99::numeric
    OR v_original_price > 9999999999.99::numeric
    OR v_original_price < v_price THEN
    RAISE EXCEPTION 'Price and original price must be finite, non-negative, and original price cannot be lower than price.'
      USING ERRCODE = '22023';
  END IF;

  SELECT vendor.slug INTO v_vendor_slug
  FROM public.vendors AS vendor
  WHERE vendor.id = p_vendor_id;

  v_slug_base := pg_catalog.btrim(
    pg_catalog.regexp_replace(pg_catalog.lower(pg_catalog.btrim(p_name)), '[^a-z0-9]+', '-', 'g'),
    '-'
  );
  IF v_slug_base = '' THEN
    v_slug_base := 'product';
  END IF;
  v_slug := pg_catalog.left(v_vendor_slug, 40)
    || '-'
    || pg_catalog.left(v_slug_base, 60)
    || '-'
    || pg_catalog.substr(pg_catalog.replace(v_product_id::text, '-', ''), 1, 12);

  INSERT INTO public.products (
    id, slug, vendor_id, name, description, price, original_price,
    currency_code, image_url, tags, in_stock, stock_quantity, status
  )
  VALUES (
    v_product_id, v_slug, p_vendor_id, pg_catalog.btrim(p_name), p_description,
    v_price, v_original_price, 'INR', '', p_tags, p_in_stock,
    p_stock_quantity, 'draft'
  );

  PERFORM public.vendor_replace_product_taxonomy(
    v_product_id, p_category_ids, p_purpose_ids
  );
  RETURN v_product_id;
END;
$$;

CREATE FUNCTION public.vendor_save_product_draft(
  p_vendor_id uuid,
  p_product_id uuid,
  p_name text,
  p_description text,
  p_image_storage_path text,
  p_tags text[],
  p_price numeric,
  p_original_price numeric,
  p_stock_quantity integer,
  p_in_stock boolean,
  p_category_ids uuid[],
  p_purpose_ids uuid[]
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_product public.products%ROWTYPE;
  v_new_price numeric(12, 2);
  v_new_original_price numeric(12, 2);
BEGIN
  PERFORM public.vendor_require_product_role(p_vendor_id, ARRAY['owner', 'manager']);
  PERFORM public.vendor_validate_product_taxonomy(p_category_ids, p_purpose_ids);

  IF p_price IS NULL
    OR p_original_price IS NULL
    OR p_price = 'NaN'::numeric
    OR p_original_price = 'NaN'::numeric
    OR p_price < 0
    OR p_original_price < 0
    OR p_price >= 9999999999.995::numeric
    OR p_original_price >= 9999999999.995::numeric THEN
    RAISE EXCEPTION 'Raw prices must be finite, non-negative, non-null, and fit numeric(12,2).'
      USING ERRCODE = '22023';
  END IF;

  SELECT product.* INTO v_product
  FROM public.products AS product
  WHERE product.id = p_product_id
    AND product.vendor_id = p_vendor_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'The product was not found for this vendor.'
      USING ERRCODE = 'P0002';
  END IF;
  IF v_product.status NOT IN ('draft', 'rejected') THEN
    RAISE EXCEPTION 'Only draft or rejected products can be edited directly.'
      USING ERRCODE = '22023';
  END IF;
  IF p_name IS NULL OR pg_catalog.length(pg_catalog.btrim(p_name)) = 0
    OR p_description IS NULL
    OR p_tags IS NULL
    OR p_in_stock IS NULL
    OR p_stock_quantity < 0
    OR (p_stock_quantity = 0 AND p_in_stock) THEN
    RAISE EXCEPTION 'Invalid product details or stock values.'
      USING ERRCODE = '22023';
  END IF;

  v_new_price := p_price;
  v_new_original_price := p_original_price;
  IF v_new_price IS NULL
    OR v_new_original_price IS NULL
    OR v_new_price = 'NaN'::numeric
    OR v_new_original_price = 'NaN'::numeric
    OR v_new_price < 0
    OR v_new_price > 9999999999.99::numeric
    OR v_new_original_price > 9999999999.99::numeric
    OR v_new_original_price < v_new_price THEN
    RAISE EXCEPTION 'Price and original price must be finite and non-negative, and original price cannot be lower than price.'
      USING ERRCODE = '22023';
  END IF;

  IF p_image_storage_path IS NOT NULL THEN
    PERFORM public.vendor_product_image_path(
      p_vendor_id, p_product_id, p_image_storage_path
    );
  END IF;

  IF v_product.price IS DISTINCT FROM v_new_price
    OR v_product.original_price IS DISTINCT FROM v_new_original_price THEN
    INSERT INTO public.vendor_product_price_history (
      vendor_id, product_id, changed_by, old_price, old_original_price,
      new_price, new_original_price
    )
    VALUES (
      p_vendor_id, p_product_id, auth.uid(), v_product.price,
      v_product.original_price, v_new_price, v_new_original_price
    );
  END IF;

  UPDATE public.products
  SET name = pg_catalog.btrim(p_name),
      description = p_description,
      image_storage_path = p_image_storage_path,
      image_url = '',
      tags = p_tags,
      price = v_new_price,
      original_price = v_new_original_price,
      stock_quantity = p_stock_quantity,
      in_stock = p_in_stock,
      status = 'draft',
      reviewed_at = NULL,
      reviewer_user_id = NULL,
      rejection_reason = NULL
  WHERE id = p_product_id;

  PERFORM public.vendor_replace_product_taxonomy(
    p_product_id, p_category_ids, p_purpose_ids
  );
  RETURN p_product_id;
END;
$$;

CREATE FUNCTION public.vendor_update_product_price(
  p_vendor_id uuid,
  p_product_id uuid,
  p_price numeric,
  p_original_price numeric
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_product public.products%ROWTYPE;
  v_new_price numeric(12, 2);
  v_new_original_price numeric(12, 2);
BEGIN
  PERFORM public.vendor_require_product_role(p_vendor_id, ARRAY['owner', 'manager']);

  IF p_price IS NULL
    OR p_original_price IS NULL
    OR p_price = 'NaN'::numeric
    OR p_original_price = 'NaN'::numeric
    OR p_price < 0
    OR p_original_price < 0
    OR p_price >= 9999999999.995::numeric
    OR p_original_price >= 9999999999.995::numeric THEN
    RAISE EXCEPTION 'Raw prices must be finite, non-negative, non-null, and fit numeric(12,2).'
      USING ERRCODE = '22023';
  END IF;

  SELECT product.* INTO v_product
  FROM public.products AS product
  WHERE product.id = p_product_id
    AND product.vendor_id = p_vendor_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'The product was not found for this vendor.'
      USING ERRCODE = 'P0002';
  END IF;
  IF v_product.status IN ('pending_review', 'archived') THEN
    RAISE EXCEPTION 'Price cannot be changed while the product is pending review or archived.'
      USING ERRCODE = '22023';
  END IF;

  v_new_price := p_price;
  v_new_original_price := p_original_price;
  IF v_new_price IS NULL
    OR v_new_original_price IS NULL
    OR v_new_price = 'NaN'::numeric
    OR v_new_original_price = 'NaN'::numeric
    OR v_new_price < 0
    OR v_new_price > 9999999999.99::numeric
    OR v_new_original_price > 9999999999.99::numeric
    OR v_new_original_price < v_new_price THEN
    RAISE EXCEPTION 'Price and original price must be finite and non-negative, and original price cannot be lower than price.'
      USING ERRCODE = '22023';
  END IF;

  IF v_product.price IS DISTINCT FROM v_new_price
    OR v_product.original_price IS DISTINCT FROM v_new_original_price THEN
    INSERT INTO public.vendor_product_price_history (
      vendor_id, product_id, changed_by, old_price, old_original_price,
      new_price, new_original_price
    )
    VALUES (
      p_vendor_id, p_product_id, auth.uid(), v_product.price,
      v_product.original_price, v_new_price, v_new_original_price
    );

    UPDATE public.products
    SET price = v_new_price, original_price = v_new_original_price
    WHERE id = p_product_id;
  END IF;

  RETURN p_product_id;
END;
$$;

CREATE FUNCTION public.vendor_update_product_stock(
  p_vendor_id uuid,
  p_product_id uuid,
  p_stock_quantity integer,
  p_in_stock boolean
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_product_status text;
BEGIN
  PERFORM public.vendor_require_product_role(
    p_vendor_id, ARRAY['owner', 'manager', 'staff']
  );

  IF p_in_stock IS NULL
    OR p_stock_quantity < 0
    OR (p_stock_quantity = 0 AND p_in_stock) THEN
    RAISE EXCEPTION 'Stock quantity and availability are inconsistent.'
      USING ERRCODE = '22023';
  END IF;

  SELECT product.status INTO v_product_status
  FROM public.products AS product
  WHERE product.id = p_product_id
    AND product.vendor_id = p_vendor_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'The product was not found for this vendor.'
      USING ERRCODE = 'P0002';
  END IF;
  IF v_product_status = 'archived' THEN
    RAISE EXCEPTION 'Archived products cannot be updated.'
      USING ERRCODE = '22023';
  END IF;

  UPDATE public.products
  SET stock_quantity = p_stock_quantity,
      in_stock = p_in_stock
  WHERE id = p_product_id;

  RETURN p_product_id;
END;
$$;

CREATE FUNCTION public.vendor_submit_product(
  p_vendor_id uuid,
  p_product_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_product public.products%ROWTYPE;
  v_category_ids uuid[];
  v_purpose_ids uuid[];
BEGIN
  PERFORM public.vendor_require_product_role(p_vendor_id, ARRAY['owner', 'manager']);

  SELECT product.* INTO v_product
  FROM public.products AS product
  WHERE product.id = p_product_id
    AND product.vendor_id = p_vendor_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'The product was not found for this vendor.'
      USING ERRCODE = 'P0002';
  END IF;
  IF v_product.status NOT IN ('draft', 'rejected') THEN
    RAISE EXCEPTION 'Only draft or rejected products can be submitted for initial review.'
      USING ERRCODE = '22023';
  END IF;
  IF v_product.image_storage_path IS NULL THEN
    RAISE EXCEPTION 'Upload a product image before submitting it for review.'
      USING ERRCODE = '22023';
  END IF;
  PERFORM public.vendor_product_image_path(
    p_vendor_id, p_product_id, v_product.image_storage_path
  );

  SELECT COALESCE(pg_catalog.array_agg(link.category_id ORDER BY link.category_id), ARRAY[]::uuid[])
  INTO v_category_ids
  FROM public.product_categories AS link
  WHERE link.product_id = p_product_id;
  SELECT COALESCE(pg_catalog.array_agg(link.purpose_id ORDER BY link.purpose_id), ARRAY[]::uuid[])
  INTO v_purpose_ids
  FROM public.product_purposes AS link
  WHERE link.product_id = p_product_id;
  PERFORM public.vendor_validate_product_taxonomy(v_category_ids, v_purpose_ids);

  INSERT INTO public.vendor_product_submissions (
    vendor_id, product_id, submission_type, submitted_by, proposed_name,
    proposed_description, proposed_image_storage_path, proposed_tags,
    proposed_category_ids, proposed_purpose_ids
  )
  VALUES (
    p_vendor_id, p_product_id, 'initial', auth.uid(), v_product.name,
    v_product.description, v_product.image_storage_path, v_product.tags,
    v_category_ids, v_purpose_ids
  );

  UPDATE public.products
  SET status = 'pending_review',
      reviewed_at = NULL,
      reviewer_user_id = NULL,
      rejection_reason = NULL
  WHERE id = p_product_id;

  RETURN p_product_id;
END;
$$;

CREATE FUNCTION public.vendor_submit_product_changes(
  p_vendor_id uuid,
  p_product_id uuid,
  p_name text,
  p_description text,
  p_image_storage_path text,
  p_tags text[],
  p_category_ids uuid[],
  p_purpose_ids uuid[]
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_product public.products%ROWTYPE;
BEGIN
  PERFORM public.vendor_require_product_role(p_vendor_id, ARRAY['owner', 'manager']);

  SELECT product.* INTO v_product
  FROM public.products AS product
  WHERE product.id = p_product_id
    AND product.vendor_id = p_vendor_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'The product was not found for this vendor.'
      USING ERRCODE = 'P0002';
  END IF;
  IF v_product.status <> 'published' THEN
    RAISE EXCEPTION 'Only published products can submit a reviewed content change.'
      USING ERRCODE = '22023';
  END IF;
  IF p_name IS NULL OR pg_catalog.length(pg_catalog.btrim(p_name)) = 0
    OR p_description IS NULL
    OR p_tags IS NULL THEN
    RAISE EXCEPTION 'Invalid product content.'
      USING ERRCODE = '22023';
  END IF;

  PERFORM public.vendor_validate_product_taxonomy(p_category_ids, p_purpose_ids);
  PERFORM public.vendor_product_image_path(
    p_vendor_id, p_product_id, p_image_storage_path
  );

  INSERT INTO public.vendor_product_submissions (
    vendor_id, product_id, submission_type, submitted_by, proposed_name,
    proposed_description, proposed_image_storage_path, proposed_tags,
    proposed_category_ids, proposed_purpose_ids
  )
  VALUES (
    p_vendor_id, p_product_id, 'change', auth.uid(), pg_catalog.btrim(p_name),
    p_description, p_image_storage_path, p_tags,
    p_category_ids, p_purpose_ids
  );

  RETURN p_product_id;
END;
$$;

CREATE FUNCTION public.vendor_archive_product(
  p_vendor_id uuid,
  p_product_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_product public.products%ROWTYPE;
BEGIN
  PERFORM public.vendor_require_product_role(p_vendor_id, ARRAY['owner', 'manager']);

  SELECT product.* INTO v_product
  FROM public.products AS product
  WHERE product.id = p_product_id
    AND product.vendor_id = p_vendor_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'The product was not found for this vendor.'
      USING ERRCODE = 'P0002';
  END IF;
  IF v_product.status = 'archived' THEN
    RETURN p_product_id;
  END IF;

  UPDATE public.vendor_product_submissions
  SET status = 'withdrawn',
      withdrawn_at = pg_catalog.now(),
      withdrawn_by = auth.uid()
  WHERE product_id = p_product_id
    AND status = 'pending';

  UPDATE public.products
  SET status = 'archived',
      image_storage_path = NULL,
      image_url = ''
  WHERE id = p_product_id;

  RETURN p_product_id;
END;
$$;

CREATE FUNCTION public.vendor_review_product_submission(
  p_submission_id uuid,
  p_decision text,
  p_rejection_reason text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_product_id uuid;
  v_submission public.vendor_product_submissions%ROWTYPE;
  v_product public.products%ROWTYPE;
  v_rejection_reason text;
  v_vendor_status text;
BEGIN
  IF auth.uid() IS NULL
    OR COALESCE(auth.jwt() -> 'app_metadata' ->> 'vendor_admin', 'false') <> 'true' THEN
    RAISE EXCEPTION 'Administrator authorization is required.'
      USING ERRCODE = '42501';
  END IF;
  IF p_submission_id IS NULL
    OR p_decision IS NULL
    OR p_decision NOT IN ('approved', 'rejected') THEN
    RAISE EXCEPTION 'A valid submission and review decision are required.'
      USING ERRCODE = '22023';
  END IF;
  IF p_decision = 'rejected'
    AND (
      p_rejection_reason IS NULL
      OR pg_catalog.char_length(pg_catalog.btrim(p_rejection_reason)) NOT BETWEEN 1 AND 2000
    ) THEN
    RAISE EXCEPTION 'A rejection reason between 1 and 2,000 characters is required.'
      USING ERRCODE = '22023';
  END IF;
  v_rejection_reason := CASE
    WHEN p_decision = 'rejected' THEN pg_catalog.btrim(p_rejection_reason)
    ELSE NULL
  END;

  SELECT submission.product_id INTO v_product_id
  FROM public.vendor_product_submissions AS submission
  WHERE submission.id = p_submission_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'The product submission was not found.'
      USING ERRCODE = 'P0002';
  END IF;

  SELECT product.* INTO v_product
  FROM public.products AS product
  WHERE product.id = v_product_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'The submitted product no longer exists.'
      USING ERRCODE = 'P0002';
  END IF;

  SELECT submission.* INTO v_submission
  FROM public.vendor_product_submissions AS submission
  WHERE submission.id = p_submission_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'The product submission was not found.'
      USING ERRCODE = 'P0002';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.vendor_memberships AS membership
    WHERE membership.vendor_id = v_submission.vendor_id
      AND membership.user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Administrators cannot review products belonging to their vendor membership.'
      USING ERRCODE = '42501';
  END IF;

  IF v_submission.status <> 'pending' THEN
    IF v_submission.status = p_decision
      AND (
        p_decision = 'approved'
        OR v_submission.rejection_reason = v_rejection_reason
      ) THEN
      RETURN v_submission.product_id;
    END IF;
    RAISE EXCEPTION 'This submission has already been reviewed or withdrawn.'
      USING ERRCODE = '22023';
  END IF;

  IF (v_submission.submission_type = 'initial' AND v_product.status <> 'pending_review')
    OR (v_submission.submission_type = 'change' AND v_product.status <> 'published') THEN
    RAISE EXCEPTION 'Product state no longer matches the pending submission.'
      USING ERRCODE = '22023';
  END IF;

  IF p_decision = 'approved' THEN
    SELECT vendor.status INTO v_vendor_status
    FROM public.vendors AS vendor
    WHERE vendor.id = v_submission.vendor_id
    FOR SHARE;
    IF NOT FOUND OR v_vendor_status <> 'approved' THEN
      RAISE EXCEPTION 'Products cannot be approved while the vendor is not approved.'
        USING ERRCODE = '22023';
    END IF;

    PERFORM public.vendor_validate_product_taxonomy(
      v_submission.proposed_category_ids,
      v_submission.proposed_purpose_ids
    );
    PERFORM public.vendor_product_image_path(
      v_submission.vendor_id,
      v_submission.product_id,
      v_submission.proposed_image_storage_path
    );

    UPDATE public.products
    SET name = v_submission.proposed_name,
        description = v_submission.proposed_description,
        image_storage_path = v_submission.proposed_image_storage_path,
        image_url = '',
        tags = v_submission.proposed_tags,
        status = 'published',
        reviewed_at = pg_catalog.now(),
        reviewer_user_id = auth.uid(),
        rejection_reason = NULL
    WHERE id = v_submission.product_id;

    PERFORM public.vendor_replace_product_taxonomy(
      v_submission.product_id,
      v_submission.proposed_category_ids,
      v_submission.proposed_purpose_ids
    );
  ELSIF v_submission.submission_type = 'initial' THEN
    UPDATE public.products
    SET status = 'rejected',
        reviewed_at = pg_catalog.now(),
        reviewer_user_id = auth.uid(),
        rejection_reason = v_rejection_reason
    WHERE id = v_submission.product_id;
  END IF;

  UPDATE public.vendor_product_submissions
  SET status = p_decision,
      reviewed_at = pg_catalog.now(),
      reviewer_user_id = auth.uid(),
      rejection_reason = v_rejection_reason
  WHERE id = p_submission_id;

  RETURN v_submission.product_id;
END;
$$;

ALTER TABLE public.vendor_product_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendor_product_price_history ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE
  public.vendor_product_submissions,
  public.vendor_product_price_history
FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE
  public.vendor_product_submissions,
  public.vendor_product_price_history
TO authenticated;

CREATE POLICY products_select_vendor_members
  ON public.products FOR SELECT TO authenticated
  USING (
    public.vendor_product_membership_has_role(
      id, ARRAY['owner', 'manager', 'staff']
    )
  );
CREATE POLICY products_select_vendor_admin
  ON public.products FOR SELECT TO authenticated
  USING (
    COALESCE(auth.jwt() -> 'app_metadata' ->> 'vendor_admin', 'false') = 'true'
  );

CREATE POLICY product_categories_select_vendor_members
  ON public.product_categories FOR SELECT TO authenticated
  USING (
    public.vendor_product_membership_has_role(
      product_id, ARRAY['owner', 'manager', 'staff']
    )
  );
CREATE POLICY product_categories_select_vendor_admin
  ON public.product_categories FOR SELECT TO authenticated
  USING (
    COALESCE(auth.jwt() -> 'app_metadata' ->> 'vendor_admin', 'false') = 'true'
  );

CREATE POLICY product_purposes_select_vendor_members
  ON public.product_purposes FOR SELECT TO authenticated
  USING (
    public.vendor_product_membership_has_role(
      product_id, ARRAY['owner', 'manager', 'staff']
    )
  );
CREATE POLICY product_purposes_select_vendor_admin
  ON public.product_purposes FOR SELECT TO authenticated
  USING (
    COALESCE(auth.jwt() -> 'app_metadata' ->> 'vendor_admin', 'false') = 'true'
  );

CREATE POLICY vendor_product_submissions_select_members
  ON public.vendor_product_submissions FOR SELECT TO authenticated
  USING (
    public.vendor_membership_has_role(
      vendor_id, ARRAY['owner', 'manager', 'staff']
    )
  );
CREATE POLICY vendor_product_submissions_select_admin
  ON public.vendor_product_submissions FOR SELECT TO authenticated
  USING (
    COALESCE(auth.jwt() -> 'app_metadata' ->> 'vendor_admin', 'false') = 'true'
  );

CREATE POLICY vendor_product_price_history_select_members
  ON public.vendor_product_price_history FOR SELECT TO authenticated
  USING (
    public.vendor_membership_has_role(
      vendor_id, ARRAY['owner', 'manager']
    )
  );
CREATE POLICY vendor_product_price_history_select_admin
  ON public.vendor_product_price_history FOR SELECT TO authenticated
  USING (
    COALESCE(auth.jwt() -> 'app_metadata' ->> 'vendor_admin', 'false') = 'true'
  );

DO $$
DECLARE
  v_bucket storage.buckets%ROWTYPE;
  v_allowed_mime_types text[] :=
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']::text[];
BEGIN
  INSERT INTO storage.buckets (
    id, name, public, file_size_limit, allowed_mime_types
  )
  VALUES (
    'bundlebasket-product-images',
    'bundlebasket-product-images',
    false,
    5242880,
    v_allowed_mime_types
  )
  ON CONFLICT (id) DO NOTHING;

  SELECT bucket.* INTO v_bucket
  FROM storage.buckets AS bucket
  WHERE bucket.id = 'bundlebasket-product-images'
  FOR UPDATE;

  IF NOT FOUND
    OR v_bucket.name <> 'bundlebasket-product-images'
    OR v_bucket.public IS DISTINCT FROM false
    OR v_bucket.file_size_limit IS DISTINCT FROM 5242880
    OR v_bucket.allowed_mime_types IS DISTINCT FROM v_allowed_mime_types THEN
    RAISE EXCEPTION 'The existing product image bucket has incompatible privacy, size, or MIME settings.'
      USING ERRCODE = '55000';
  END IF;
END;
$$;

CREATE POLICY bundlebasket_product_images_public_read
  ON storage.objects FOR SELECT TO anon, authenticated
  USING (
    bucket_id = 'bundlebasket-product-images'
    AND EXISTS (
      SELECT 1
      FROM public.products AS product
      JOIN public.vendors AS vendor ON vendor.id = product.vendor_id
      WHERE product.image_storage_path = storage.objects.name
        AND product.status = 'published'
        AND vendor.status = 'approved'
    )
  );
CREATE POLICY bundlebasket_product_images_vendor_read
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'bundlebasket-product-images'
    AND public.vendor_product_image_read_allowed(name)
  );
CREATE POLICY bundlebasket_product_images_read_guard
  ON storage.objects AS RESTRICTIVE FOR SELECT TO anon, authenticated
  USING (
    bucket_id <> 'bundlebasket-product-images'
    OR EXISTS (
      SELECT 1
      FROM public.products AS product
      JOIN public.vendors AS vendor ON vendor.id = product.vendor_id
      WHERE product.image_storage_path = storage.objects.name
        AND product.status = 'published'
        AND vendor.status = 'approved'
    )
    OR public.vendor_product_image_read_allowed(name)
  );

CREATE POLICY bundlebasket_product_images_vendor_upload
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'bundlebasket-product-images'
    AND public.vendor_product_image_write_allowed(name)
  );
CREATE POLICY bundlebasket_product_images_vendor_upload_guard
  ON storage.objects AS RESTRICTIVE FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id <> 'bundlebasket-product-images'
    OR public.vendor_product_image_write_allowed(name)
  );

CREATE POLICY bundlebasket_product_images_no_update_guard
  ON storage.objects AS RESTRICTIVE FOR UPDATE TO public
  USING (bucket_id <> 'bundlebasket-product-images')
  WITH CHECK (bucket_id <> 'bundlebasket-product-images');

CREATE POLICY bundlebasket_product_images_vendor_delete
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'bundlebasket-product-images'
    AND public.vendor_product_image_delete_allowed(name)
  );
CREATE POLICY bundlebasket_product_images_vendor_delete_guard
  ON storage.objects AS RESTRICTIVE FOR DELETE TO authenticated
  USING (
    bucket_id <> 'bundlebasket-product-images'
    OR public.vendor_product_image_delete_allowed(name)
  );

ALTER FUNCTION public.vendor_product_prevent_vendor_reassignment()
  OWNER TO postgres;
ALTER FUNCTION public.vendor_products_validate_stock()
  OWNER TO postgres;
ALTER FUNCTION public.vendor_membership_has_role(uuid, text[])
  OWNER TO postgres;
ALTER FUNCTION public.vendor_product_membership_has_role(uuid, text[])
  OWNER TO postgres;
ALTER FUNCTION public.vendor_product_image_write_allowed(text)
  OWNER TO postgres;
ALTER FUNCTION public.vendor_product_image_read_allowed(text)
  OWNER TO postgres;
ALTER FUNCTION public.vendor_product_image_delete_allowed(text)
  OWNER TO postgres;
ALTER FUNCTION public.vendor_product_image_lock(text)
  OWNER TO postgres;
ALTER FUNCTION public.vendor_require_product_role(uuid, text[])
  OWNER TO postgres;
ALTER FUNCTION public.vendor_validate_product_taxonomy(uuid[], uuid[])
  OWNER TO postgres;
ALTER FUNCTION public.vendor_replace_product_taxonomy(uuid, uuid[], uuid[])
  OWNER TO postgres;
ALTER FUNCTION public.vendor_product_image_path(uuid, uuid, text)
  OWNER TO postgres;
ALTER FUNCTION public.vendor_create_product_draft(
  uuid, text, text, numeric, numeric, text[], integer, boolean, uuid[], uuid[]
) OWNER TO postgres;
ALTER FUNCTION public.vendor_save_product_draft(
  uuid, uuid, text, text, text, text[], numeric, numeric, integer, boolean, uuid[], uuid[]
) OWNER TO postgres;
ALTER FUNCTION public.vendor_update_product_price(uuid, uuid, numeric, numeric)
  OWNER TO postgres;
ALTER FUNCTION public.vendor_update_product_stock(uuid, uuid, integer, boolean)
  OWNER TO postgres;
ALTER FUNCTION public.vendor_submit_product(uuid, uuid)
  OWNER TO postgres;
ALTER FUNCTION public.vendor_submit_product_changes(
  uuid, uuid, text, text, text, text[], uuid[], uuid[]
) OWNER TO postgres;
ALTER FUNCTION public.vendor_archive_product(uuid, uuid)
  OWNER TO postgres;
ALTER FUNCTION public.vendor_review_product_submission(uuid, text, text)
  OWNER TO postgres;

REVOKE ALL ON FUNCTION public.vendor_product_prevent_vendor_reassignment()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.vendor_products_validate_stock()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.vendor_membership_has_role(uuid, text[])
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.vendor_product_membership_has_role(uuid, text[])
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.vendor_product_image_write_allowed(text)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.vendor_product_image_read_allowed(text)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.vendor_product_image_delete_allowed(text)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.vendor_product_image_lock(text)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.vendor_require_product_role(uuid, text[])
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.vendor_validate_product_taxonomy(uuid[], uuid[])
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.vendor_replace_product_taxonomy(uuid, uuid[], uuid[])
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.vendor_product_image_path(uuid, uuid, text)
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.vendor_membership_has_role(uuid, text[])
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.vendor_product_membership_has_role(uuid, text[])
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.vendor_product_image_write_allowed(text)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.vendor_product_image_read_allowed(text)
  TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.vendor_product_image_delete_allowed(text)
  TO authenticated;

REVOKE ALL ON FUNCTION public.vendor_create_product_draft(
  uuid, text, text, numeric, numeric, text[], integer, boolean, uuid[], uuid[]
) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.vendor_save_product_draft(
  uuid, uuid, text, text, text, text[], numeric, numeric, integer, boolean, uuid[], uuid[]
) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.vendor_update_product_price(uuid, uuid, numeric, numeric)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.vendor_update_product_stock(uuid, uuid, integer, boolean)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.vendor_submit_product(uuid, uuid)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.vendor_submit_product_changes(
  uuid, uuid, text, text, text, text[], uuid[], uuid[]
) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.vendor_archive_product(uuid, uuid)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.vendor_review_product_submission(uuid, text, text)
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.vendor_create_product_draft(
  uuid, text, text, numeric, numeric, text[], integer, boolean, uuid[], uuid[]
) TO authenticated;
GRANT EXECUTE ON FUNCTION public.vendor_save_product_draft(
  uuid, uuid, text, text, text, text[], numeric, numeric, integer, boolean, uuid[], uuid[]
) TO authenticated;
GRANT EXECUTE ON FUNCTION public.vendor_update_product_price(uuid, uuid, numeric, numeric)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.vendor_update_product_stock(uuid, uuid, integer, boolean)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.vendor_submit_product(uuid, uuid)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.vendor_submit_product_changes(
  uuid, uuid, text, text, text, text[], uuid[], uuid[]
) TO authenticated;
GRANT EXECUTE ON FUNCTION public.vendor_archive_product(uuid, uuid)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.vendor_review_product_submission(uuid, text, text)
  TO authenticated;

COMMENT ON TABLE public.vendor_product_submissions IS
  'Immutable moderation snapshots for initial product submissions and reviewed changes. Published products stay unchanged while a change request is pending.';
COMMENT ON TABLE public.vendor_product_price_history IS
  'Append-only price changes made through role-checked draft editing and immediate vendor price operations.';
COMMENT ON COLUMN public.products.image_storage_path IS
  'Canonical reference to a vendor-scoped private Storage object. Uploads must use a unique object path and upsert=false; UPDATE is denied. Anonymous signed-URL creation is allowed only for published products from approved vendors; active vendor members may read permitted product and submission images. Archiving clears this active reference.';
COMMENT ON COLUMN public.products.image_url IS
  'Legacy/external image URL. Private Storage images use image_storage_path as the canonical reference and leave this field empty; clients must request short-lived signed URLs through the Supabase Storage client.';
COMMENT ON COLUMN public.products.stock_quantity IS
  'NULL means quantity is untracked or unknown and in_stock remains authoritative. Zero means unavailable; a positive quantity may still be unavailable when in_stock is false. Existing NULL quantities are preserved.';
COMMENT ON COLUMN public.products.in_stock IS
  'Availability remains authoritative when stock_quantity is NULL. A tracked quantity of zero cannot be marked in stock; positive quantity does not force availability.';
COMMENT ON FUNCTION public.vendor_update_product_price(uuid, uuid, numeric, numeric) IS
  'Owner/manager-only immediate price operation, including for published products. Values are normalized to numeric(12,2), validated against products price constraints, and each actual change is recorded atomically in vendor_product_price_history.';
COMMENT ON FUNCTION public.vendor_product_image_delete_allowed(text) IS
  'Allows Storage deletion only when no product or submission row references the path. It serializes new path references with deletion; cleanup must use the Storage API after a grace period and must not bypass this policy.';
COMMENT ON FUNCTION public.vendor_review_product_submission(uuid, text, text) IS
  'Requires signed app_metadata.vendor_admin=true. Provision that claim only through a trusted server-side Supabase Admin API workflow.';
