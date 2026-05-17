
insert into storage.buckets (id, name, public)
values ('uploads', 'uploads', true)
on conflict (id) do nothing;

drop policy if exists "Public read uploads" on storage.objects;
create policy "Public read uploads"
on storage.objects for select
using (bucket_id = 'uploads');
