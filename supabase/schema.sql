-- ============================================================
-- Site Diretiva das Ligas — schema Supabase
-- Rode este arquivo inteiro no SQL Editor do seu projeto Supabase
-- (Project > SQL Editor > New query > cole tudo > Run)
-- Idempotente: pode rodar de novo sem quebrar nada.
-- ============================================================

create extension if not exists "pgcrypto";

-- ------------------------------------------------------------
-- PERFIS (1 linha por usuário autenticado, criada via trigger)
-- ------------------------------------------------------------
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null default '',
  email text,
  avatar_url text,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, nome, email, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email,'@',1)),
    new.email,
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Helper usado nas policies (evita recursão de RLS em profiles)
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select coalesce((select is_admin from profiles where id = auth.uid()), false);
$$;

drop policy if exists "profiles_select_all" on profiles;
create policy "profiles_select_all" on profiles for select using (true);

drop policy if exists "profiles_update_self_or_admin" on profiles;
create policy "profiles_update_self_or_admin" on profiles for update
  using (id = auth.uid() or public.is_admin());

alter table profiles enable row level security;

-- ------------------------------------------------------------
-- EVENTOS (calendário — leitura pública, escrita só admin)
-- ------------------------------------------------------------
create table if not exists eventos (
  id uuid primary key default gen_random_uuid(),
  data date not null,
  titulo text not null check (char_length(titulo) <= 200),
  descricao text check (char_length(descricao) <= 1000),
  liga text not null default 'General'
    check (liga in ('LAPA','Pediatria','LAMF','LASM','LAEM','General','Exámenes')),
  hora text not null default '—' check (char_length(hora) <= 20),
  created_by uuid references profiles(id),
  created_at timestamptz not null default now()
);

alter table eventos enable row level security;

drop policy if exists "eventos_select_public" on eventos;
create policy "eventos_select_public" on eventos for select using (true);

drop policy if exists "eventos_write_admin" on eventos;
create policy "eventos_write_admin" on eventos for all
  using (public.is_admin()) with check (public.is_admin());

-- ------------------------------------------------------------
-- DOCUMENTOS (transparência — leitura pública, escrita só admin)
-- ------------------------------------------------------------
create table if not exists documentos (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check (char_length(titulo) <= 200),
  subtitulo text check (char_length(subtitulo) <= 300),
  categoria text not null default 'documento'
    check (categoria in ('modelo','cronograma','identidade','edital','documento')),
  file_path text,
  tipo_arquivo text not null default 'PDF' check (char_length(tipo_arquivo) <= 10),
  tamanho_kb integer check (tamanho_kb is null or tamanho_kb >= 0),
  data_publicacao date not null default current_date,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now()
);

alter table documentos enable row level security;

drop policy if exists "documentos_select_public" on documentos;
create policy "documentos_select_public" on documentos for select using (true);

drop policy if exists "documentos_write_admin" on documentos;
create policy "documentos_write_admin" on documentos for all
  using (public.is_admin()) with check (public.is_admin());

-- ------------------------------------------------------------
-- GALERIA (leitura pública, escrita só admin)
-- ------------------------------------------------------------
create table if not exists galeria (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check (char_length(titulo) <= 200),
  categoria text not null default 'eventos'
    check (categoria in ('eventos','workshops','congressos')),
  image_path text,
  destaque boolean not null default false,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now()
);

alter table galeria enable row level security;

drop policy if exists "galeria_select_public" on galeria;
create policy "galeria_select_public" on galeria for select using (true);

drop policy if exists "galeria_write_admin" on galeria;
create policy "galeria_write_admin" on galeria for all
  using (public.is_admin()) with check (public.is_admin());

-- ------------------------------------------------------------
-- MENSAGENS DE CONTATO (qualquer um insere, só admin lê/gerencia)
-- ------------------------------------------------------------
create table if not exists mensagens_contato (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(nome) between 1 and 150),
  email text not null check (char_length(email) between 3 and 200 and email like '%@%'),
  semestre text check (char_length(semestre) <= 30),
  assunto text check (char_length(assunto) <= 150),
  mensagem text not null check (char_length(mensagem) between 1 and 4000),
  lida boolean not null default false,
  created_at timestamptz not null default now()
);

alter table mensagens_contato enable row level security;

drop policy if exists "mensagens_contato_insert_public" on mensagens_contato;
create policy "mensagens_contato_insert_public" on mensagens_contato for insert
  with check (true);

drop policy if exists "mensagens_contato_select_admin" on mensagens_contato;
create policy "mensagens_contato_select_admin" on mensagens_contato for select
  using (public.is_admin());

drop policy if exists "mensagens_contato_update_admin" on mensagens_contato;
create policy "mensagens_contato_update_admin" on mensagens_contato for update
  using (public.is_admin());

drop policy if exists "mensagens_contato_delete_admin" on mensagens_contato;
create policy "mensagens_contato_delete_admin" on mensagens_contato for delete
  using (public.is_admin());

-- ------------------------------------------------------------
-- STORAGE (buckets públicos pra leitura, upload só admin)
-- ------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('documentos', 'documentos', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('galeria', 'galeria', true)
on conflict (id) do nothing;

drop policy if exists "storage_documentos_select_public" on storage.objects;
create policy "storage_documentos_select_public" on storage.objects for select
  using (bucket_id = 'documentos');

drop policy if exists "storage_documentos_write_admin" on storage.objects;
create policy "storage_documentos_write_admin" on storage.objects for all
  using (bucket_id = 'documentos' and public.is_admin())
  with check (bucket_id = 'documentos' and public.is_admin());

drop policy if exists "storage_galeria_select_public" on storage.objects;
create policy "storage_galeria_select_public" on storage.objects for select
  using (bucket_id = 'galeria');

drop policy if exists "storage_galeria_write_admin" on storage.objects;
create policy "storage_galeria_write_admin" on storage.objects for all
  using (bucket_id = 'galeria' and public.is_admin())
  with check (bucket_id = 'galeria' and public.is_admin());

-- ------------------------------------------------------------
-- PRIMEIRO ADMIN
-- Depois de logar pelo menos uma vez no site com sua conta Google,
-- rode isto trocando o e-mail pelo seu:
--
-- update profiles set is_admin = true where email = 'seu-email@gmail.com';
-- ------------------------------------------------------------
