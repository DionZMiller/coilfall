-- Global leaderboards: top 25 players for one stat, read from each profile's saved stats.
-- Stats live in profiles.data->>'snakeStats' (a JSON string); admins are left out so tool-granted numbers don't top the boards.
create function public.leaderboard(stat text)
returns table (username text, value numeric)
language plpgsql stable security definer set search_path = '' as $$
begin
  if stat not in ('maxLen', 'coinsMax', 'playSec', 'kills', 'bestScore', 'wins') then
    raise exception 'unknown stat';
  end if;
  return query
    select p.username, v.val
    from public.profiles p
    cross join lateral (
      select case
        when jsonb_typeof(p.data -> 'snakeStats') = 'string'
             and (p.data ->> 'snakeStats') ~ '^\s*\{'
        then coalesce(((p.data ->> 'snakeStats')::jsonb ->> stat), '0')
        else '0' end as raw
    ) r
    cross join lateral (
      select case when r.raw ~ '^[0-9]+(\.[0-9]+)?$' then r.raw::numeric else 0 end as val
    ) v
    where not p.is_admin and v.val > 0
    order by v.val desc, p.username
    limit 25;
end $$;
revoke all on function public.leaderboard(text) from public;
grant execute on function public.leaderboard(text) to anon, authenticated;
