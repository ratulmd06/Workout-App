-- Each block raises an exception when a rule is broken.
\set ON_ERROR_STOP on
\set a '''aaaaaaaa-0000-4000-8000-000000000001'''
\set b '''bbbbbbbb-0000-4000-8000-000000000002'''

create function pg_temp.must_fail(stmt text, what text) returns void language plpgsql as $$
begin
  begin
    execute stmt;
  exception when others then
    raise notice 'ok  %  [%]', what, sqlerrm;
    return;
  end;
  raise exception 'NOT BLOCKED: %', what;
end $$;
create function pg_temp.must_be(ok boolean, what text) returns void language plpgsql as $$
begin
  if ok is not true then raise exception 'FAILED: %', what; end if;
  raise notice 'ok  %', what;
end $$;
create function pg_temp.log_workout(n int, d date) returns void language sql as $$
  insert into public.workouts (id, title, started_at, finished_at, local_date, updated_at)
  select gen_random_uuid(), 'Push', d + time '17:00', d + time '18:00', d, now()
  from generate_series(1, n)
$$;

insert into auth.users values (:a, '{"display_name":"Alex"}'), (:b, '{"display_name":"Sam"}');
select pg_temp.must_fail($$insert into auth.users values (gen_random_uuid(), '{}')$$, 'a third login');

set role authenticated;

