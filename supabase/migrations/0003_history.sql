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
