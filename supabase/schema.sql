-- STYLE — Personal Menswear Wardrobe Schema
-- Run this in your Supabase SQL Editor.

create extension if not exists "pgcrypto";

create table if not exists public.wardrobe_items (
  id uuid primary key default gen_random_uuid(),
  image_url text,
  name text not null,
  category text not null check (category in ('top', 'bottom', 'outerwear', 'footwear', 'accessory')),
  colors text[] not null default '{}',
  warmth_score int not null default 2 check (warmth_score between 1 and 5),
  formality text not null default 'casual' check (formality in ('casual', 'smart_casual', 'formal', 'gym', 'lounge')),
  status text not null default 'clean' check (status in ('clean', 'laundry', 'packed')),
  wear_count int not null default 0,
  last_worn date,
  created_at timestamptz not null default now()
);

create table if not exists public.outfits (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  occasion text not null,
  weather_note text,
  item_ids uuid[] not null default '{}',
  ai_reasoning text,
  is_favorite boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.wear_logs (
  id uuid primary key default gen_random_uuid(),
  outfit_id uuid references public.outfits(id) on delete set null,
  item_ids uuid[] not null default '{}',
  worn_date date not null default current_date
);

-- Helpful indexes for filtering clean items and wear history
create index if not exists idx_wardrobe_items_status on public.wardrobe_items (status);
create index if not exists idx_wardrobe_items_category on public.wardrobe_items (category);
create index if not exists idx_wardrobe_items_last_worn on public.wardrobe_items (last_worn desc);
create index if not exists idx_wear_logs_worn_date on public.wear_logs (worn_date desc);

-- Storage bucket for garment photos
insert into storage.buckets (id, name, public)
values ('wardrobe', 'wardrobe', true)
on conflict (id) do nothing;

-- Personal single-user open policies (adjust if adding multi-user auth later)
alter table public.wardrobe_items enable row level security;
alter table public.outfits enable row level security;
alter table public.wear_logs enable row level security;

create policy "Allow all wardrobe_items access" on public.wardrobe_items
  for all using (true) with check (true);

create policy "Allow all outfits access" on public.outfits
  for all using (true) with check (true);

create policy "Allow all wear_logs access" on public.wear_logs
  for all using (true) with check (true);

create policy "Public read wardrobe bucket" on storage.objects
  for select using (bucket_id = 'wardrobe');

create policy "Public upload wardrobe bucket" on storage.objects
  for insert with check (bucket_id = 'wardrobe');

create policy "Public update wardrobe bucket" on storage.objects
  for update using (bucket_id = 'wardrobe');
