-- Gymkellu: image storage.
-- exercise-images is a public bucket: anyone who has an exact image address can
-- load it, which lets phones cache the pictures. It only holds generic exercise
-- pictures. avatars is private: photos of people need a signed-in member.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('exercise-images', 'exercise-images', true, 5242880, array['image/jpeg']),
  ('avatars', 'avatars', false, 2097152, array['image/jpeg'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "members list exercise images" on storage.objects for select to authenticated
  using (bucket_id = 'exercise-images' and (select public.is_member()));
create policy "admin uploads exercise images" on storage.objects for insert to authenticated
  with check (bucket_id = 'exercise-images' and (select public.is_admin()));
create policy "admin replaces exercise images" on storage.objects for update to authenticated
  using (bucket_id = 'exercise-images' and (select public.is_admin()))
  with check (bucket_id = 'exercise-images' and (select public.is_admin()));
create policy "admin deletes exercise images" on storage.objects for delete to authenticated
  using (bucket_id = 'exercise-images' and (select public.is_admin()));

-- Avatars live at <user id>/<file>.jpg.
create policy "group reads avatars" on storage.objects for select to authenticated
  using (
    bucket_id = 'avatars'
    and (select public.is_member())
    and exists (
      select 1 from public.profiles p where p.id::text = (storage.foldername(name))[1]
    )
  );
create policy "upload own avatar" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'avatars' and (select public.is_member())
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "delete own avatar" on storage.objects for delete to authenticated
  using (
    bucket_id = 'avatars' and (select public.is_member())
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
