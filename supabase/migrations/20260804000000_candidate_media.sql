-- ============================================================
-- Esquema: Multimedia de Candidatos (Fotos y Videos)
-- ============================================================

create table if not exists candidate_media (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null references documents(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  file_name text not null,
  storage_path text not null,
  media_type text not null check (media_type in ('photo', 'video')),
  mime_type text not null,
  file_size bigint default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists candidate_media_candidate_id_idx on candidate_media(candidate_id);
create index if not exists candidate_media_user_id_idx on candidate_media(user_id);

-- Trigger para updated_at
drop trigger if exists candidate_media_set_updated_at on candidate_media;
create trigger candidate_media_set_updated_at
  before update on candidate_media
  for each row execute function set_updated_at();

-- RLS Policies
alter table candidate_media enable row level security;

drop policy if exists "usuarios ven multimedia de sus candidatos" on candidate_media;
create policy "usuarios ven multimedia de sus candidatos" on candidate_media
  for select using (auth.uid() = user_id);

drop policy if exists "usuarios insertan multimedia en sus candidatos" on candidate_media;
create policy "usuarios insertan multimedia en sus candidatos" on candidate_media
  for insert with check (auth.uid() = user_id);

drop policy if exists "usuarios eliminan multimedia de sus candidatos" on candidate_media;
create policy "usuarios eliminan multimedia de sus candidatos" on candidate_media
  for delete using (auth.uid() = user_id);

-- Storage configuration policy for candidate-media folder in storage
-- Ensure users can select/insert/delete files under candidate_media/
insert into storage.buckets (id, name, public)
values ('candidate-media', 'candidate-media', false)
on conflict (id) do nothing;

drop policy if exists "usuarios leen sus archivos de candidate-media" on storage.objects;
create policy "usuarios leen sus archivos de candidate-media" on storage.objects
  for select using (bucket_id = 'candidate-media' and auth.uid()::text = (storage.foldername(name))[1]);

drop policy if exists "usuarios suben sus archivos a candidate-media" on storage.objects;
create policy "usuarios suben sus archivos a candidate-media" on storage.objects
  for insert with check (bucket_id = 'candidate-media' and auth.uid()::text = (storage.foldername(name))[1]);

drop policy if exists "usuarios eliminan sus archivos de candidate-media" on storage.objects;
create policy "usuarios eliminan sus archivos de candidate-media" on storage.objects
  for delete using (bucket_id = 'candidate-media' and auth.uid()::text = (storage.foldername(name))[1]);
