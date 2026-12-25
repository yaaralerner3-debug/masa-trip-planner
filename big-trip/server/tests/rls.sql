\set ON_ERROR_STOP on
create function pg_temp.be(who text) returns void language plpgsql as $$ begin
  perform set_config('request.jwt.claim.sub', case when who = '' then '' else '00000000-0000-0000-0000-00000000000' || who end, false); end $$;
create function pg_temp.ok(name text, good boolean) returns void language plpgsql as $$ begin
  if good is not true then raise exception 'FAILED: %', name; end if; raise notice 'ok %', name; end $$;
create function pg_temp.fails(name text, q text) returns void language plpgsql as $$ begin
  begin execute q; exception when others then raise notice 'ok % (%)', name, sqlerrm; return; end; raise exception 'FAILED, was allowed: %', name; end $$;
create temp table t (k text primary key, id uuid); grant all on t to authenticated, anon;
set role authenticated;

select pg_temp.be('a'); insert into t select 'one', public.create_trip('{"n":1}');
select pg_temp.be('c'); insert into t select 'other', public.create_trip('{"secret":1}');
select pg_temp.be('a');
select pg_temp.ok('sees only my trip', (select count(*) = 1 and min(doc::text) = '{"n": 1}' from public.trips));
select pg_temp.be('b');
select pg_temp.ok('a stranger sees no trip', (select count(*) = 0 from public.trips));
select pg_temp.ok('a stranger sees no members', (select count(*) = 0 from public.members));
select pg_temp.fails('a stranger cannot save', $$select public.save_trip((select id from t where k='one'), 1, '{}')$$);
select pg_temp.fails('a stranger cannot invite', $$select public.invite((select id from t where k='one'))$$);
select pg_temp.fails('a stranger cannot remove others', $$select public.remove_others((select id from t where k='one'))$$);
select pg_temp.fails('cannot add myself directly', $$insert into public.members (trip, person) select id, auth.uid() from t where k='one'$$);
select pg_temp.fails('cannot read invites', 'select * from public.invites');
select pg_temp.fails('cannot call the inner functions', $$select private.need_user()$$);
select pg_temp.ok('a wrong code opens nothing', public.join_trip('WRONGWRONGWR') is null);

select pg_temp.be('a');
select pg_temp.fails('cannot write the table directly', $$update public.trips set doc = '{}'$$);
select pg_temp.fails('cannot delete the table directly', 'delete from public.trips');
reset role; create temp table c (n int, code text); grant all on c to authenticated; set role authenticated;
insert into c select 1, public.invite((select id from t where k='one')); insert into c select 2, public.invite((select id from t where k='one'));
select pg_temp.ok('codes are long and different', (select bool_and(code ~ '^[A-Z2-9]{12}$') and count(distinct code) = 2 from c));
select pg_temp.be('b');
select pg_temp.ok('a replaced code is dead', public.join_trip((select code from c where n=1)) is null);
select pg_temp.ok('the right code joins', public.join_trip((select code from c where n=2)) = (select id from t where k='one'));
select pg_temp.ok('now sees the trip, and only it', (select count(*) = 1 and min(doc::text) = '{"n": 1}' from public.trips));
select pg_temp.ok('saves on the version seen', public.save_trip((select id from t where k='one'), 1, '{"n":2}') = 2);
select pg_temp.be('a');
select pg_temp.ok('an old version does not overwrite', public.save_trip((select id from t where k='one'), 1, '{"n":3}') is null);
select pg_temp.ok('nothing was lost', (select doc = '{"n":2}' and rev = 2 from public.trips));
select pg_temp.be('c');
select pg_temp.ok('a code works once', public.join_trip((select code from c where n=2)) is null);
select pg_temp.fails('member of another trip cannot save here', $$select public.save_trip((select id from t where k='one'), 2, '{}')$$);

reset role; insert into public.invites values (sha256('EXPIREDEXPIR'), (select id from t where k='one'), now() - interval '1 minute'); set role authenticated;
select pg_temp.ok('an expired code is dead', public.join_trip('EXPIREDEXPIR') is null);
select pg_temp.be('a'); select public.remove_others((select id from t where k='one'));
select pg_temp.be('b'); select pg_temp.ok('a removed phone sees nothing', (select count(*) = 0 from public.trips));
select pg_temp.be(''); select pg_temp.fails('nobody signed in cannot create', $$select public.create_trip('{}')$$);
select pg_temp.be('a'); select public.forget_me();
reset role;
select pg_temp.ok('leaving erases the trip, the account and nothing else', (select count(*) = 1 and min(doc::text) = '{"secret": 1}' from public.trips) and (select count(*) = 2 from auth.users));
set role anon; select pg_temp.fails('anon reads nothing', 'select * from public.trips'); select pg_temp.fails('anon calls nothing', $$select public.join_trip('ABCDEFGHJKLM')$$);
reset role;
select pg_temp.ok('row security is on for every table', (select bool_and(relrowsecurity) from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'));
