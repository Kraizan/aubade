-- ============================================================================
-- Private 2-Person Couple App — Initial Supabase Schema (Zero-Knowledge E2EE)
-- ============================================================================
-- All sensitive payloads (chat text, media keys, cheat sheets, dates, moods)
-- are stored as client-side encrypted ciphertext + nonce.
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Couple Rooms (Strictly max 2 members enforced by trigger + RLS)
create table public.couple_rooms (
  id uuid primary key default gen_random_uuid(),
  invite_code text unique,
  invite_expires_at timestamptz,
  is_paired boolean not null default false,
  storage_used_bytes bigint not null default 0,
  storage_quota_bytes bigint not null default 5368709120, -- 5 GB default
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Room Members (Max 2 rows per room_id)
create table public.room_members (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.couple_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role_preset text not null check (role_preset in ('boy', 'girl', 'custom')),
  public_key text not null, -- Base64 X25519 public key
  push_token text,
  disguise_theme text not null default 'puzzle' check (disguise_theme in ('puzzle', 'study', 'notes')),
  parents_around boolean not null default false,
  joined_at timestamptz not null default now(),
  unique (room_id, user_id),
  unique (user_id) -- A user can only belong to ONE couple room at a time
);

-- Enforce strict 2-person maximum per room
create or replace function public.enforce_max_two_members()
returns trigger
language plpgsql
as $$
declare
  member_count int;
begin
  select count(*) into member_count
  from public.room_members
  where room_id = new.room_id;

  if member_count >= 2 then
    raise exception 'Room already has 2 members';
  end if;

  if member_count = 1 then
    update public.couple_rooms
    set is_paired = true,
        invite_code = null,
        invite_expires_at = null,
        updated_at = now()
    where id = new.room_id;
  end if;

  return new;
end;
$$;

create trigger trg_enforce_max_two_members
before insert on public.room_members
for each row execute function public.enforce_max_two_members();

-- 3. Sealed Room Key Envelopes (For initial pairing & Partner-Assisted Recovery)
create table public.room_key_envelopes (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.couple_rooms(id) on delete cascade,
  sender_user_id uuid not null references auth.users(id) on delete cascade,
  recipient_user_id uuid not null references auth.users(id) on delete cascade,
  encrypted_room_key text not null, -- nacl.box sealed Room Master Key
  nonce text not null,
  created_at timestamptz not null default now()
);

-- 4. Encrypted Recovery Backups (12-word passphrase wrapped Room Master Key)
create table public.recovery_backups (
  user_id uuid primary key references auth.users(id) on delete cascade,
  room_id uuid not null references public.couple_rooms(id) on delete cascade,
  wrapped_room_key text not null,
  salt text not null,
  nonce text not null,
  updated_at timestamptz not null default now()
);

-- 5. E2EE Chat Messages
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.couple_rooms(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  message_type text not null default 'text' check (message_type in ('text', 'voice', 'image', 'video', 'system')),
  ciphertext text not null, -- Encrypted JSON payload (body, replyTo, mediaKey, r2Key, etc.)
  nonce text not null,
  is_view_once boolean not null default false,
  viewed_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create index idx_messages_room_created on public.messages(room_id, created_at desc);

-- 6. Encrypted Private Albums & Media Metadata (Blobs stored in Supabase Storage)
create table public.albums (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.couple_rooms(id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  encrypted_meta text not null, -- Encrypted { title, coverMediaId }
  nonce text not null,
  created_at timestamptz not null default now()
);

create table public.album_media (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.couple_rooms(id) on delete cascade,
  album_id uuid not null references public.albums(id) on delete cascade,
  uploader_id uuid not null references auth.users(id) on delete cascade,
  storage_path text not null, -- Path in private 'encrypted-media' bucket: <room_id>/<file_id>.enc
  size_bytes bigint not null default 0,
  encrypted_meta text not null, -- Encrypted { fileKey, fileNonce, mimeType, width, height, caption, thumbB64 }
  nonce text not null,
  created_at timestamptz not null default now()
);

create index idx_album_media_album on public.album_media(album_id, created_at desc);

-- 7. Encrypted Shared Records (Partner Cheat Sheets, Dates/Events, Live Mood/Status)
create table public.encrypted_records (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.couple_rooms(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  record_type text not null check (record_type in ('cheat_sheet', 'date_event', 'status_strip', 'gift_idea_private')),
  is_private_to_owner boolean not null default false, -- True for Secret Gift Radar lists!
  ciphertext text not null,
  nonce text not null,
  updated_at timestamptz not null default now()
);

create index idx_encrypted_records_room on public.encrypted_records(room_id, record_type);

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================

alter table public.couple_rooms enable row level security;
alter table public.room_members enable row level security;
alter table public.room_key_envelopes enable row level security;
alter table public.recovery_backups enable row level security;
alter table public.messages enable row level security;
alter table public.albums enable row level security;
alter table public.album_media enable row level security;
alter table public.encrypted_records enable row level security;

-- Helper: check if current authenticated user belongs to a room
create or replace function public.is_room_member(target_room_id uuid)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.room_members
    where room_id = target_room_id
      and user_id = auth.uid()
  );
$$;

-- couple_rooms policies
create policy "Members can view their room"
  on public.couple_rooms for select
  using (public.is_room_member(id));

create policy "Authenticated users can create a room"
  on public.couple_rooms for insert
  with check (auth.uid() is not null);

create policy "Members can update or delete their room"
  on public.couple_rooms for all
  using (public.is_room_member(id));

-- room_members policies
create policy "Members can view fellow room member"
  on public.room_members for select
  using (public.is_room_member(room_id) or user_id = auth.uid());

create policy "Users can join as themselves"
  on public.room_members for insert
  with check (user_id = auth.uid());

create policy "Users can update own membership"
  on public.room_members for update
  using (user_id = auth.uid());

-- room_key_envelopes policies
create policy "Members can read envelopes addressed to them"
  on public.room_key_envelopes for select
  using (recipient_user_id = auth.uid() or sender_user_id = auth.uid());

create policy "Members can send key envelopes in their room"
  on public.room_key_envelopes for insert
  with check (public.is_room_member(room_id) and sender_user_id = auth.uid());

-- recovery_backups policies
create policy "Users manage only their own recovery backup"
  on public.recovery_backups for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- messages policies
create policy "Room members can read messages"
  on public.messages for select
  using (public.is_room_member(room_id));

create policy "Room members can send messages"
  on public.messages for insert
  with check (public.is_room_member(room_id) and sender_id = auth.uid());

create policy "Room members can update view-once or delete messages"
  on public.messages for update
  using (public.is_room_member(room_id));

-- albums & album_media policies
create policy "Room members manage albums"
  on public.albums for all
  using (public.is_room_member(room_id))
  with check (public.is_room_member(room_id));

create policy "Room members manage album media"
  on public.album_media for all
  using (public.is_room_member(room_id))
  with check (public.is_room_member(room_id));

-- encrypted_records policies (enforces private-to-owner for Secret Gift Radar!)
create policy "Read shared room records or own private records"
  on public.encrypted_records for select
  using (
    public.is_room_member(room_id)
    and (is_private_to_owner = false or owner_id = auth.uid())
  );

create policy "Insert own records in room"
  on public.encrypted_records for insert
  with check (public.is_room_member(room_id) and owner_id = auth.uid());

create policy "Update or delete own records"
  on public.encrypted_records for update
  using (public.is_room_member(room_id) and owner_id = auth.uid());

create policy "Delete own records"
  on public.encrypted_records for delete
  using (public.is_room_member(room_id) and owner_id = auth.uid());

-- ============================================================================
-- Supabase Storage: Private Encrypted Media Bucket + RLS
-- ============================================================================
insert into storage.buckets (id, name, public)
values ('encrypted-media', 'encrypted-media', false)
on conflict (id) do nothing;

create policy "Room members can read encrypted media"
  on storage.objects for select
  using (
    bucket_id = 'encrypted-media'
    and public.is_room_member((storage.foldername(name))[1]::uuid)
  );

create policy "Room members can upload encrypted media"
  on storage.objects for insert
  with check (
    bucket_id = 'encrypted-media'
    and public.is_room_member((storage.foldername(name))[1]::uuid)
  );

create policy "Room members can delete encrypted media"
  on storage.objects for delete
  using (
    bucket_id = 'encrypted-media'
    and public.is_room_member((storage.foldername(name))[1]::uuid)
  );
