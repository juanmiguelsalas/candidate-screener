-- ============================================================
-- Esquema: Clasificador/Screener de CVs (multiusuario)
-- Ejecutar en el SQL Editor de tu proyecto Supabase
-- ============================================================

-- ---------- Candidatos (un registro por CV subido) ----------
create table if not exists documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  file_name text not null,
  storage_path text not null,
  thumbnail_path text, -- imagen de la primera página del PDF (para la tarjeta)
  status text not null default 'pending', -- pending | processing | done | error
  campos jsonb default '{}'::jsonb, -- nombre, email, telefono, anios_experiencia, nivel_educativo, habilidades, resumen
  seleccionado boolean not null default false, -- marcado manualmente por un humano
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists documents_user_id_idx on documents(user_id);

create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists documents_set_updated_at on documents;
create trigger documents_set_updated_at
  before update on documents
  for each row execute function set_updated_at();

alter table documents enable row level security;

drop policy if exists "usuarios ven sus documentos" on documents;
create policy "usuarios ven sus documentos" on documents for select using (auth.uid() = user_id);
drop policy if exists "usuarios insertan sus documentos" on documents;
create policy "usuarios insertan sus documentos" on documents for insert with check (auth.uid() = user_id);
drop policy if exists "usuarios actualizan sus documentos" on documents;
create policy "usuarios actualizan sus documentos" on documents for update using (auth.uid() = user_id);
drop policy if exists "usuarios borran sus documentos" on documents;
create policy "usuarios borran sus documentos" on documents for delete using (auth.uid() = user_id);

-- ---------- Perfiles de vacante ----------
create table if not exists job_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  titulo text not null,
  requisitos text not null, -- descripción libre: skills, experiencia mínima, etc.
  created_at timestamptz not null default now()
);

alter table job_profiles enable row level security;

drop policy if exists "usuarios ven sus vacantes" on job_profiles;
create policy "usuarios ven sus vacantes" on job_profiles for select using (auth.uid() = user_id);
drop policy if exists "usuarios crean sus vacantes" on job_profiles;
create policy "usuarios crean sus vacantes" on job_profiles for insert with check (auth.uid() = user_id);
drop policy if exists "usuarios borran sus vacantes" on job_profiles;
create policy "usuarios borran sus vacantes" on job_profiles for delete using (auth.uid() = user_id);
drop policy if exists "usuarios actualizan sus vacantes" on job_profiles;
create policy "usuarios actualizan sus vacantes" on job_profiles for update using (auth.uid() = user_id);

-- ---------- Puntajes: candidato x vacante ----------
create table if not exists candidate_scores (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  candidate_id uuid not null references documents(id) on delete cascade,
  job_profile_id uuid not null references job_profiles(id) on delete cascade,
  puntaje int check (puntaje >= 0 and puntaje <= 100),
  fortalezas text,
  alertas text,
  justificacion text,
  status text not null default 'pending', -- pending | processing | done | error
  error_message text,
  created_at timestamptz not null default now(),
  unique (candidate_id, job_profile_id)
);

create index if not exists candidate_scores_user_job_idx
  on candidate_scores(user_id, job_profile_id);

alter table candidate_scores enable row level security;

drop policy if exists "usuarios ven sus puntajes" on candidate_scores;
create policy "usuarios ven sus puntajes" on candidate_scores for select using (auth.uid() = user_id);
drop policy if exists "usuarios crean sus puntajes" on candidate_scores;
create policy "usuarios crean sus puntajes" on candidate_scores for insert with check (auth.uid() = user_id);
drop policy if exists "usuarios actualizan sus puntajes" on candidate_scores;
create policy "usuarios actualizan sus puntajes" on candidate_scores for update using (auth.uid() = user_id);
drop policy if exists "usuarios borran sus puntajes" on candidate_scores;
create policy "usuarios borran sus puntajes" on candidate_scores for delete using (auth.uid() = user_id);

-- ============================================================
-- Storage: bucket privado para los CVs originales
-- ============================================================
insert into storage.buckets (id, name, public)
values ('pdfs', 'pdfs', false)
on conflict (id) do nothing;

drop policy if exists "usuarios suben a su carpeta" on storage.objects;
create policy "usuarios suben a su carpeta" on storage.objects for insert
  with check (bucket_id = 'pdfs' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "usuarios leen su carpeta" on storage.objects;
create policy "usuarios leen su carpeta" on storage.objects for select
  using (bucket_id = 'pdfs' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "usuarios borran su carpeta" on storage.objects;
create policy "usuarios borran su carpeta" on storage.objects for delete
  using (bucket_id = 'pdfs' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "usuarios actualizan su carpeta" on storage.objects;
create policy "usuarios actualizan su carpeta" on storage.objects for update
  using (bucket_id = 'pdfs' and (storage.foldername(name))[1] = auth.uid()::text);

-- ============================================================
-- Migración: si ya tenías el proyecto creado antes de esta versión,
-- corre solo esto para agregar las columnas nuevas sin perder datos.
-- ============================================================
-- alter table documents add column if not exists thumbnail_path text;
-- alter table documents add column if not exists seleccionado boolean not null default false;
-- alter table documents add column if not exists stage text not null default 'new';

-- ---------- Pipeline stage on documents ----------
-- Possible values: new | reviewed | phone_screen | interview | offer | hired | rejected
alter table documents add column if not exists stage text not null default 'new';

-- ---------- Notas por candidato ----------
create table if not exists candidate_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  candidate_id uuid not null references documents(id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now()
);

create index if not exists candidate_notes_candidate_idx
  on candidate_notes(candidate_id);

alter table candidate_notes enable row level security;

drop policy if exists "users see own notes" on candidate_notes;
create policy "users see own notes" on candidate_notes for select using (auth.uid() = user_id);
drop policy if exists "users insert own notes" on candidate_notes;
create policy "users insert own notes" on candidate_notes for insert with check (auth.uid() = user_id);
drop policy if exists "users delete own notes" on candidate_notes;
create policy "users delete own notes" on candidate_notes for delete using (auth.uid() = user_id);

-- ============================================================
-- Optimizations for RLS checks & Realtime
-- ============================================================
create index if not exists job_profiles_user_id_idx on job_profiles(user_id);
create index if not exists candidate_notes_user_id_idx on candidate_notes(user_id);

alter table documents replica identity full;
alter table candidate_scores replica identity full;
