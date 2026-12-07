-- Fix the INSERT ... ON CONFLICT RETURNING alias in the J.A.R.V.I.S. daily quota functions.
-- The INSERT target is aliased as "usage"; PostgreSQL requires RETURNING to use that alias.

CREATE OR REPLACE FUNCTION private.consume_jarvis_daily_quota(p_user_id uuid)
RETURNS TABLE(allowed boolean, requests_used integer, requests_remaining integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_today date := (now() at time zone 'utc')::date;
  v_count integer;
  v_limit constant integer := 25;
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'user_id_required';
  END IF;

  INSERT INTO private.jarvis_daily_usage AS usage
    (user_id, usage_date, request_count, updated_at)
  VALUES
    (p_user_id, v_today, 1, now())
  ON CONFLICT (user_id, usage_date)
  DO UPDATE SET
    request_count = usage.request_count + 1,
    updated_at = now()
  WHERE usage.request_count < v_limit
  RETURNING usage.request_count INTO v_count;

  IF v_count IS NULL THEN
    SELECT usage.request_count
      INTO v_count
      FROM private.jarvis_daily_usage AS usage
     WHERE usage.user_id = p_user_id
       AND usage.usage_date = v_today;
    RETURN QUERY SELECT false, coalesce(v_count, v_limit), 0;
  ELSE
    RETURN QUERY SELECT true, v_count, greatest(v_limit - v_count, 0);
  END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public.consume_jarvis_daily_quota()
RETURNS TABLE(allowed boolean, requests_used integer, requests_remaining integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_today date := (now() at time zone 'utc')::date;
  v_count integer;
  v_limit constant integer := 25;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'authentication_required' USING ERRCODE = '28000';
  END IF;

  INSERT INTO private.jarvis_daily_usage AS usage
    (user_id, usage_date, request_count, updated_at)
  VALUES
    (v_user_id, v_today, 1, now())
  ON CONFLICT (user_id, usage_date)
  DO UPDATE SET
    request_count = usage.request_count + 1,
    updated_at = now()
  WHERE usage.request_count < v_limit
  RETURNING usage.request_count INTO v_count;

  IF v_count IS NULL THEN
    SELECT usage.request_count
      INTO v_count
      FROM private.jarvis_daily_usage AS usage
     WHERE usage.user_id = v_user_id
       AND usage.usage_date = v_today;
    RETURN QUERY SELECT false, coalesce(v_count, v_limit), 0;
  ELSE
    RETURN QUERY SELECT true, v_count, greatest(v_limit - v_count, 0);
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.consume_jarvis_daily_quota() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.consume_jarvis_daily_quota() TO authenticated;
