-- PUTHAGAM publishing preview bucket.
-- Run this once in the Supabase SQL Editor before deploying the updated Edge Function.
-- The full manuscript stays in the existing private publishing-pdfs bucket.
-- Only the generated first-five-page sample is placed in this public bucket.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'publishing-previews',
  'publishing-previews',
  true,
  20971520,
  array['application/pdf']::text[]
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- Public read is limited to the sample-preview bucket.
-- Uploads are performed by the authenticated Edge Function using the service role.
drop policy if exists "Public can view PUTHAGAM sample previews" on storage.objects;
create policy "Public can view PUTHAGAM sample previews"
on storage.objects
for select
to public
using (bucket_id = 'publishing-previews');
