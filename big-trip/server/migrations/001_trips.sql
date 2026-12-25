-- The shared part of a trip, for a few phones that joined by an invite code.
-- Nothing personal is kept here: no answers, documents, diary, reminders or saved places.
-- Every table has row level security. Phones may only read; every change goes through the functions below.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table public.trips (
  id uuid primary key default gen_random_uuid(),
  doc jsonb not null check (jsonb_typeof(doc) = 'object' and pg_column_size(doc) < 1000000),
  rev bigint not null default 1,
  updated_at timestamptz not null default now()
);
create table public.members (
  trip uuid not null references public.trips on delete cascade,
  person uuid not null references auth.users on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (trip, person)
);
create index members_person on public.members (person);
-- Only a hash of the code is kept. A code works once, for one day.
create table public.invites (
  code_hash bytea primary key,
  trip uuid not null references public.trips on delete cascade,
  expires_at timestamptz not null default now() + interval '1 day'
);

alter table public.trips enable row level security;
alter table public.members enable row level security;
alter table public.invites enable row level security;
revoke all on public.trips, public.members, public.invites from public, anon, authenticated;
grant select on public.trips, public.members to authenticated;

create policy "read my own membership" on public.members for select to authenticated using (person = (select auth.uid()));
create policy "read trips I joined" on public.trips for select to authenticated
  using (exists (select 1 from public.members m where m.trip = id and m.person = (select auth.uid())));
-- invites: no policy at all, so nobody can list them.

create function private.need_user() returns uuid language plpgsql stable set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  return auth.uid();
end $$;
create function private.need_member(p_trip uuid) returns uuid language plpgsql stable security definer set search_path = '' as $$
declare me uuid := private.need_user();
begin
  if not exists (select 1 from public.members where trip = p_trip and person = me) then raise exception 'not a member' using errcode = '42501'; end if;
  return me;
end $$;

create function public.create_trip(p_doc jsonb) returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := private.need_user(); new_trip uuid;
begin
  if (select count(*) from public.members where person = me) >= 3 then raise exception 'too many trips'; end if;
  insert into public.trips (doc) values (p_doc) returning id into new_trip;
  insert into public.members (trip, person) values (new_trip, me);
  return new_trip;
end $$;

-- Saves only on top of the version the phone has seen. Otherwise returns null, and the phone reads, merges and tries again.
create function public.save_trip(p_trip uuid, p_rev bigint, p_doc jsonb) returns bigint language plpgsql security definer set search_path = '' as $$
declare new_rev bigint;
begin
  perform private.need_member(p_trip);
  update public.trips set doc = p_doc, rev = rev + 1, updated_at = now() where id = p_trip and rev = p_rev returning rev into new_rev;
  return new_rev;
end $$;

-- Makes a new code and returns it once. Sixty random bits, with no letters that look alike.
create function public.invite(p_trip uuid) returns text language plpgsql security definer set search_path = '' as $$
declare random bytea := substring(uuid_send(gen_random_uuid()) for 6) || substring(uuid_send(gen_random_uuid()) for 6); code text := '';
begin
  perform private.need_member(p_trip);
  for i in 0..11 loop code := code || substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', get_byte(random, i) % 32 + 1, 1); end loop;
  delete from public.invites where trip = p_trip or expires_at < now();
  insert into public.invites (code_hash, trip) values (sha256(convert_to(code, 'UTF8')), p_trip);
  return code;
end $$;

create function public.join_trip(p_code text) returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := private.need_user(); found_trip uuid;
begin
  delete from public.invites where code_hash = sha256(convert_to(p_code, 'UTF8')) and expires_at > now() returning trip into found_trip;
  if found_trip is null then return null; end if;
  perform 1 from public.trips where id = found_trip for update;
  if (select count(*) from public.members where trip = found_trip) >= 4 then raise exception 'trip is full'; end if;
  insert into public.members (trip, person) values (found_trip, me) on conflict do nothing;
  return found_trip;
end $$;

-- For a lost phone: only the phone that asks stays, and open codes stop working.
create function public.remove_others(p_trip uuid) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := private.need_member(p_trip);
begin
  delete from public.members where trip = p_trip and person <> me;
  delete from public.invites where trip = p_trip;
end $$;

-- Leaves everything and erases this phone's anonymous account. A trip with nobody left is erased too.
create function public.forget_me() returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := private.need_user(); mine uuid[];
begin
  select array_agg(trip) into mine from public.members where person = me;
  perform 1 from public.trips where id = any(mine) order by id for update;
  delete from public.members where person = me;
  delete from public.trips t where t.id = any(mine) and not exists (select 1 from public.members m where m.trip = t.id);
  delete from auth.users where id = me;
end $$;

revoke all on all functions in schema private from public, anon, authenticated;
revoke all on function public.create_trip(jsonb), public.save_trip(uuid, bigint, jsonb), public.invite(uuid), public.join_trip(text), public.remove_others(uuid), public.forget_me() from public, anon, authenticated;
grant execute on function public.create_trip(jsonb), public.save_trip(uuid, bigint, jsonb), public.invite(uuid), public.join_trip(text), public.remove_others(uuid), public.forget_me() to authenticated;
