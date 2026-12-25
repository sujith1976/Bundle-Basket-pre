CREATE SEQUENCE public.customer_order_number_seq;

CREATE TABLE public.customer_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text NOT NULL UNIQUE,
  user_id uuid NOT NULL
    REFERENCES auth.users(id) ON DELETE RESTRICT,
  idempotency_key uuid NOT NULL,
  source_address_id uuid
    REFERENCES public.customer_addresses(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'placed'
    CHECK (status IN ('placed', 'processing', 'shipped', 'delivered', 'cancelled')),
  payment_status text NOT NULL DEFAULT 'not_started'
    CHECK (payment_status IN ('not_started', 'pending', 'paid', 'failed', 'refunded')),
  currency_code text NOT NULL
    CHECK (currency_code ~ '^[A-Z]{3}$'),
  subtotal numeric(18, 2) NOT NULL CHECK (subtotal >= 0),
  shipping_amount numeric(18, 2) NOT NULL CHECK (shipping_amount >= 0),
  discount_amount numeric(18, 2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  total_amount numeric(18, 2) NOT NULL CHECK (total_amount >= 0),
  shipping_recipient_name text NOT NULL,
  shipping_phone text NOT NULL,
  shipping_address_line1 text NOT NULL,
  shipping_address_line2 text,
  shipping_landmark text,
  shipping_city text NOT NULL,
  shipping_state text NOT NULL,
  shipping_postal_code text NOT NULL,
  shipping_country text NOT NULL,
  request_fingerprint jsonb NOT NULL
    CHECK (pg_catalog.jsonb_typeof(request_fingerprint) = 'object'),
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  updated_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  UNIQUE (user_id, idempotency_key),
  CHECK (discount_amount <= subtotal + shipping_amount),
  CHECK (total_amount = subtotal + shipping_amount - discount_amount),
  CHECK (
    currency_code <> 'INR'
    OR shipping_amount = CASE WHEN subtotal < 999 THEN 49 ELSE 0 END
  ),
  CHECK (discount_amount = 0)
);

CREATE TABLE public.customer_order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL
    REFERENCES public.customer_orders(id) ON DELETE CASCADE,
  product_id uuid
    REFERENCES public.products(id) ON DELETE SET NULL,
  product_name_snapshot text NOT NULL,
  unit_price numeric(12, 2) NOT NULL CHECK (unit_price >= 0),
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 99),
  line_total numeric(18, 2) NOT NULL CHECK (line_total >= 0),
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now(),
  UNIQUE (order_id, product_id),
  CHECK (line_total = unit_price * quantity)
);

CREATE INDEX customer_orders_user_created_at_idx
  ON public.customer_orders (user_id, created_at DESC);
CREATE INDEX customer_orders_status_created_at_idx
  ON public.customer_orders (status, created_at DESC);
CREATE INDEX customer_order_items_product_id_idx
  ON public.customer_order_items (product_id);

CREATE FUNCTION public.bundle_basket_orders_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := pg_catalog.now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER customer_orders_set_updated_at
  BEFORE UPDATE ON public.customer_orders
  FOR EACH ROW EXECUTE FUNCTION public.bundle_basket_orders_set_updated_at();
REVOKE ALL ON FUNCTION public.bundle_basket_orders_set_updated_at()
FROM PUBLIC, anon, authenticated;

ALTER TABLE public.customer_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_order_items ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.customer_orders, public.customer_order_items
FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.customer_orders, public.customer_order_items
TO authenticated;

REVOKE ALL ON SEQUENCE public.customer_order_number_seq
FROM PUBLIC, anon, authenticated;

CREATE POLICY customer_orders_select_own
  ON public.customer_orders FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY customer_order_items_select_own
  ON public.customer_order_items FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.customer_orders customer_order
      WHERE customer_order.id = customer_order_items.order_id
        AND customer_order.user_id = (SELECT auth.uid())
    )
  );

