CREATE TABLE public.cart_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid()
    REFERENCES auth.users(id) ON DELETE CASCADE,
  product_id uuid NOT NULL
    REFERENCES public.products(id) ON DELETE CASCADE,
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 99),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, product_id)
);

CREATE TABLE public.wishlist_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid()
    REFERENCES auth.users(id) ON DELETE CASCADE,
  product_id uuid NOT NULL
    REFERENCES public.products(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, product_id)
);

CREATE INDEX cart_items_product_id_idx ON public.cart_items (product_id);
CREATE INDEX wishlist_items_product_id_idx ON public.wishlist_items (product_id);

CREATE FUNCTION public.bundle_basket_shopping_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := pg_catalog.now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER cart_items_set_updated_at
  BEFORE UPDATE ON public.cart_items
  FOR EACH ROW EXECUTE FUNCTION public.bundle_basket_shopping_set_updated_at();

ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlist_items ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.cart_items, public.wishlist_items
FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE
ON TABLE public.cart_items, public.wishlist_items
TO authenticated;

CREATE POLICY cart_items_select_own
  ON public.cart_items FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY cart_items_insert_own_available_product
  ON public.cart_items FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1
      FROM public.products product
      WHERE product.id = cart_items.product_id
        AND product.status = 'published'
        AND product.in_stock
        AND (
          product.stock_quantity IS NULL
          OR product.stock_quantity >= cart_items.quantity
        )
    )
  );

CREATE POLICY cart_items_update_own
  ON public.cart_items FOR UPDATE TO authenticated
  USING (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1
      FROM public.products product
      WHERE product.id = cart_items.product_id
        AND product.status = 'published'
        AND product.in_stock
    )
  )
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND cart_items.quantity BETWEEN 1 AND 99
    AND EXISTS (
      SELECT 1
      FROM public.products product
      WHERE product.id = cart_items.product_id
        AND product.status = 'published'
        AND product.in_stock
        AND (
          product.stock_quantity IS NULL
          OR product.stock_quantity >= cart_items.quantity
        )
    )
  );

CREATE POLICY cart_items_delete_own
  ON public.cart_items FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY wishlist_items_select_own
  ON public.wishlist_items FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY wishlist_items_insert_own_published_product
  ON public.wishlist_items FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1
      FROM public.products product
      WHERE product.id = wishlist_items.product_id
        AND product.status = 'published'
    )
  );

CREATE POLICY wishlist_items_update_own
  ON public.wishlist_items FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1
      FROM public.products product
      WHERE product.id = wishlist_items.product_id
        AND product.status = 'published'
    )
  );

CREATE POLICY wishlist_items_delete_own
  ON public.wishlist_items FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));
