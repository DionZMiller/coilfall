-- Google sign-in: OAuth users arrive without a chosen username, so the signup trigger makes one.
-- Email/password signups still pass their own username in the signup metadata.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  base text;
  candidate text;
begin
  candidate := new.raw_user_meta_data ->> 'username';
  if candidate is null then
    base := regexp_replace(
      coalesce(new.raw_user_meta_data ->> 'name', split_part(coalesce(new.email, ''), '@', 1), ''),
      '[^A-Za-z0-9_]', '', 'g');
    base := left(base, 11);
    if length(base) < 3 then base := 'snake'; end if;
    candidate := base || substr(md5(new.id::text), 1, 4);
    -- extremely unlikely collision: lengthen the suffix until free
    while exists (select 1 from public.profiles where lower(username) = lower(candidate)) loop
      candidate := base || substr(md5(random()::text || new.id::text), 1, 5);
    end loop;
  end if;
  insert into public.profiles (id, username, data)
  values (new.id, candidate, coalesce(new.raw_user_meta_data -> 'save', '{}'::jsonb));
  return new;
end $$;