CREATE FUNCTION public.bundle_basket_build_checkout_quote(
  p_user_id uuid,
  p_address_id uuid,
  p_cart_item_ids uuid[] DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_address public.customer_addresses%ROWTYPE;
  v_address_found boolean := false;
  v_address_snapshot jsonb := NULL;
  v_cart_row record;
  v_items jsonb := '[]'::jsonb;
  v_fingerprint_items jsonb := '[]'::jsonb;
  v_issues jsonb := '[]'::jsonb;
  v_subtotal numeric := 0;
  v_shipping_amount numeric := NULL;
  v_discount_amount numeric := 0;
  v_total_amount numeric := NULL;
  v_currency_code text := NULL;
  v_mixed_currency boolean := false;
  v_unsupported_currency boolean := false;
  v_prices_complete boolean := true;
  v_line_total numeric;
  v_quote_subtotal numeric := NULL;
  v_fingerprint jsonb;
  v_cart_item_ids uuid[] := ARRAY[]::uuid[];
  v_cart_count integer := 0;
BEGIN
  IF auth.uid() IS NULL OR auth.uid() <> p_user_id THEN
    RAISE EXCEPTION 'Authentication is required.'
      USING ERRCODE = '42501';
  END IF;

  IF p_address_id IS NULL THEN
    v_issues := v_issues || pg_catalog.jsonb_build_array(
      pg_catalog.jsonb_build_object('code', 'address_required', 'message', 'Select a delivery address.')
    );
  ELSE
    SELECT customer_address.*
    INTO v_address
    FROM public.customer_addresses customer_address
    WHERE customer_address.id = p_address_id
      AND customer_address.user_id = p_user_id;

    v_address_found := FOUND;
    IF NOT v_address_found THEN
      v_issues := v_issues || pg_catalog.jsonb_build_array(
        pg_catalog.jsonb_build_object('code', 'address_unavailable', 'message', 'The selected delivery address is unavailable.')
      );
    ELSE
      v_address_snapshot := pg_catalog.jsonb_build_object(
        'recipientName', v_address.recipient_name,
        'phone', v_address.phone,
        'addressLine1', v_address.address_line1,
        'addressLine2', v_address.address_line2,
        'landmark', v_address.landmark,
        'city', v_address.city,
        'state', v_address.state,
        'postalCode', v_address.postal_code,
        'country', v_address.country
      );
    END IF;
  END IF;

  FOR v_cart_row IN
    SELECT
      cart_item.id AS cart_item_id,
      cart_item.product_id,
      cart_item.quantity,
      product.id AS matched_product_id,
      product.name AS product_name,
      product.price,
      product.currency_code,
      product.in_stock,
      product.stock_quantity,
      product.status AS product_status,
      vendor.status AS vendor_status
    FROM public.cart_items cart_item
    LEFT JOIN public.products product
      ON product.id = cart_item.product_id
    LEFT JOIN public.vendors vendor
      ON vendor.id = product.vendor_id
    WHERE cart_item.user_id = p_user_id
      AND (
        p_cart_item_ids IS NULL
        OR cart_item.id = ANY (p_cart_item_ids)
      )
    ORDER BY cart_item.product_id, cart_item.id
  LOOP
    v_cart_count := v_cart_count + 1;
    v_cart_item_ids := pg_catalog.array_append(v_cart_item_ids, v_cart_row.cart_item_id);

    IF v_cart_row.matched_product_id IS NULL THEN
      v_issues := v_issues || pg_catalog.jsonb_build_array(
        pg_catalog.jsonb_build_object(
          'code', 'product_unavailable',
          'productId', v_cart_row.product_id,
          'message', 'A cart product is no longer available.'
        )
      );
      v_items := v_items || pg_catalog.jsonb_build_array(
        pg_catalog.jsonb_build_object(
          'productId', v_cart_row.product_id,
          'productName', NULL,
          'quantity', v_cart_row.quantity,
          'unitPrice', NULL,
          'lineTotal', NULL
        )
      );
      v_fingerprint_items := v_fingerprint_items || pg_catalog.jsonb_build_array(
        pg_catalog.jsonb_build_object(
          'cartItemId', v_cart_row.cart_item_id,
          'productId', v_cart_row.product_id,
          'quantity', v_cart_row.quantity,
          'productExists', false
        )
      );
      v_prices_complete := false;
      CONTINUE;
    END IF;

    IF v_cart_row.quantity NOT BETWEEN 1 AND 99 THEN
      v_issues := v_issues || pg_catalog.jsonb_build_array(
        pg_catalog.jsonb_build_object(
          'code', 'invalid_quantity',
          'productId', v_cart_row.product_id,
          'message', 'A cart quantity is outside the allowed range.'
        )
      );
    END IF;
    IF v_cart_row.product_status IS DISTINCT FROM 'published' THEN
      v_issues := v_issues || pg_catalog.jsonb_build_array(
        pg_catalog.jsonb_build_object(
          'code', 'product_unavailable',
          'productId', v_cart_row.product_id,
          'productName', v_cart_row.product_name,
          'message', 'A cart product is no longer published.'
        )
      );
    END IF;
    IF v_cart_row.vendor_status IS DISTINCT FROM 'approved' THEN
      v_issues := v_issues || pg_catalog.jsonb_build_array(
        pg_catalog.jsonb_build_object(
          'code', 'vendor_unavailable',
          'productId', v_cart_row.product_id,
          'productName', v_cart_row.product_name,
          'message', 'A cart product is no longer available from its vendor.'
        )
      );
    END IF;
    IF v_cart_row.in_stock IS DISTINCT FROM true THEN
      v_issues := v_issues || pg_catalog.jsonb_build_array(
        pg_catalog.jsonb_build_object(
          'code', 'out_of_stock',
          'productId', v_cart_row.product_id,
          'productName', v_cart_row.product_name,
          'message', 'A cart product is out of stock.'
        )
      );
    ELSIF v_cart_row.stock_quantity IS NOT NULL
      AND v_cart_row.quantity > v_cart_row.stock_quantity THEN
      v_issues := v_issues || pg_catalog.jsonb_build_array(
        pg_catalog.jsonb_build_object(
          'code', 'insufficient_stock',
          'productId', v_cart_row.product_id,
          'productName', v_cart_row.product_name,
          'availableQuantity', v_cart_row.stock_quantity,
          'requestedQuantity', v_cart_row.quantity,
          'message', 'A cart quantity exceeds current available stock.'
        )
      );
    END IF;

    IF v_currency_code IS NULL THEN
      v_currency_code := v_cart_row.currency_code;
    ELSIF v_currency_code IS DISTINCT FROM v_cart_row.currency_code THEN
      v_mixed_currency := true;
    END IF;
    IF v_cart_row.currency_code IS DISTINCT FROM 'INR' THEN
      v_unsupported_currency := true;
      v_issues := v_issues || pg_catalog.jsonb_build_array(
        pg_catalog.jsonb_build_object(
          'code', 'unsupported_currency',
          'productId', v_cart_row.product_id,
          'currencyCode', v_cart_row.currency_code,
          'message', 'Checkout currently supports INR products only.'
        )
      );
    END IF;

    IF v_cart_row.price IS NULL OR v_cart_row.price < 0 THEN
      v_issues := v_issues || pg_catalog.jsonb_build_array(
        pg_catalog.jsonb_build_object(
          'code', 'invalid_price',
          'productId', v_cart_row.product_id,
          'productName', v_cart_row.product_name,
          'message', 'A cart product has an invalid price.'
        )
      );
      v_line_total := NULL;
      v_prices_complete := false;
    ELSIF v_cart_row.quantity BETWEEN 1 AND 99 THEN
      v_line_total := v_cart_row.price * v_cart_row.quantity;
    ELSE
      v_line_total := NULL;
      v_prices_complete := false;
    END IF;
    IF v_line_total IS NOT NULL THEN
      v_subtotal := v_subtotal + v_line_total;
    END IF;
    v_items := v_items || pg_catalog.jsonb_build_array(
      pg_catalog.jsonb_build_object(
        'productId', v_cart_row.product_id,
        'productName', v_cart_row.product_name,
        'quantity', v_cart_row.quantity,
        'unitPrice', v_cart_row.price,
        'lineTotal', v_line_total
      )
    );
    v_fingerprint_items := v_fingerprint_items || pg_catalog.jsonb_build_array(
      pg_catalog.jsonb_build_object(
        'cartItemId', v_cart_row.cart_item_id,
        'productId', v_cart_row.product_id,
        'quantity', v_cart_row.quantity,
        'productName', v_cart_row.product_name,
        'unitPrice', v_cart_row.price,
        'currencyCode', v_cart_row.currency_code,
        'inStock', v_cart_row.in_stock,
        'stockQuantity', v_cart_row.stock_quantity,
        'productStatus', v_cart_row.product_status,
        'vendorStatus', v_cart_row.vendor_status,
        'lineTotal', v_line_total
      )
    );
  END LOOP;

  IF v_cart_count = 0 THEN
    v_issues := v_issues || pg_catalog.jsonb_build_array(
      pg_catalog.jsonb_build_object('code', 'empty_cart', 'message', 'Your cart is empty.')
    );
  ELSIF v_mixed_currency THEN
    v_issues := v_issues || pg_catalog.jsonb_build_array(
      pg_catalog.jsonb_build_object('code', 'mixed_currency', 'message', 'All cart products must use the same currency.')
    );
  END IF;

  IF v_cart_count > 0 AND v_prices_complete AND NOT v_mixed_currency THEN
    v_quote_subtotal := v_subtotal;
  END IF;

  IF v_cart_count > 0
    AND v_prices_complete
    AND NOT v_mixed_currency
    AND NOT v_unsupported_currency THEN
    v_shipping_amount := CASE WHEN v_subtotal < 999 THEN 49 ELSE 0 END;
    v_total_amount := v_subtotal + v_shipping_amount - v_discount_amount;
  END IF;

  IF v_prices_complete
    AND v_quote_subtotal IS NOT NULL
    AND v_shipping_amount IS NOT NULL
    AND v_total_amount IS NOT NULL
    AND pg_catalog.jsonb_array_length(v_issues) = 0 THEN
    v_fingerprint := pg_catalog.jsonb_build_object(
      'addressId', p_address_id,
      'addressSnapshot', v_address_snapshot,
      'cartItemIds', pg_catalog.to_jsonb(v_cart_item_ids),
      'items', v_fingerprint_items,
      'currencyCode', v_currency_code,
      'subtotal', v_quote_subtotal,
      'shippingAmount', v_shipping_amount,
      'discountAmount', v_discount_amount,
      'totalAmount', v_total_amount
    );
  ELSE
    v_fingerprint := NULL;
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'canPlaceOrder', pg_catalog.jsonb_array_length(v_issues) = 0,
    'currencyCode', CASE WHEN v_mixed_currency THEN NULL ELSE v_currency_code END,
    'items', v_items,
    'subtotal', v_quote_subtotal,
    'shippingAmount', v_shipping_amount,
    'discountAmount', v_discount_amount,
    'totalAmount', v_total_amount,
    'addressSnapshot', v_address_snapshot,
    'issues', v_issues,
    'fingerprint', v_fingerprint
  );
