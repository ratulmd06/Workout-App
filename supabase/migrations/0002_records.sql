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
