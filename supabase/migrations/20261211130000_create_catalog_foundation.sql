CREATE TABLE public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text NOT NULL CHECK (length(btrim(name)) > 0),
  description text NOT NULL DEFAULT '',
  image_url text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  is_active boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.purposes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text NOT NULL CHECK (length(btrim(name)) > 0),
  description text NOT NULL DEFAULT '',
  image_url text NOT NULL,
  accent text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  is_active boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.vendors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text NOT NULL CHECK (length(btrim(name)) > 0),
  tagline text NOT NULL DEFAULT '',
  location text NOT NULL DEFAULT '',
  rating numeric(2, 1) NOT NULL DEFAULT 0 CHECK (rating BETWEEN 0 AND 5),
  product_count integer NOT NULL DEFAULT 0 CHECK (product_count >= 0),
  image_url text NOT NULL,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'suspended')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON COLUMN public.vendors.product_count IS
  'Reported catalog size from the existing vendor data; not derived from this seed subset.';

CREATE TABLE public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  vendor_id uuid NOT NULL REFERENCES public.vendors(id) ON DELETE RESTRICT,
  name text NOT NULL CHECK (length(btrim(name)) > 0),
  description text NOT NULL DEFAULT '',
  price numeric(12, 2) NOT NULL CHECK (price >= 0),
  original_price numeric(12, 2) NOT NULL CHECK (original_price >= price),
  currency_code text NOT NULL DEFAULT 'INR' CHECK (currency_code ~ '^[A-Z]{3}$'),
  rating numeric(2, 1) NOT NULL DEFAULT 0 CHECK (rating BETWEEN 0 AND 5),
  review_count integer NOT NULL DEFAULT 0 CHECK (review_count >= 0),
  image_url text NOT NULL,
  tags text[] NOT NULL DEFAULT '{}',
  trending boolean NOT NULL DEFAULT false,
  best_seller boolean NOT NULL DEFAULT false,
  weekly_essential boolean NOT NULL DEFAULT false,
  festival boolean NOT NULL DEFAULT false,
  in_stock boolean NOT NULL DEFAULT false,
  stock_quantity integer CHECK (stock_quantity IS NULL OR stock_quantity >= 0),
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'published')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON COLUMN public.products.stock_quantity IS
  'Nullable because the existing static catalog records availability, not an absolute stock count.';

CREATE TABLE public.product_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_id, category_id)
);

CREATE TABLE public.product_purposes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  purpose_id uuid NOT NULL REFERENCES public.purposes(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_id, purpose_id)
);