END;
$$;

CREATE FUNCTION public.preview_checkout(p_address_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication is required.'
      USING ERRCODE = '42501';
  END IF;

  RETURN public.bundle_basket_build_checkout_quote(v_user_id, p_address_id, NULL);
END;
$$;

CREATE FUNCTION public.place_order(
  p_address_id uuid,
  p_idempotency_key uuid,
  p_quote_fingerprint jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_existing_order public.customer_orders%ROWTYPE;
  v_cart_row record;
  v_cart_item_ids uuid[] := ARRAY[]::uuid[];
  v_quote jsonb;
  v_address_snapshot jsonb;
  v_order_id uuid;
  v_order_number text;
  v_total_amount numeric(18, 2);
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication is required.'
      USING ERRCODE = '42501';
  END IF;
  IF p_idempotency_key IS NULL THEN
    RAISE EXCEPTION 'An idempotency key is required.'
      USING ERRCODE = '22023';
  END IF;
  IF p_address_id IS NULL
    OR pg_catalog.jsonb_typeof(p_quote_fingerprint) IS DISTINCT FROM 'object'
    OR p_quote_fingerprint ->> 'addressId' IS DISTINCT FROM p_address_id::text THEN
    RAISE EXCEPTION 'A matching checkout quote and delivery address are required.'
      USING ERRCODE = '22023';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_user_id::text, 0)
  );

  SELECT customer_order.*
  INTO v_existing_order
  FROM public.customer_orders customer_order
  WHERE customer_order.user_id = v_user_id
    AND customer_order.idempotency_key = p_idempotency_key;

  IF FOUND THEN
    IF v_existing_order.request_fingerprint IS DISTINCT FROM p_quote_fingerprint THEN
      RAISE EXCEPTION 'The idempotency key was already used for a different checkout request.'
        USING ERRCODE = '22023';
    END IF;

    RETURN pg_catalog.jsonb_build_object(
      'ok', true,
      'duplicate', true,
      'orderId', v_existing_order.id,
      'orderNumber', v_existing_order.order_number,
      'currencyCode', v_existing_order.currency_code,
      'totalAmount', v_existing_order.total_amount
    );
  END IF;

  FOR v_cart_row IN
    SELECT cart_item.id, cart_item.product_id
    FROM public.cart_items cart_item
    WHERE cart_item.user_id = v_user_id
    ORDER BY cart_item.product_id, cart_item.id
    FOR UPDATE
  LOOP
    v_cart_item_ids := pg_catalog.array_append(v_cart_item_ids, v_cart_row.id);
  END LOOP;

  PERFORM product.id
  FROM public.products product
  WHERE product.id IN (
    SELECT cart_item.product_id
    FROM public.cart_items cart_item
    WHERE cart_item.user_id = v_user_id
      AND cart_item.id = ANY (v_cart_item_ids)
  )
  ORDER BY product.id
  FOR UPDATE;

  PERFORM vendor.id
  FROM public.vendors vendor
  WHERE vendor.id IN (
    SELECT product.vendor_id
    FROM public.products product
    WHERE product.id IN (
      SELECT cart_item.product_id
      FROM public.cart_items cart_item
      WHERE cart_item.user_id = v_user_id
        AND cart_item.id = ANY (v_cart_item_ids)
    )
  )
  ORDER BY vendor.id
  FOR SHARE;

  PERFORM customer_address.id
  FROM public.customer_addresses customer_address
  WHERE customer_address.id = p_address_id
    AND customer_address.user_id = v_user_id
  FOR SHARE;

  v_quote := public.bundle_basket_build_checkout_quote(
    v_user_id,
    p_address_id,
    v_cart_item_ids
  );

  IF pg_catalog.jsonb_array_length(v_quote -> 'issues') > 0 THEN
    v_quote := public.bundle_basket_build_checkout_quote(
      v_user_id,
      p_address_id,
      NULL
    );
    RETURN pg_catalog.jsonb_build_object(
      'ok', false,
      'code', 'checkout_invalid',
      'quote', v_quote
    );
  END IF;

  IF v_quote -> 'fingerprint' IS DISTINCT FROM p_quote_fingerprint THEN
    v_quote := public.bundle_basket_build_checkout_quote(
      v_user_id,
      p_address_id,
      NULL
    );
    RETURN pg_catalog.jsonb_build_object(
      'ok', false,
      'code', 'checkout_changed',
      'quote', v_quote
    );
  END IF;

  v_address_snapshot := v_quote -> 'addressSnapshot';
  v_total_amount := (v_quote ->> 'totalAmount')::numeric(18, 2);

  INSERT INTO public.customer_orders (
    order_number,
    user_id,
    idempotency_key,
    source_address_id,
    status,
    payment_status,
    currency_code,
    subtotal,
    shipping_amount,
    discount_amount,
    total_amount,
    shipping_recipient_name,
    shipping_phone,
    shipping_address_line1,
    shipping_address_line2,
    shipping_landmark,
    shipping_city,
    shipping_state,
    shipping_postal_code,
    shipping_country,
    request_fingerprint
  )
  VALUES (
    'BB-' || pg_catalog.to_char(pg_catalog.clock_timestamp(), 'YYYYMMDD')
      || '-' || pg_catalog.nextval('public.customer_order_number_seq'::regclass)::text,
    v_user_id,
    p_idempotency_key,
    p_address_id,
    'placed',
    'not_started',
    v_quote ->> 'currencyCode',
    (v_quote ->> 'subtotal')::numeric(18, 2),
    (v_quote ->> 'shippingAmount')::numeric(18, 2),
    (v_quote ->> 'discountAmount')::numeric(18, 2),
    v_total_amount,
    v_address_snapshot ->> 'recipientName',
    v_address_snapshot ->> 'phone',
    v_address_snapshot ->> 'addressLine1',
    v_address_snapshot ->> 'addressLine2',
    v_address_snapshot ->> 'landmark',
    v_address_snapshot ->> 'city',
    v_address_snapshot ->> 'state',
    v_address_snapshot ->> 'postalCode',
    v_address_snapshot ->> 'country',
    v_quote -> 'fingerprint'
  )
  RETURNING id, order_number INTO v_order_id, v_order_number;

  INSERT INTO public.customer_order_items (
    order_id,
    product_id,
    product_name_snapshot,
    unit_price,
    quantity,
    line_total
  )
  SELECT
    v_order_id,
    (item.value ->> 'productId')::uuid,
    item.value ->> 'productName',
    (item.value ->> 'unitPrice')::numeric(12, 2),
    (item.value ->> 'quantity')::integer,
    (item.value ->> 'lineTotal')::numeric(18, 2)
  FROM pg_catalog.jsonb_array_elements(v_quote -> 'items') AS item(value);

  DELETE FROM public.cart_items cart_item
  WHERE cart_item.user_id = v_user_id
    AND cart_item.id = ANY (v_cart_item_ids);

  RETURN pg_catalog.jsonb_build_object(
    'ok', true,
    'duplicate', false,
    'orderId', v_order_id,
    'orderNumber', v_order_number,
    'currencyCode', v_quote ->> 'currencyCode',
    'totalAmount', v_total_amount
  );
END;
$$;

ALTER FUNCTION public.bundle_basket_build_checkout_quote(uuid, uuid, uuid[])
  OWNER TO postgres;
ALTER FUNCTION public.preview_checkout(uuid)
  OWNER TO postgres;
ALTER FUNCTION public.place_order(uuid, uuid, jsonb)
  OWNER TO postgres;

REVOKE ALL ON FUNCTION public.bundle_basket_build_checkout_quote(uuid, uuid, uuid[])
FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.preview_checkout(uuid)
FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.place_order(uuid, uuid, jsonb)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.preview_checkout(uuid)
TO authenticated;
GRANT EXECUTE ON FUNCTION public.place_order(uuid, uuid, jsonb)
TO authenticated;
