-- Built from supabase/migrations by build-setup.sh. All of it applies, or none of it.
begin;
-- Two private accounts, their training logs, and one shared streak.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  unit text not null default 'lb' check (unit in ('lb', 'kg')),
  created_at timestamptz not null default now()
);

-- The weekly goal is versioned so that changing it never rewrites past weeks.
create table public.weekly_goals (
  user_id uuid not null references public.profiles (id) on delete cascade,
  effective_week date not null check (extract(isodow from effective_week) = 1),
  goal int not null check (goal between 1 and 7),
  primary key (user_id, effective_week)
);

create table public.workouts (
  id uuid primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  program_id text,
  day_id text,
  started_at timestamptz not null,
  finished_at timestamptz not null,
  -- The calendar day where the person trained, taken from their phone.
  local_date date not null,
  deleted boolean not null default false,
  updated_at timestamptz not null,
  synced_at timestamptz not null default now(),
  unique (id, user_id),
  check (finished_at >= started_at),
  check (local_date between (started_at at time zone 'UTC')::date - 1
                        and (finished_at at time zone 'UTC')::date + 1)
);

create table public.sets (
  id uuid primary key,
  workout_id uuid not null,
  user_id uuid not null default auth.uid(),
  exercise_id text not null,
  position int not null check (position >= 0),
  set_type text not null,
  reps int not null check (reps between 0 and 1000),
  weight numeric(7, 2) not null check (weight between 0 and 5000),
  unit text not null check (unit in ('lb', 'kg')),
  done_at timestamptz not null,
  deleted boolean not null default false,
  updated_at timestamptz not null,
  synced_at timestamptz not null default now(),
  -- The pair stops anyone from adding a set to the other person's workout.
  foreign key (workout_id, user_id) references public.workouts (id, user_id) on delete cascade
);

create index workouts_sync on public.workouts (user_id, synced_at);
create index sets_sync on public.sets (user_id, synced_at);
create index sets_workout on public.sets (workout_id);

-- Last write wins, judged by when the edit was made on the phone.
create function public.keep_newest() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    return null;
  end if;
  new.synced_at := clock_timestamp();
  return new;
end $$;

create trigger workouts_keep_newest before insert or update on public.workouts
  for each row execute function public.keep_newest();
create trigger sets_keep_newest before insert or update on public.sets
  for each row execute function public.keep_newest();

-- Only two logins can ever exist.
create function public.on_new_login() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(4201);
  if (select count(*) from public.profiles) >= 2 then
    raise exception 'This app already has its two accounts';
  end if;
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), 'Lifter'), 40));
  insert into public.weekly_goals (user_id, effective_week, goal)
  values (new.id, date_trunc('week', now())::date - 7, 4);
  return new;
end $$;

create trigger on_new_login after insert on auth.users
  for each row execute function public.on_new_login();

-- Privacy: every row is visible to its owner alone.
alter table public.profiles enable row level security;
alter table public.weekly_goals enable row level security;
alter table public.workouts enable row level security;
alter table public.sets enable row level security;

revoke all on public.profiles, public.weekly_goals, public.workouts, public.sets from anon, authenticated;
grant select, update (display_name, unit) on public.profiles to authenticated;
grant select, insert, update on public.weekly_goals to authenticated;
grant select, insert, update on public.workouts, public.sets to authenticated;

create policy own_select on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy own_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy own_select on public.weekly_goals for select to authenticated
  using (user_id = (select auth.uid()));
-- A goal can change from last week on (time zones), never further back.
create policy own_insert on public.weekly_goals for insert to authenticated
  with check (user_id = (select auth.uid()) and effective_week >= date_trunc('week', now())::date - 7);
create policy own_update on public.weekly_goals for update to authenticated
  using (user_id = (select auth.uid()) and effective_week >= date_trunc('week', now())::date - 7)
  with check (user_id = (select auth.uid()) and effective_week >= date_trunc('week', now())::date - 7);

