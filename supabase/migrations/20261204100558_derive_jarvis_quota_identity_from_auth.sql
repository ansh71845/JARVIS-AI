create or replace function public.consume_jarvis_daily_quota()
returns table(allowed boolean, requests_used integer, requests_remaining integer)
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_today date := (now() at time zone 'utc')::date;
  v_count integer;
  v_limit constant integer := 25;
begin
  if v_user_id is null then
    raise exception 'authentication_required' using errcode = '28000';
  end if;

  insert into private.jarvis_daily_usage as usage
    (user_id, usage_date, request_count, updated_at)
  values
    (v_user_id, v_today, 1, now())
  on conflict (user_id, usage_date)
  do update set
    request_count = usage.request_count + 1,
    updated_at = now()
  where usage.request_count < v_limit
  returning private.jarvis_daily_usage.request_count into v_count;

  if v_count is null then
    select usage.request_count
      into v_count
      from private.jarvis_daily_usage as usage
     where usage.user_id = v_user_id
       and usage.usage_date = v_today;
    return query select false, coalesce(v_count, v_limit), 0;
  else
    return query select true, v_count, greatest(v_limit - v_count, 0);
  end if;
end;
$function$;

revoke all on function public.consume_jarvis_daily_quota() from public, anon;
grant execute on function public.consume_jarvis_daily_quota() to authenticated;
revoke all on function private.consume_jarvis_daily_quota(uuid) from public, anon, authenticated, service_role;
