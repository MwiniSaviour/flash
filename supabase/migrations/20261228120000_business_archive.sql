-- Owner-facing business archive.
--
-- Archiving removes a business from public discovery and owner consoles without
-- deleting the row: orders, tickets, products and settlement history stay put.
-- Events belonging to an archived business are closed atomically in the same
-- transaction, keeping their ticket history resolvable by id.

alter table public.businesses add column if not exists archived_at timestamptz;

comment on column public.businesses.archived_at is
  'When the owner archived the business; null while it is active.';

create index if not exists businesses_owner_active_idx
  on public.businesses (user_id)
  where archived_at is null;

create or replace function public.close_events_for_archived_business()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.archived_at is not null and old.archived_at is null then
    update public.events
       set closed_at = coalesce(closed_at, now()),
           live = false,
           featured = false,
           trending = false
     where business_id = new.id
       and closed_at is null;
  end if;
  return new;
end;
$$;

drop trigger if exists businesses_archive_closes_events on public.businesses;
create trigger businesses_archive_closes_events
  after update of archived_at on public.businesses
  for each row execute function public.close_events_for_archived_business();

-- Archive one or more owned businesses in one transaction. Callers pass the
-- signed-in account explicitly because the service role bypasses RLS; every id
-- must belong to that account or the whole call fails.
create or replace function public.archive_businesses(
  p_business_ids text[],
  p_owner_user_id text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ids text[];
  v_owned integer;
  v_archived text[];
  v_remaining integer;
begin
  if p_owner_user_id is null or btrim(p_owner_user_id) = '' then
    raise exception 'Sign in to manage your business.';
  end if;

  select array_agg(distinct id)
    into v_ids
    from unnest(coalesce(p_business_ids, array[]::text[])) as id
   where id is not null and btrim(id) <> '';

  if coalesce(array_length(v_ids, 1), 0) = 0 then
    raise exception 'Choose a business to delete.';
  end if;

  perform 1
    from public.businesses
   where id = any(v_ids)
     and user_id = p_owner_user_id
     for update;

  select count(*)
    into v_owned
    from public.businesses
   where id = any(v_ids)
     and user_id = p_owner_user_id;

  if v_owned <> array_length(v_ids, 1) then
    raise exception 'That business is not yours to manage.';
  end if;

  with archived as (
    update public.businesses
       set archived_at = now()
     where id = any(v_ids)
       and user_id = p_owner_user_id
       and archived_at is null
    returning id
  )
  select coalesce(array_agg(id order by id), array[]::text[])
    into v_archived
    from archived;

  select count(*)
    into v_remaining
    from public.businesses
   where user_id = p_owner_user_id
     and archived_at is null;

  return jsonb_build_object(
    'archivedIds', to_jsonb(v_archived),
    'remaining', v_remaining
  );
end;
$$;

revoke all on function public.archive_businesses(text[], text) from public, anon, authenticated;
grant execute on function public.archive_businesses(text[], text) to service_role;