create policy own_rows on public.workouts for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_rows on public.sets for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- The only door between the two accounts: hit or not, week by week.
create function public.shared_weeks()
returns table (week_start date, me_hit boolean, partner_hit boolean)
language sql stable security definer set search_path = '' as $$
  with people as (
    select id, id = auth.uid() as is_me from public.profiles
  ),
  weeks as (
    select w::date as week_start
    from generate_series(
      (select date_trunc('week', max(created_at)) from public.profiles),
      date_trunc('week', now() + interval '14 hours'),
      interval '7 days') w
    where auth.uid() in (select id from people)
  ),
  hits as (
    select k.week_start, p.is_me,
      (select count(*) from public.workouts x
        where x.user_id = p.id and not x.deleted
          and x.local_date >= k.week_start and x.local_date < k.week_start + 7)
      >= coalesce((select g.goal from public.weekly_goals g
        where g.user_id = p.id and g.effective_week <= k.week_start
        order by g.effective_week desc limit 1), 4) as hit
    from weeks k cross join people p
  )
  select h.week_start,
         coalesce(bool_or(h.hit) filter (where h.is_me), false),
         coalesce(bool_or(h.hit) filter (where not h.is_me), false)
  from hits h group by h.week_start order by h.week_start
$$;

create function public.partner_name() returns text
language sql stable security definer set search_path = '' as $$
  select display_name from public.profiles
  where id <> auth.uid() and auth.uid() in (select id from public.profiles)
  limit 1
$$;

revoke execute on function public.shared_weeks(), public.partner_name(),
  public.on_new_login(), public.keep_newest() from public, anon, authenticated;
grant execute on function public.shared_weeks(), public.partner_name() to authenticated;
-- Everything besides training sets: weigh-ins, food, own workouts, own
-- exercises, calendar entries and settings. Private like the rest.

create table public.records (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  id text not null check (char_length(id) between 1 and 80),
  kind text not null check (kind in ('weigh', 'food', 'savedFood', 'routine', 'exercise', 'planned', 'setting')),
  day date,
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) < 50000),
  deleted boolean not null default false,
  updated_at timestamptz not null,
  synced_at timestamptz not null default now(),
  primary key (user_id, id)
);
create index records_sync on public.records (user_id, synced_at);

create trigger records_keep_newest before insert or update on public.records
  for each row execute function public.keep_newest();

alter table public.records enable row level security;
revoke all on public.records from anon, authenticated;
grant select, insert, update on public.records to authenticated;
create policy own_rows on public.records for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Notes on an exercise, kept with the set they were written on.
alter table public.sets add column note text not null default '' check (char_length(note) <= 500);
-- Old versions: whenever a saved row changes or is deleted, the version before it is kept here.
-- The app can only read its own; nobody signed in to the app can change or remove one.

create table public.history (
  id bigint generated always as identity primary key,
  -- No link to the profile, so old versions outlive even an account deleted by mistake.
  user_id uuid not null,
  source text not null check (source in ('workouts', 'sets', 'records')),
  row_id text not null,
  old_row jsonb not null,
  replaced_at timestamptz not null default now()
);
create index history_lookup on public.history (user_id, source, row_id, id);

alter table public.history enable row level security;
revoke all on public.history from public, anon, authenticated;
grant select on public.history to authenticated;
create policy own_select on public.history for select to authenticated
  using (user_id = (select auth.uid()));

create function public.keep_old_version() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- A row that is only sent again hasn't changed.
  if tg_op = 'UPDATE' and to_jsonb(new) - 'updated_at' - 'synced_at' = to_jsonb(old) - 'updated_at' - 'synced_at' then
    return null;
  end if;
  begin
    insert into public.history (user_id, source, row_id, old_row)
    values (old.user_id, tg_table_name, old.id::text, to_jsonb(old));
  exception when others then
    -- Saving today's workout matters more than keeping the version before it.
    raise warning 'No old version kept: %', sqlerrm;
  end;
  return null;
end $$;
revoke execute on function public.keep_old_version() from public, anon, authenticated;

create trigger workouts_history after update or delete on public.workouts
  for each row execute function public.keep_old_version();
create trigger sets_history after update or delete on public.sets
  for each row execute function public.keep_old_version();
-- The copy of an open workout changes every few seconds, and its sets are saved when it is finished.
create trigger records_history after update or delete on public.records
  for each row when (old.id <> 'setting:openWorkout') execute function public.keep_old_version();
commit;