-- Person A logs a workout with a set, and hits the goal of 4 this week.
set request.jwt.claim.sub = :a;
insert into workouts (id, title, started_at, finished_at, local_date, updated_at)
values ('a0000000-0000-4000-8000-000000000001', 'Pull', now(), now(), now()::date, now());
insert into sets (id, workout_id, exercise_id, position, set_type, reps, weight, unit, done_at, updated_at)
values ('a1000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'row', 0, 'WRK', 8, 100, 'lb', now(), now());
select pg_temp.log_workout(3, date_trunc('week', now())::date);
select pg_temp.must_be((select count(*) = 4 from workouts), 'A sees their own 4 workouts');

insert into records (id, kind, day, data, updated_at) values ('setting:body', 'setting', null, '{"value":1}', now());

-- Person B sees and changes nothing of A's.
set request.jwt.claim.sub = :b;
select pg_temp.must_be((select count(*) = 0 from records), 'B sees no food, weight or settings of A');
insert into records (id, kind, data, updated_at) values ('setting:body', 'setting', '{"value":2}', now())
  on conflict (user_id, id) do update set data = excluded.data, updated_at = excluded.updated_at;
select pg_temp.must_be((select count(*) = 1 and max(data ->> 'value') = '2' from records), 'both can have a setting with the same name');
select pg_temp.must_fail($$insert into records (user_id, id, kind, data, updated_at)
  values ('aaaaaaaa-0000-4000-8000-000000000001', 'x', 'food', '{}', now())$$, 'B adding food for A');
select pg_temp.must_fail($$update records set user_id = 'aaaaaaaa-0000-4000-8000-000000000001'$$, 'B handing a row to A');
select pg_temp.must_be((select count(*) = 0 from workouts), 'B sees no workouts of A');
select pg_temp.must_be((select count(*) = 0 from sets), 'B sees no sets of A');
select pg_temp.must_be((select count(*) = 1 from profiles), 'B sees only their own profile');
select pg_temp.must_be((select count(*) = 1 from weekly_goals), 'B sees only their own goal');
with u as (update workouts set title = 'x' where id = 'a0000000-0000-4000-8000-000000000001' returning 1)
select pg_temp.must_be((select count(*) = 0 from u), 'B cannot edit A''s workout');
select pg_temp.must_fail($$insert into workouts (id, title, started_at, finished_at, local_date, updated_at)
  values ('a0000000-0000-4000-8000-000000000001', 'x', now(), now(), now()::date, now())
  on conflict (id) do update set title = excluded.title, updated_at = excluded.updated_at$$, 'B upserting over A''s workout');
select pg_temp.must_fail($$insert into workouts (id, user_id, title, started_at, finished_at, local_date, updated_at)
  values (gen_random_uuid(), 'aaaaaaaa-0000-4000-8000-000000000001', 'x', now(), now(), now()::date, now())$$, 'B logging as A');
select pg_temp.must_fail($$insert into sets (id, workout_id, exercise_id, position, set_type, reps, weight, unit, done_at, updated_at)
  values (gen_random_uuid(), 'a0000000-0000-4000-8000-000000000001', 'row', 1, 'WRK', 8, 100, 'lb', now(), now())$$, 'B adding a set to A''s workout');
select pg_temp.must_fail($$delete from workouts$$, 'hard deletes');
select pg_temp.must_fail($$insert into weekly_goals (user_id, effective_week, goal)
  values ('bbbbbbbb-0000-4000-8000-000000000002', date_trunc('week', now())::date - 28, 1)$$, 'rewriting an old goal');

-- The shared streak shows hit or not, and needs both people.
select pg_temp.must_be((select partner_hit and not me_hit from shared_weeks() where week_start = date_trunc('week', now())::date), 'B sees that A hit the goal');
select pg_temp.must_be((select partner_name() = 'Alex'), 'B sees A''s name');
select pg_temp.log_workout(3, date_trunc('week', now())::date);
select pg_temp.must_be((select not me_hit from shared_weeks() where week_start = date_trunc('week', now())::date), '3 of 4 is not a hit');
select pg_temp.log_workout(1, date_trunc('week', now())::date);
select pg_temp.must_be((select partner_hit and me_hit from shared_weeks() where week_start = date_trunc('week', now())::date), 'both hit after B''s 4th');

set request.jwt.claim.sub = :a;
select pg_temp.must_be((select data ->> 'value' = '1' from records), 'A''s setting is untouched');

-- An older edit arriving late does not overwrite a newer one.
set request.jwt.claim.sub = :a;
update workouts set title = 'late', updated_at = now() - interval '1 hour' where id = 'a0000000-0000-4000-8000-000000000001';
select pg_temp.must_be((select title = 'Pull' from workouts where id = 'a0000000-0000-4000-8000-000000000001'), 'a late older edit is ignored');

-- Old versions: kept on a change or a delete, private, and out of the app's reach.
select pg_temp.must_be((select count(*) = 0 from history), 'an ignored edit leaves no old version');
update workouts set updated_at = now() + interval '1 minute' where id = 'a0000000-0000-4000-8000-000000000001';
select pg_temp.must_be((select count(*) = 0 from history), 'sending the same row again leaves no old version');
update workouts set title = 'Oops', updated_at = now() + interval '2 minutes' where id = 'a0000000-0000-4000-8000-000000000001';
update sets set deleted = true, updated_at = now() + interval '2 minutes' where id = 'a1000000-0000-4000-8000-000000000001';
update records set data = '{"value":9}', updated_at = now() + interval '2 minutes' where id = 'setting:body';
select pg_temp.must_be((select count(*) = 3 from history), 'one old version for each change');
select pg_temp.must_be((select old_row ->> 'title' = 'Pull' from history where source = 'workouts'), 'the old title can be read back');
select pg_temp.must_be((select (old_row ->> 'weight')::numeric = 100 and not (old_row ->> 'deleted')::boolean from history where source = 'sets'), 'a deleted set can be read back');
insert into records (id, kind, data, updated_at) values ('setting:openWorkout', 'setting', '{"value":1}', now());
update records set data = '{"value":2}', updated_at = now() + interval '1 minute' where id = 'setting:openWorkout';
select pg_temp.must_be((select count(*) = 3 from history), 'an open workout leaves no old versions');
select pg_temp.must_fail('delete from history', 'erasing old versions');
select pg_temp.must_fail($$update history set old_row = '{}'$$, 'changing old versions');
select pg_temp.must_fail($$insert into history (user_id, source, row_id, old_row) values ('aaaaaaaa-0000-4000-8000-000000000001', 'sets', 'x', '{}')$$, 'making up old versions');
set request.jwt.claim.sub = :b;
select pg_temp.must_be((select count(*) = 0 from history), 'B sees no old versions of A');
reset role;
delete from auth.users where id = :a;
select pg_temp.must_be((select count(*) >= 7 from history where user_id = :a), 'old versions outlive a deleted account');

-- Signed out: nothing.
set role anon;
set request.jwt.claim.sub = '';
select pg_temp.must_fail('select * from public.workouts', 'reading while signed out');
select pg_temp.must_fail('select * from public.records', 'reading food while signed out');
select pg_temp.must_fail('select * from public.shared_weeks()', 'reading the streak while signed out');
select pg_temp.must_fail('select * from public.history', 'reading old versions while signed out');
