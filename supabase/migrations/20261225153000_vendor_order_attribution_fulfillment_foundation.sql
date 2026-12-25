ALTER TABLE public.customer_order_items
  ADD COLUMN vendor_id uuid
    REFERENCES public.vendors(id) ON DELETE RESTRICT;

CREATE INDEX customer_order_items_vendor_order_idx
  ON public.customer_order_items (vendor_id, order_id, created_at, id)
  WHERE vendor_id IS NOT NULL;

CREATE TABLE public.vendor_order_fulfillments (
  order_id uuid NOT NULL
    REFERENCES public.customer_orders(id) ON DELETE RESTRICT,
  vendor_id uuid NOT NULL
    REFERENCES public.vendors(id) ON DELETE RESTRICT,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'processing', 'shipped', 'delivered')),
  updated_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  processing_at timestamptz,
  shipped_at timestamptz,
  delivered_at timestamptz,
  PRIMARY KEY (order_id, vendor_id),
  CHECK (
    (status = 'pending'
      AND processing_at IS NULL
      AND shipped_at IS NULL
      AND delivered_at IS NULL)
    OR
    (status = 'processing'
      AND processing_at IS NOT NULL
      AND shipped_at IS NULL
      AND delivered_at IS NULL)
    OR
    (status = 'shipped'
      AND processing_at IS NOT NULL
      AND shipped_at IS NOT NULL
      AND delivered_at IS NULL)
    OR
    (status = 'delivered'
      AND processing_at IS NOT NULL
      AND shipped_at IS NOT NULL
      AND delivered_at IS NOT NULL)
  )
);

CREATE INDEX vendor_order_fulfillments_vendor_created_idx
  ON public.vendor_order_fulfillments (vendor_id, created_at DESC, order_id);

ALTER TABLE public.vendor_order_fulfillments ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.vendor_order_fulfillments
FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.customer_order_items_set_vendor_snapshot()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_vendor_id uuid;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.vendor_id IS DISTINCT FROM OLD.vendor_id THEN
      RAISE EXCEPTION 'Order item vendor attribution is immutable.'
        USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.product_id IS NULL THEN
    RAISE EXCEPTION 'A newly created order item must reference a product.'
      USING ERRCODE = '22023';
  END IF;

  SELECT product.vendor_id
  INTO v_vendor_id
  FROM public.products AS product
  WHERE product.id = NEW.product_id
  FOR KEY SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'The order item product does not exist.'
      USING ERRCODE = '23503';
  END IF;

  NEW.vendor_id := v_vendor_id;
  RETURN NEW;
END;
$$;

CREATE TRIGGER customer_order_items_vendor_snapshot_guard
  BEFORE INSERT OR UPDATE OF vendor_id ON public.customer_order_items
  FOR EACH ROW EXECUTE FUNCTION public.customer_order_items_set_vendor_snapshot();

CREATE FUNCTION public.vendor_order_fulfillment_create_for_item()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.vendor_order_fulfillments (order_id, vendor_id)
  VALUES (NEW.order_id, NEW.vendor_id)
  ON CONFLICT (order_id, vendor_id) DO NOTHING;

  RETURN NEW;
END;
$$;

CREATE TRIGGER customer_order_items_create_vendor_fulfillment
  AFTER INSERT ON public.customer_order_items
  FOR EACH ROW EXECUTE FUNCTION public.vendor_order_fulfillment_create_for_item();

CREATE TRIGGER vendor_order_fulfillments_set_updated_at
  BEFORE UPDATE ON public.vendor_order_fulfillments
  FOR EACH ROW EXECUTE FUNCTION public.bundle_basket_orders_set_updated_at();

