begin;

create schema if not exists app_private;
revoke all on schema app_private from public, anon, authenticated;

create table public.profiles (
    id uuid primary key references auth.users (id) on delete cascade,
    display_name text not null check (display_name ~ '[^[:space:]]'),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table public.events (
    id uuid primary key default gen_random_uuid(),
    owner_id uuid not null default auth.uid()
        references public.profiles (id) on delete cascade,
    title text not null check (title ~ '[^[:space:]]'),
    description text not null check (description ~ '[^[:space:]]'),
    category text not null check (category ~ '[^[:space:]]'),
    location text not null check (location ~ '[^[:space:]]'),
    latitude double precision,
    longitude double precision,
    starts_at timestamptz not null,
    ends_at timestamptz,
    photo_path text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint events_valid_date_range check (
        isfinite(starts_at)
        and (ends_at is null or (isfinite(ends_at) and ends_at > starts_at))
    ),
    constraint events_valid_coordinates check (
        (latitude is null and longitude is null)
        or (latitude is not null and longitude is not null
            and latitude between -90 and 90 and longitude between -180 and 180)
    ),
    constraint events_photo_owner_path check (
        photo_path is null or photo_path ~ (
            '^' || owner_id::text ||
            '/[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}[.](jpg|jpeg|png|webp)$'
        )
    )
);

create table public.event_attendees (
    event_id uuid not null references public.events (id) on delete cascade,
    user_id uuid not null default auth.uid()
        references public.profiles (id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (event_id, user_id)
);

create index events_starts_at_id_idx on public.events (starts_at, id);
create index events_owner_starts_at_id_idx on public.events (owner_id, starts_at, id);
create index events_category_starts_at_id_idx on public.events (lower(category), starts_at, id);
create index events_photo_path_idx on public.events (photo_path) where photo_path is not null;
create index event_attendees_user_event_idx on public.event_attendees (user_id, event_id);

create function app_private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    new.updated_at := statement_timestamp();
    return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function app_private.set_updated_at();

create trigger events_set_updated_at
before update on public.events
for each row execute function app_private.set_updated_at();

create function app_private.create_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    if not new.is_anonymous then
        insert into public.profiles (id, display_name)
        values (
            new.id,
            coalesce(
                nullif(regexp_replace(new.raw_user_meta_data ->> 'display_name',
                    '^[[:space:]]+|[[:space:]]+$', '', 'g'), ''),
                'Usuario'
            )
        );
    end if;
    return new;
end;
$$;

create trigger eventos_create_profile
after insert on auth.users
for each row execute function app_private.create_profile();

insert into public.profiles (id, display_name)
select id, coalesce(
    nullif(regexp_replace(raw_user_meta_data ->> 'display_name',
        '^[[:space:]]+|[[:space:]]+$', '', 'g'), ''),
    'Usuario'
)
from auth.users
where not is_anonymous;

revoke all on all functions in schema app_private from public, anon, authenticated;

alter table public.profiles enable row level security;
alter table public.events enable row level security;
alter table public.event_attendees enable row level security;

revoke all on public.profiles, public.events, public.event_attendees
from public, anon, authenticated;

grant select on public.profiles, public.events, public.event_attendees to authenticated;
grant update (display_name) on public.profiles to authenticated;
grant insert (owner_id, title, description, category, location, latitude, longitude,
    starts_at, ends_at, photo_path) on public.events to authenticated;
grant update (title, description, category, location, latitude, longitude,
    starts_at, ends_at, photo_path) on public.events to authenticated;
grant insert (event_id, user_id) on public.event_attendees to authenticated;
grant delete on public.events, public.event_attendees to authenticated;

create policy profiles_select_own on public.profiles for select to authenticated
using (id = (select auth.uid()));

create policy profiles_update_own on public.profiles for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

create policy events_select_registered on public.events for select to authenticated
using (exists (select 1 from public.profiles where id = (select auth.uid())));

create policy events_insert_own on public.events for insert to authenticated
with check (
    owner_id = (select auth.uid())
    and exists (select 1 from public.profiles where id = (select auth.uid()))
);

create policy events_update_own on public.events for update to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

create policy events_delete_own on public.events for delete to authenticated
using (owner_id = (select auth.uid()));

create policy event_attendees_select_own on public.event_attendees for select to authenticated
using (user_id = (select auth.uid()));

create policy event_attendees_insert_own on public.event_attendees for insert to authenticated
with check (user_id = (select auth.uid()));

create policy event_attendees_delete_own on public.event_attendees for delete to authenticated
using (user_id = (select auth.uid()));

-- Las filas de asistencia son privadas. La API devuelve sus agregados por lote.
create function public.event_attendance_summary(event_ids uuid[])
returns table (event_id uuid, attendee_count bigint, is_attending boolean)
language sql
stable
security definer
set search_path = ''
as $$
    select e.id, count(a.user_id),
        coalesce(bool_or(a.user_id = (select auth.uid())), false)
    from public.events as e
    left join public.event_attendees as a on a.event_id = e.id
    where e.id = any (event_ids)
      and exists (select 1 from public.profiles where id = (select auth.uid()))
    group by e.id;
$$;

revoke all on function public.event_attendance_summary(uuid[]) from public, anon, authenticated;
grant execute on function public.event_attendance_summary(uuid[]) to authenticated;

commit;
