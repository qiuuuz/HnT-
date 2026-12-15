-- ============================================================
-- HnT Multi-Couple Space & Developer Panel — Supabase Schema
-- Copy-paste seluruh file ini ke Supabase SQL Editor lalu Run
-- ============================================================

-- 1. Ruang Pasangan (setiap pasangan punya ruang terisolasi)
create table if not exists public.couple_spaces (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Ruang Kita',
  start_date timestamptz not null default now(),
  status text not null default 'active' check (status in ('active', 'suspended')),
  created_at timestamptz not null default now()
);

-- 2. Akun Google yang Disetujui Developer + PIN (di-hash scrypt oleh user sendiri) + Maskot per User
create table if not exists public.couple_users (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.couple_spaces(id) on delete cascade,
  email text unique not null,
  display_name text not null default '',
  partner_slot text not null check (partner_slot in ('partner_a', 'partner_b')),
  mascot_preset text not null default 'him' check (mascot_preset in ('him', 'her', 'custom')),
  custom_mascot_path text,
  pin_hash text, -- NULL sampai user membuat PIN sendiri (scrypt hash, developer tidak bisa baca!)
  status text not null default 'approved' check (status in ('approved', 'suspended')),
  created_at timestamptz not null default now(),
  unique (space_id, partner_slot)
);

-- 3. Antrean Pendaftaran Pasangan Baru (Partner 1 daftar -> dapat pair_hash -> Partner 2 redeem)
create table if not exists public.access_requests (
  id uuid primary key default gen_random_uuid(),
  pair_hash text unique not null,
  requester_email text not null,
  partner_email text,
  reference_photo_path text not null,
  partner_photo_path text,
  payment_proof_path text not null,
  pair_redeemed_at timestamptz,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  dev_note text not null default '',
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

-- 4. Log Aktivitas Website (Metadata Privasi-Aman — TANPA isi catatan, foto pribadi, atau PIN)
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  space_id uuid references public.couple_spaces(id) on delete set null,
  actor_email text not null default 'system',
  event_type text not null,
  summary text not null,
  created_at timestamptz not null default now()
);

-- 5. Tabel Catatan Berdua (terisolasi per space_id)
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  space_id uuid references public.couple_spaces(id) on delete cascade,
  author_key text not null check (author_key in ('partner_a', 'partner_b')),
  title text not null default '',
  content text not null,
  mood text not null default '01-happy',
  color_variant text not null default 'cream' check (color_variant in ('lily', 'cream', 'sage', 'blush')),
  is_pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6. Tabel Folder Kategori Galeri
create table if not exists public.folders (
  id uuid primary key default gen_random_uuid(),
  space_id uuid references public.couple_spaces(id) on delete cascade,
  name text not null,
  created_by text not null check (created_by in ('partner_a', 'partner_b')),
  delete_requested_by text check (delete_requested_by in ('partner_a', 'partner_b')),
  delete_requested_at timestamptz,
  created_at timestamptz not null default now()
);

-- 7. Tabel Foto Galeri
create table if not exists public.photos (
  id uuid primary key default gen_random_uuid(),
  space_id uuid references public.couple_spaces(id) on delete cascade,
  folder_id uuid references public.folders(id) on delete cascade,
  storage_path text not null,
  caption text not null default '',
  taken_at date,
  uploaded_by text not null check (uploaded_by in ('partner_a', 'partner_b')),
  delete_requested_by text check (delete_requested_by in ('partner_a', 'partner_b')),
  delete_requested_at timestamptz,
  created_at timestamptz not null default now()
);

-- 8. Rate-Limit Login PIN
create table if not exists public.login_attempts (
  ip_hash text primary key,
  failed_count integer not null default 0,
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);

-- 9. Web Push Notification Subscriptions
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  space_id uuid references public.couple_spaces(id) on delete cascade,
  partner_key text not null check (partner_key in ('partner_a', 'partner_b')),
  endpoint text unique not null,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

-- 10. Riwayat Sinyal Kangen / Emoji
create table if not exists public.pings (
  id uuid primary key default gen_random_uuid(),
  space_id uuid references public.couple_spaces(id) on delete cascade,
  sender_key text not null check (sender_key in ('partner_a', 'partner_b')),
  emoji text not null,
  label text not null,
  expression text not null default '03-kangen',
  created_at timestamptz not null default now()
);

-- 11. Avatar Wardrobe & Milestone Shop per Pasangan
create table if not exists public.partner_wardrobes (
  partner_key text primary key check (partner_key in ('partner_a', 'partner_b')),
  avatar_mode text not null default 'original' check (avatar_mode in ('original', 'wardrobe')),
  equipped jsonb not null default '{}'::jsonb,
  owned_items text[] not null default '{}',
  coins integer not null default 150,
  last_daily_claim date,
  updated_at timestamptz not null default now()
);

-- Indexes
create index if not exists idx_couple_users_email on public.couple_users (lower(email));
create index if not exists idx_audit_logs_created on public.audit_logs (created_at desc);
create index if not exists idx_access_requests_status on public.access_requests (status, created_at desc);
create index if not exists idx_notes_pinned_created on public.notes (is_pinned desc, created_at desc);
create index if not exists idx_photos_folder_created on public.photos (folder_id, created_at desc);

-- ============================================================
-- Row Level Security (RLS) — Tolak semua akses langsung `anon`
-- Semua akses melewati Next.js API Route dengan SERVICE_ROLE_KEY
-- ============================================================
alter table public.couple_spaces enable row level security;
alter table public.couple_users enable row level security;
alter table public.access_requests enable row level security;
alter table public.audit_logs enable row level security;
alter table public.notes enable row level security;
alter table public.folders enable row level security;
alter table public.photos enable row level security;
alter table public.login_attempts enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.pings enable row level security;
alter table public.partner_wardrobes enable row level security;

-- Private Storage Buckets
insert into storage.buckets (id, name, public)
values ('gallery', 'gallery', false)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('onboarding', 'onboarding', false)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('mascots', 'mascots', false)
on conflict (id) do nothing;
