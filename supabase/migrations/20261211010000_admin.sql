-- Admin tools: is_admin flag, gifts, and announcements / round-skip commands.

alter table public.profiles add column is_admin boolean not null default false;

-- clients may only write their own save data, never username or is_admin
revoke update on public.profiles from authenticated;
grant update (data) on public.profiles to authenticated;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;

-- gifts: written only by admin_gift(), read and claimed by the recipient
create table public.gifts (
  id bigint generated always as identity primary key,
  to_user uuid not null references public.profiles (id) on delete cascade,
  from_name text not null,
  coins integer,
  item jsonb,
  created_at timestamptz not null default now()
);
alter table public.gifts enable row level security;
create policy "own gifts: read" on public.gifts for select to authenticated using (to_user = (select auth.uid()));
create policy "own gifts: delete" on public.gifts for delete to authenticated using (to_user = (select auth.uid()));
create index gifts_to_user_idx on public.gifts (to_user);

-- announcements and round skips: readable by everyone (Realtime), written only by admin RPCs
create table public.admin_events (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('announce', 'skip')),
  text text,
  created_at timestamptz not null default now()
);
alter table public.admin_events enable row level security;
create policy "everyone reads admin events" on public.admin_events for select to anon, authenticated using (true);
alter publication supabase_realtime add table public.admin_events;

create function public.admin_list_users() returns setof text
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  return query select username from public.profiles order by lower(username);
end $$;

create function public.admin_gift(to_name text, coins integer default null, item jsonb default null) returns text
language plpgsql security definer set search_path = '' as $$
declare target public.profiles; me text; it jsonb := null;
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  select * into target from public.profiles where lower(username) = lower(to_name);
  if not found then raise exception 'No such user'; end if;
  coins := least(greatest(coalesce(coins, 0), 0), 100000000);
  if item is not null and (item ->> 'type') in ('skin', 'hat', 'eyes', 'neck', 'tail') and (item ->> 'id') ~ '^[A-Za-z0-9_]{1,32}$' then
    it := jsonb_build_object('type', item ->> 'type', 'id', item ->> 'id');
  end if;
  if coins = 0 and it is null then raise exception 'Nothing to gift'; end if;
  select username into me from public.profiles where id = auth.uid();
  insert into public.gifts (to_user, from_name, coins, item) values (target.id, me, nullif(coins, 0), it);
  return target.username;
end $$;

create function public.admin_announce(msg text) returns void
language plpgsql security definer set search_path = '' as $$
declare clean text := left(btrim(regexp_replace(coalesce(msg, ''), '[[:cntrl:]]', ' ', 'g')), 120);
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  if clean = '' then raise exception 'Empty message'; end if;
  insert into public.admin_events (kind, text) values ('announce', clean);
  delete from public.admin_events where created_at < now() - interval '1 hour';
end $$;

create function public.admin_skip_round() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Admins only'; end if;
  insert into public.admin_events (kind) values ('skip');
end $$;

-- the recipient claims their gifts: returns and removes them in one step
create function public.claim_gifts() returns table (from_name text, coins integer, item jsonb)
language sql security invoker set search_path = '' as $$
  delete from public.gifts where to_user = (select auth.uid()) returning from_name, coins, item;
$$;

revoke all on function public.is_admin(), public.admin_list_users(), public.admin_gift(text, integer, jsonb),
  public.admin_announce(text), public.admin_skip_round(), public.claim_gifts() from public, anon;
grant execute on function public.is_admin(), public.admin_list_users(), public.admin_gift(text, integer, jsonb),
  public.admin_announce(text), public.admin_skip_round(), public.claim_gifts() to authenticated;

update public.profiles set is_admin = true where id = '720497bb-dc65-4373-be15-34a4f02e8166';
