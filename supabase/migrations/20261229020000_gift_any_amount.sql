-- Admins can gift any amount of coins (was capped at 100 million and a 32-bit column).
alter table public.gifts alter column coins type bigint;

drop function public.admin_gift(text, integer, jsonb);
create function public.admin_gift(to_name text, coins bigint default null, item jsonb default null) returns text
language plpgsql security definer set search_path = '' as $$
declare target public.profiles; me text; it jsonb := null;
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  select * into target from public.profiles where lower(username) = lower(to_name);
  if not found then raise exception 'No such user'; end if;
  coins := least(greatest(coalesce(coins, 0), 0), 9000000000000000000); -- 9e18, just under the bigint limit
  if item is not null and (item ->> 'type') in ('skin', 'hat', 'eyes', 'neck', 'tail') and (item ->> 'id') ~ '^[A-Za-z0-9_]{1,32}$' then
    it := jsonb_build_object('type', item ->> 'type', 'id', item ->> 'id');
  end if;
  if coins = 0 and it is null then raise exception 'Nothing to gift'; end if;
  select username into me from public.profiles where id = auth.uid();
  insert into public.gifts (to_user, from_name, coins, item) values (target.id, me, nullif(coins, 0), it);
  return target.username;
end $$;
revoke all on function public.admin_gift(text, bigint, jsonb) from public, anon;
grant execute on function public.admin_gift(text, bigint, jsonb) to authenticated;

-- claiming returns the amount too, so it must be bigint as well
drop function public.claim_gifts();
create function public.claim_gifts() returns table (from_name text, coins bigint, item jsonb)
language sql security invoker set search_path = '' as $$
  delete from public.gifts where to_user = (select auth.uid()) returning from_name, coins, item;
$$;
revoke all on function public.claim_gifts() from public, anon;
grant execute on function public.claim_gifts() to authenticated;