CREATE FUNCTION public.get_vendor_fulfillment_orders(p_vendor_id uuid)
RETURNS TABLE (
  order_id uuid,
  order_number text,
  ordered_at timestamptz,
  fulfillment_status text,
  recipient_name text,
  recipient_phone text,
  address_line1 text,
  address_line2 text,
  landmark text,
  city text,
  state text,
  postal_code text,
  country text,
  items jsonb
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM public.vendor_require_product_role(
    p_vendor_id, ARRAY['owner', 'manager', 'staff']
  );

  RETURN QUERY
  SELECT
    customer_order.id,
    customer_order.order_number,
    customer_order.created_at,
    fulfillment.status,
    customer_order.shipping_recipient_name,
    customer_order.shipping_phone,
    customer_order.shipping_address_line1,
    customer_order.shipping_address_line2,
    customer_order.shipping_landmark,
    customer_order.shipping_city,
    customer_order.shipping_state,
    customer_order.shipping_postal_code,
    customer_order.shipping_country,
    pg_catalog.jsonb_agg(
      pg_catalog.jsonb_build_object(
        'itemId', order_item.id,
        'productName', order_item.product_name_snapshot,
        'quantity', order_item.quantity,
        'unitPrice', order_item.unit_price,
        'lineTotal', order_item.line_total
      )
      ORDER BY order_item.created_at, order_item.id
    )
  FROM public.vendor_order_fulfillments AS fulfillment
  JOIN public.customer_orders AS customer_order
    ON customer_order.id = fulfillment.order_id
  JOIN public.customer_order_items AS order_item
    ON order_item.order_id = fulfillment.order_id
    AND order_item.vendor_id = fulfillment.vendor_id
  WHERE fulfillment.vendor_id = p_vendor_id
    AND customer_order.status <> 'cancelled'
  GROUP BY fulfillment.order_id, fulfillment.vendor_id, fulfillment.status,
    customer_order.id, customer_order.order_number, customer_order.created_at,
    customer_order.shipping_recipient_name, customer_order.shipping_phone,
    customer_order.shipping_address_line1, customer_order.shipping_address_line2,
    customer_order.shipping_landmark, customer_order.shipping_city,
    customer_order.shipping_state, customer_order.shipping_postal_code,
    customer_order.shipping_country
  ORDER BY customer_order.created_at DESC, customer_order.id DESC;
END;
$$;

CREATE FUNCTION public.update_vendor_fulfillment_status(
  p_vendor_id uuid,
  p_order_id uuid,
  p_new_status text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_current_status text;
  v_customer_order_status text;
  v_updated_at timestamptz := pg_catalog.now();
BEGIN
  PERFORM public.vendor_require_product_role(
    p_vendor_id, ARRAY['owner', 'manager', 'staff']
  );

  IF p_order_id IS NULL
    OR p_new_status IS NULL
    OR p_new_status NOT IN ('processing', 'shipped', 'delivered') THEN
    RAISE EXCEPTION 'A valid order and fulfilment status are required.'
      USING ERRCODE = '22023';
  END IF;

  SELECT fulfillment.status
  INTO v_current_status
  FROM public.vendor_order_fulfillments AS fulfillment
  WHERE fulfillment.order_id = p_order_id
    AND fulfillment.vendor_id = p_vendor_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'The fulfilment order was not found for this vendor.'
      USING ERRCODE = 'P0002';
  END IF;

  SELECT customer_order.status
  INTO v_customer_order_status
  FROM public.customer_orders AS customer_order
  WHERE customer_order.id = p_order_id
  FOR SHARE;

  IF NOT FOUND OR v_customer_order_status = 'cancelled' THEN
    RAISE EXCEPTION 'Cancelled or unavailable orders cannot be fulfilled.'
      USING ERRCODE = '22023';
  END IF;

  IF v_current_status = p_new_status THEN
    RETURN v_current_status;
  END IF;

  IF NOT (
    (v_current_status = 'pending' AND p_new_status = 'processing')
    OR (v_current_status = 'processing' AND p_new_status = 'shipped')
    OR (v_current_status = 'shipped' AND p_new_status = 'delivered')
  ) THEN
    RAISE EXCEPTION 'Fulfilment must transition from pending to processing to shipped to delivered.'
      USING ERRCODE = '22023';
  END IF;

  UPDATE public.vendor_order_fulfillments AS fulfillment
  SET status = p_new_status,
      updated_by = auth.uid(),
      processing_at = CASE
        WHEN p_new_status = 'processing' THEN v_updated_at
        ELSE fulfillment.processing_at
      END,
      shipped_at = CASE
        WHEN p_new_status = 'shipped' THEN v_updated_at
        ELSE fulfillment.shipped_at
      END,
      delivered_at = CASE
        WHEN p_new_status = 'delivered' THEN v_updated_at
        ELSE fulfillment.delivered_at
      END
  WHERE fulfillment.order_id = p_order_id
    AND fulfillment.vendor_id = p_vendor_id;

  RETURN p_new_status;
END;
$$;

ALTER FUNCTION public.customer_order_items_set_vendor_snapshot()
  OWNER TO postgres;
ALTER FUNCTION public.vendor_order_fulfillment_create_for_item()
  OWNER TO postgres;
ALTER FUNCTION public.get_vendor_fulfillment_orders(uuid)
  OWNER TO postgres;
ALTER FUNCTION public.update_vendor_fulfillment_status(uuid, uuid, text)
  OWNER TO postgres;

REVOKE ALL ON FUNCTION public.customer_order_items_set_vendor_snapshot()
FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.vendor_order_fulfillment_create_for_item()
FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_vendor_fulfillment_orders(uuid)
FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.update_vendor_fulfillment_status(uuid, uuid, text)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.get_vendor_fulfillment_orders(uuid)
TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_vendor_fulfillment_status(uuid, uuid, text)
TO authenticated;

COMMENT ON COLUMN public.customer_order_items.vendor_id IS
  'Immutable vendor ownership snapshot assigned by a database trigger when the item is created. Historical items remain NULL because current product ownership is not reliable historical evidence.';
COMMENT ON TABLE public.vendor_order_fulfillments IS
  'Vendor-specific fulfilment status, separate from customer order and payment status. Created for newly inserted attributed order items; direct client table access is revoked and vendor access uses restricted RPC projections.';
COMMENT ON FUNCTION public.get_vendor_fulfillment_orders(uuid) IS
  'Returns only this active member vendor''s attributed order items and delivery contact/address fields required for fulfilment. Does not expose customer IDs, payment data, order totals, or other vendors'' items.';
COMMENT ON FUNCTION public.update_vendor_fulfillment_status(uuid, uuid, text) IS
  'Allows active members of an approved vendor to make only sequential pending-to-processing-to-shipped-to-delivered updates for their attributed order. Customer order and payment statuses remain unchanged.';
