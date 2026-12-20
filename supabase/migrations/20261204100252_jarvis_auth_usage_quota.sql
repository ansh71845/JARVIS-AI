create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to service_role;

create table if not exists private.jarvis_daily_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  usage_date date not null,
  request_count integer not null default 0 check (request_count >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, usage_date)
);

alter table private.jarvis_daily_usage enable row level security;
revoke all on table private.jarvis_daily_usage from public, anon, authenticated;
grant select, insert, update, delete on table private.jarvis_daily_usage to service_role;

create or replace function private.consume_jarvis_daily_quota(p_user_id uuid)
returns table (allowed boolean, requests_used integer, requests_remaining integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'utc')::date;
  v_count integer;
  v_limit constant integer := 25;
begin
  if p_user_id is null then
    raise exception 'user_id_required';
  end if;

  insert into private.jarvis_daily_usage as usage
    (user_id, usage_date, request_count, updated_at)
  values
    (p_user_id, v_today, 1, now())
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
     where usage.user_id = p_user_id
       and usage.usage_date = v_today;
    return query select false, coalesce(v_count, v_limit), 0;
  else
    return query select true, v_count, greatest(v_limit - v_count, 0);
  end if;
end;
$$;

revoke all on function private.consume_jarvis_daily_quota(uuid) from public, anon, authenticated;
grant execute on function private.consume_jarvis_daily_quota(uuid) to service_role;