CREATE TABLE public.smart_baskets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text NOT NULL CHECK (length(btrim(name)) > 0),
  description text NOT NULL DEFAULT '',
  purpose_id uuid NOT NULL REFERENCES public.purposes(id) ON DELETE RESTRICT,
  image_url text NOT NULL,
  color text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'published')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.smart_basket_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  basket_id uuid NOT NULL REFERENCES public.smart_baskets(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  quantity integer NOT NULL CHECK (quantity > 0),
  position integer NOT NULL CHECK (position >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (basket_id, product_id),
  UNIQUE (basket_id, position)
);

CREATE FUNCTION public.bundle_basket_catalog_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := pg_catalog.now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER categories_set_updated_at
  BEFORE UPDATE ON public.categories
  FOR EACH ROW EXECUTE FUNCTION public.bundle_basket_catalog_set_updated_at();
CREATE TRIGGER purposes_set_updated_at
  BEFORE UPDATE ON public.purposes
  FOR EACH ROW EXECUTE FUNCTION public.bundle_basket_catalog_set_updated_at();
CREATE TRIGGER vendors_set_updated_at
  BEFORE UPDATE ON public.vendors
  FOR EACH ROW EXECUTE FUNCTION public.bundle_basket_catalog_set_updated_at();
CREATE TRIGGER products_set_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.bundle_basket_catalog_set_updated_at();
CREATE TRIGGER product_categories_set_updated_at
  BEFORE UPDATE ON public.product_categories
  FOR EACH ROW EXECUTE FUNCTION public.bundle_basket_catalog_set_updated_at();
CREATE TRIGGER product_purposes_set_updated_at
  BEFORE UPDATE ON public.product_purposes
  FOR EACH ROW EXECUTE FUNCTION public.bundle_basket_catalog_set_updated_at();
CREATE TRIGGER smart_baskets_set_updated_at
  BEFORE UPDATE ON public.smart_baskets
  FOR EACH ROW EXECUTE FUNCTION public.bundle_basket_catalog_set_updated_at();
CREATE TRIGGER smart_basket_items_set_updated_at
  BEFORE UPDATE ON public.smart_basket_items
  FOR EACH ROW EXECUTE FUNCTION public.bundle_basket_catalog_set_updated_at();

CREATE INDEX categories_active_sort_order_idx
  ON public.categories (sort_order, name) WHERE is_active;
CREATE INDEX purposes_active_sort_order_idx
  ON public.purposes (sort_order, name) WHERE is_active;
CREATE INDEX vendors_status_idx ON public.vendors (status);
CREATE INDEX products_status_created_at_idx
  ON public.products (status, created_at DESC);
CREATE INDEX products_vendor_status_idx
  ON public.products (vendor_id, status);
CREATE INDEX products_tags_idx ON public.products USING gin (tags);
CREATE INDEX product_categories_category_id_idx
  ON public.product_categories (category_id, product_id);
CREATE INDEX product_purposes_purpose_id_idx
  ON public.product_purposes (purpose_id, product_id);
CREATE INDEX smart_baskets_purpose_status_idx
  ON public.smart_baskets (purpose_id, status);
CREATE INDEX smart_basket_items_product_id_idx
  ON public.smart_basket_items (product_id, basket_id);

ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purposes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vendors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_purposes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.smart_baskets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.smart_basket_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY categories_public_read_active
  ON public.categories FOR SELECT TO anon, authenticated
  USING (is_active);
CREATE POLICY purposes_public_read_active
  ON public.purposes FOR SELECT TO anon, authenticated
  USING (is_active);
CREATE POLICY vendors_public_read_approved
  ON public.vendors FOR SELECT TO anon, authenticated
  USING (status = 'approved');
CREATE POLICY products_public_read_published
  ON public.products FOR SELECT TO anon, authenticated
  USING (
    status = 'published'
    AND EXISTS (
      SELECT 1 FROM public.vendors v
      WHERE v.id = products.vendor_id AND v.status = 'approved'
    )
  );
CREATE POLICY product_categories_public_read
  ON public.product_categories FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.products p
      JOIN public.categories c ON c.id = product_categories.category_id
      JOIN public.vendors v ON v.id = p.vendor_id
      WHERE p.id = product_categories.product_id
        AND p.status = 'published'
        AND c.is_active
        AND v.status = 'approved'
    )
  );
CREATE POLICY product_purposes_public_read
  ON public.product_purposes FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.products p
      JOIN public.purposes purpose ON purpose.id = product_purposes.purpose_id
      JOIN public.vendors v ON v.id = p.vendor_id
      WHERE p.id = product_purposes.product_id
        AND p.status = 'published'
        AND purpose.is_active
        AND v.status = 'approved'
    )
  );
-- Publish a basket only after all intended products are published and their vendors are approved.
CREATE POLICY smart_baskets_public_read_published
  ON public.smart_baskets FOR SELECT TO anon, authenticated
  USING (
    status = 'published'
    AND EXISTS (
      SELECT 1 FROM public.purposes purpose
      WHERE purpose.id = smart_baskets.purpose_id AND purpose.is_active
    )
  );
CREATE POLICY smart_basket_items_public_read
  ON public.smart_basket_items FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.smart_baskets basket
      JOIN public.purposes purpose ON purpose.id = basket.purpose_id
      JOIN public.products p ON p.id = smart_basket_items.product_id
      JOIN public.vendors v ON v.id = p.vendor_id
      WHERE basket.id = smart_basket_items.basket_id
        AND basket.status = 'published'
        AND purpose.is_active
        AND p.status = 'published'
        AND v.status = 'approved'
    )
  );

REVOKE ALL ON TABLE
  public.categories,
  public.purposes,
  public.vendors,
  public.products,
  public.product_categories,
  public.product_purposes,
  public.smart_baskets,
  public.smart_basket_items
FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE
  public.categories,
  public.purposes,
  public.vendors,
  public.products,
  public.product_categories,
  public.product_purposes,
  public.smart_baskets,
  public.smart_basket_items
TO anon, authenticated;
