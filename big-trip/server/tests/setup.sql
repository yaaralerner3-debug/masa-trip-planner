-- A small stand-in for what the hosted service gives: its roles, its users table and auth.uid().
create role anon nologin; create role authenticated nologin;
create schema auth; create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth, public to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
-- The service grants everything in public by default. The migration has to take it back.
-- The migration runs as an ordinary owner, not as a superuser, so nothing passes only because of extra power.
create role trip_owner login; grant create on database postgres to trip_owner; grant create, usage on schema public to trip_owner; grant usage on schema auth to trip_owner;
grant references, select, delete on auth.users to trip_owner; grant execute on function auth.uid() to trip_owner; set role trip_owner;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant execute on functions to anon, authenticated;
reset role;
insert into auth.users values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b'), ('00000000-0000-0000-0000-00000000000c');
