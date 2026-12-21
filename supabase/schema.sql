-- ============================================================
-- BOGNA NI KARAMA · Esquema Supabase para el dossier chauffeur
-- Ejecutar en Supabase → SQL Editor cuando se conecte la base.
-- ============================================================

create table if not exists public.chauffeurs (
  id              text primary key,
  numero_dossier  text unique,
  nom             text not null,          -- prénoms + nom (visible)
  prenoms         text,
  nom_famille     text,
  tel             text not null,
  nina            text,                   -- privado
  zone            text,
  experience      int default 0,
  moto            text,
  moto_id         text,
  annee_moto      text,
  immat           text,
  dossier         boolean default false,  -- dossier de séparation instalado
  pose_zone       text,
  pose_creneau    text,
  statut          text default 'en_attente', -- en_attente | equipement | valide | refuse | suspendu
  note            numeric default 5.0,
  courses         int default 0,
  photos          jsonb default '{}'::jsonb, -- rutas en el bucket privado
  photo_url       text,                   -- foto pública del chauffeur (al validar)
  created_at      timestamptz default now()
);

alter table public.chauffeurs enable row level security;

-- Cualquiera puede depositar un dossier (estado en_attente).
create policy "deposer un dossier" on public.chauffeurs
  for insert to anon with check (statut = 'en_attente');

-- El público solo ve los chauffeurs validados.
-- (Las columnas privadas nina/photos se ocultan mejor con una vista; ver abajo.)
create policy "voir les chauffeurs valides" on public.chauffeurs
  for select to anon using (statut = 'valide');

create or replace view public.chauffeurs_publics as
  select id, nom, zone, moto, immat, dossier, statut, note, courses, photo_url
  from public.chauffeurs where statut = 'valide';

-- Seguimiento: devuelve solo el estado si número + teléfono coinciden.
create or replace function public.suivre_dossier(p_numero text, p_tel text)
returns table (numero_dossier text, nom text, statut text, moto text, created_at timestamptz)
language sql security definer set search_path = public as $$
  select numero_dossier, nom, statut, moto, created_at
  from chauffeurs
  where numero_dossier = upper(p_numero)
    and right(regexp_replace(tel, '\D', '', 'g'), 8) = right(regexp_replace(p_tel, '\D', '', 'g'), 8);
$$;
grant execute on function public.suivre_dossier(text, text) to anon;

-- Bucket privado para las fotos del dossier.
insert into storage.buckets (id, name, public)
values ('dossiers-chauffeurs', 'dossiers-chauffeurs', false)
on conflict (id) do nothing;

-- La app puede subir fotos, pero nadie anónimo puede leerlas.
create policy "upload photos dossier" on storage.objects
  for insert to anon with check (bucket_id = 'dossiers-chauffeurs');
