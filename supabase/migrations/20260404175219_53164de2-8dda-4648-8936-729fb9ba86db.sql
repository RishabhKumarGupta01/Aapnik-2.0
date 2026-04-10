
-- 1. Atomic customer payment collection function
CREATE OR REPLACE FUNCTION public.collect_customer_payment(
  _shop_id uuid,
  _user_id uuid,
  _customer_id uuid,
  _amount numeric,
  _payment_method text DEFAULT 'cash',
  _notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _current_balance numeric;
  _new_balance numeric;
  _result jsonb;
BEGIN
  -- Validate user is shop member
  IF NOT is_shop_member(_user_id, _shop_id) THEN
    RAISE EXCEPTION 'Not authorized for this shop';
  END IF;

  -- Lock the customer row to prevent race conditions
  SELECT outstanding_balance INTO _current_balance
  FROM customers
  WHERE id = _customer_id AND shop_id = _shop_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Customer not found in this shop';
  END IF;

  _current_balance := COALESCE(_current_balance, 0);

  IF _amount <= 0 THEN
    RAISE EXCEPTION 'Payment amount must be positive';
  END IF;

  IF _amount > _current_balance THEN
    RAISE EXCEPTION 'Payment amount (%) exceeds outstanding balance (%)', _amount, _current_balance;
  END IF;

  _new_balance := _current_balance - _amount;

  -- Update balance
  UPDATE customers SET outstanding_balance = _new_balance WHERE id = _customer_id;

  -- Record payment history
  INSERT INTO payment_history (shop_id, customer_id, user_id, amount, payment_method, notes, balance_before, balance_after)
  VALUES (_shop_id, _customer_id, _user_id, _amount, _payment_method, _notes, _current_balance, _new_balance);

  _result := jsonb_build_object(
    'success', true,
    'balance_before', _current_balance,
    'balance_after', _new_balance,
    'amount_collected', _amount
  );

  RETURN _result;
END;
$$;

-- 2. Atomic supplier payment collection function
CREATE OR REPLACE FUNCTION public.collect_supplier_payment(
  _shop_id uuid,
  _user_id uuid,
  _supplier_id uuid,
  _amount numeric,
  _payment_method text DEFAULT 'cash',
  _notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _current_balance numeric;
  _new_balance numeric;
  _result jsonb;
BEGIN
  -- Validate user is shop member
  IF NOT is_shop_member(_user_id, _shop_id) THEN
    RAISE EXCEPTION 'Not authorized for this shop';
  END IF;

  -- Lock the supplier row
  SELECT outstanding_balance INTO _current_balance
  FROM suppliers
  WHERE id = _supplier_id AND shop_id = _shop_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Supplier not found in this shop';
  END IF;

  _current_balance := COALESCE(_current_balance, 0);

  IF _amount <= 0 THEN
    RAISE EXCEPTION 'Payment amount must be positive';
  END IF;

  IF _amount > _current_balance THEN
    RAISE EXCEPTION 'Payment amount (%) exceeds outstanding balance (%)', _amount, _current_balance;
  END IF;

  _new_balance := _current_balance - _amount;

  UPDATE suppliers SET outstanding_balance = _new_balance WHERE id = _supplier_id;

  _result := jsonb_build_object(
    'success', true,
    'balance_before', _current_balance,
    'balance_after', _new_balance,
    'amount_paid', _amount
  );

  RETURN _result;
END;
$$;

-- 3. Subscription validation function
CREATE OR REPLACE FUNCTION public.check_subscription_limit(
  _shop_id uuid,
  _feature_key text
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _plan text;
  _is_expired boolean;
  _is_trial boolean;
  _trial_started timestamptz;
  _expires_at timestamptz;
  _effective_plan text;
  _feature_enabled boolean;
  _limit_value integer;
  _current_count integer;
BEGIN
  -- Get active subscription
  SELECT plan, is_trial, trial_started_at, expires_at
  INTO _plan, _is_trial, _trial_started, _expires_at
  FROM subscriptions
  WHERE shop_id = _shop_id AND status = 'active'
  ORDER BY created_at DESC
  LIMIT 1;

  -- Default to free if no subscription
  IF _plan IS NULL THEN
    _plan := 'free';
    _is_expired := false;
    _is_trial := false;
  ELSE
    -- Check expiry
    _is_expired := (_expires_at IS NOT NULL AND _expires_at < now());
    
    -- Check trial expiry (14 days)
    IF _is_trial AND _trial_started IS NOT NULL THEN
      IF (_trial_started + interval '14 days') < now() THEN
        _is_expired := true;
      END IF;
    END IF;
  END IF;

  _effective_plan := CASE WHEN _is_expired THEN 'free' ELSE _plan END;

  -- Check feature in plan_features table
  SELECT enabled, limit_value
  INTO _feature_enabled, _limit_value
  FROM plan_features
  WHERE plan = _effective_plan AND feature_key = _feature_key;

  -- If feature not found in DB, deny by default for non-free basic features
  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'plan', _effective_plan,
      'reason', 'Feature not configured'
    );
  END IF;

  -- For maxProducts, check current count
  IF _feature_key = 'maxProducts' AND _limit_value IS NOT NULL THEN
    SELECT count(*) INTO _current_count FROM products WHERE shop_id = _shop_id;
    
    RETURN jsonb_build_object(
      'allowed', _current_count < _limit_value,
      'plan', _effective_plan,
      'current_count', _current_count,
      'limit', _limit_value,
      'reason', CASE WHEN _current_count >= _limit_value 
        THEN format('Product limit reached (%s/%s). Upgrade your plan.', _current_count, _limit_value)
        ELSE NULL END
    );
  END IF;

  RETURN jsonb_build_object(
    'allowed', _feature_enabled,
    'plan', _effective_plan,
    'reason', CASE WHEN NOT _feature_enabled THEN 'Feature not available on ' || _effective_plan || ' plan. Please upgrade.' ELSE NULL END
  );
END;
$$;

-- 4. Atomic stock adjustment function (prevents negative stock)
CREATE OR REPLACE FUNCTION public.adjust_product_stock(
  _product_id uuid,
  _shop_id uuid,
  _delta integer
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _current_stock integer;
  _new_stock integer;
BEGIN
  SELECT stock INTO _current_stock
  FROM products
  WHERE id = _product_id AND shop_id = _shop_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Product not found';
  END IF;

  _new_stock := _current_stock + _delta;

  IF _new_stock < 0 THEN
    RAISE EXCEPTION 'Insufficient stock for product %: available %, requested %', _product_id, _current_stock, abs(_delta);
  END IF;

  UPDATE products SET stock = _new_stock WHERE id = _product_id;

  RETURN _new_stock;
END;
$$;
