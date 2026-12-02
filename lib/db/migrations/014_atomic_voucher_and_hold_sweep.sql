-- Migration 014: Grant service_role EXECUTE on redeem_gift_voucher and add single-transaction
-- atomic voucher checkout, advisory-locked pending card holds, and global stale-hold sweeping.

CREATE OR REPLACE FUNCTION public.create_voucher_booking_atomic(
  p_booking JSONB,
  p_voucher_code TEXT,
  p_debit_amount NUMERIC
)
RETURNS SETOF public.bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  voucher public.gift_vouchers%ROWTYPE;
  inserted public.bookings%ROWTYPE;
BEGIN
  IF p_debit_amount IS NULL OR p_debit_amount <= 0 THEN
    RAISE EXCEPTION 'voucher_unavailable';
  END IF;

  SELECT * INTO voucher FROM public.gift_vouchers
    WHERE code = upper(trim(p_voucher_code))
      AND payment_status = 'paid'
      AND is_redeemed = false
      AND expiry_date >= now()
      AND current_balance_ils >= p_debit_amount
    FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'voucher_unavailable';
  END IF;

  INSERT INTO public.bookings (
    booking_reference,
    user_id,
    package_id,
    package_title,
    duration_minutes,
    booking_date,
    start_time,
    end_time,
    pilot_name,
    pilot_email,
    pilot_phone,
    experience_level,
    addons,
    requested_route_id,
    subtotal_ils,
    discount_ils,
    total_ils,
    voucher_code,
    pilot_birthday_month,
    pilot_birthday_day,
    birthday_discount_ils,
    consent_record,
    status,
    payment_status,
    payment_method,
    stripe_payment_intent,
    notes
  ) VALUES (
    p_booking->>'booking_reference',
    NULLIF(p_booking->>'user_id', '')::UUID,
    p_booking->>'package_id',
    p_booking->>'package_title',
    (p_booking->>'duration_minutes')::INTEGER,
    (p_booking->>'booking_date')::DATE,
    p_booking->>'start_time',
    p_booking->>'end_time',
    p_booking->>'pilot_name',
    p_booking->>'pilot_email',
    p_booking->>'pilot_phone',
    p_booking->>'experience_level',
    COALESCE(p_booking->'addons', '[]'::JSONB),
    NULLIF(p_booking->>'requested_route_id', ''),
    (p_booking->>'subtotal_ils')::NUMERIC,
    (p_booking->>'discount_ils')::NUMERIC,
    (p_booking->>'total_ils')::NUMERIC,
    voucher.code,
    NULLIF(p_booking->>'pilot_birthday_month', '')::SMALLINT,
    NULLIF(p_booking->>'pilot_birthday_day', '')::SMALLINT,
    COALESCE(NULLIF(p_booking->>'birthday_discount_ils', '')::NUMERIC, 0),
    p_booking->'consent_record',
    'confirmed',
    'paid',
    'voucher',
    NULLIF(p_booking->>'stripe_payment_intent', ''),
    NULLIF(p_booking->>'notes', '')
  )
  RETURNING * INTO inserted;

  UPDATE public.gift_vouchers
    SET current_balance_ils = current_balance_ils - p_debit_amount,
        is_redeemed = (current_balance_ils - p_debit_amount) = 0
    WHERE id = voucher.id;

  RETURN NEXT inserted;
END;
$$;

CREATE OR REPLACE FUNCTION public.sweep_stale_unattached_holds(p_cutoff TIMESTAMPTZ)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  swept INTEGER;
BEGIN
  UPDATE public.bookings
    SET status = 'cancelled'
    WHERE status = 'pending'
      AND payment_status = 'pending'
      AND payment_method = 'stripe'
      AND stripe_checkout_session_id IS NULL
      AND created_at < p_cutoff;
  GET DIAGNOSTICS swept = ROW_COUNT;
  RETURN swept;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_pending_card_hold_atomic(
  p_booking JSONB,
  p_max_holds INTEGER,
  p_stale_cutoff TIMESTAMPTZ
)
RETURNS SETOF public.bookings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  normalized_email TEXT := lower(trim(COALESCE(p_booking->>'pilot_email', '')));
  active_holds INTEGER;
  inserted public.bookings%ROWTYPE;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('card_hold:' || normalized_email));

  UPDATE public.bookings
    SET status = 'cancelled'
    WHERE status = 'pending'
      AND payment_status = 'pending'
      AND payment_method = 'stripe'
      AND stripe_checkout_session_id IS NULL
      AND created_at < p_stale_cutoff;

  SELECT count(*)::INTEGER INTO active_holds
    FROM public.bookings
    WHERE lower(trim(pilot_email)) = normalized_email
      AND status = 'pending'
      AND payment_status = 'pending'
      AND payment_method = 'stripe';

  IF active_holds >= p_max_holds THEN
    RAISE EXCEPTION 'unpaid_hold_cap_exceeded';
  END IF;

  INSERT INTO public.bookings (
    booking_reference, user_id, package_id, package_title, duration_minutes,
    booking_date, start_time, end_time, pilot_name, pilot_email, pilot_phone,
    experience_level, addons, requested_route_id, subtotal_ils, discount_ils,
    total_ils, voucher_code, pilot_birthday_month, pilot_birthday_day,
    birthday_discount_ils, consent_record, status, payment_status, payment_method,
    stripe_payment_intent, notes
  ) VALUES (
    p_booking->>'booking_reference',
    NULLIF(p_booking->>'user_id', '')::UUID,
    p_booking->>'package_id',
    p_booking->>'package_title',
    (p_booking->>'duration_minutes')::INTEGER,
    (p_booking->>'booking_date')::DATE,
    p_booking->>'start_time',
    p_booking->>'end_time',
    p_booking->>'pilot_name',
    normalized_email,
    p_booking->>'pilot_phone',
    p_booking->>'experience_level',
    COALESCE(p_booking->'addons', '[]'::JSONB),
    NULLIF(p_booking->>'requested_route_id', ''),
    (p_booking->>'subtotal_ils')::NUMERIC,
    (p_booking->>'discount_ils')::NUMERIC,
    (p_booking->>'total_ils')::NUMERIC,
    NULLIF(p_booking->>'voucher_code', ''),
    NULLIF(p_booking->>'pilot_birthday_month', '')::SMALLINT,
    NULLIF(p_booking->>'pilot_birthday_day', '')::SMALLINT,
    COALESCE(NULLIF(p_booking->>'birthday_discount_ils', '')::NUMERIC, 0),
    p_booking->'consent_record',
    'pending',
    'pending',
    'stripe',
    NULLIF(p_booking->>'stripe_payment_intent', ''),
    NULLIF(p_booking->>'notes', '')
  )
  RETURNING * INTO inserted;

  RETURN NEXT inserted;
END;
$$;

REVOKE ALL ON FUNCTION public.redeem_gift_voucher(TEXT, NUMERIC) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.redeem_gift_voucher(TEXT, NUMERIC) TO service_role;

REVOKE ALL ON FUNCTION public.create_voucher_booking_atomic(JSONB, TEXT, NUMERIC) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_voucher_booking_atomic(JSONB, TEXT, NUMERIC) TO service_role;

REVOKE ALL ON FUNCTION public.sweep_stale_unattached_holds(TIMESTAMPTZ) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sweep_stale_unattached_holds(TIMESTAMPTZ) TO service_role;

REVOKE ALL ON FUNCTION public.create_pending_card_hold_atomic(JSONB, INTEGER, TIMESTAMPTZ) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_pending_card_hold_atomic(JSONB, INTEGER, TIMESTAMPTZ) TO service_role;
