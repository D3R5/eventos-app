begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
    'event-photos', 'event-photos', false, 5242880,
    array['image/jpeg', 'image/png', 'image/webp']
);

create policy event_photos_insert_own on storage.objects for insert to authenticated
with check (
    bucket_id = 'event-photos'
    and owner_id = (select auth.uid())::text
    and name ~ (
        '^' || (select auth.uid())::text ||
        '/[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}[.](jpg|jpeg|png|webp)$'
    )
    and exists (select 1 from public.profiles where id = (select auth.uid()))
);

create policy event_photos_select_own_or_linked on storage.objects for select to authenticated
using (
    bucket_id = 'event-photos'
    and exists (select 1 from public.profiles where id = (select auth.uid()))
    and (
        owner_id = (select auth.uid())::text
        or exists (
            select 1
            from public.events as e
            where e.photo_path = objects.name and e.owner_id::text = objects.owner_id
        )
    )
);

-- El cliente crea rutas nuevas. Para borrar una foto, primero la desvincula.
create policy event_photos_delete_own_unlinked on storage.objects for delete to authenticated
using (
    bucket_id = 'event-photos'
    and owner_id = (select auth.uid())::text
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (select 1 from public.profiles where id = (select auth.uid()))
    and not exists (select 1 from public.events as e where e.photo_path = objects.name)
);

create function app_private.check_event_photo()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    if tg_op = 'UPDATE' then
        if new.photo_path is not distinct from old.photo_path then
            return new;
        end if;
    end if;

    if new.photo_path is not null and not exists (
        select 1
        from storage.objects
        where bucket_id = 'event-photos'
          and name = new.photo_path
          and owner_id = new.owner_id::text
    ) then
        raise exception 'La foto debe existir en el bucket y pertenecer al propietario.'
            using errcode = '23503';
    end if;
    return new;
end;
$$;

revoke all on function app_private.check_event_photo() from public, anon, authenticated;

create trigger events_check_photo
before insert or update of photo_path on public.events
for each row execute function app_private.check_event_photo();

commit;
