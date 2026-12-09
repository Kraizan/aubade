-- 1. Track per-member stealth mode preference for discreet vs. standard push notifications
alter table public.room_members
  add column if not exists stealth_enabled boolean not null default false;

-- 2. Allow album_items and albums in encrypted_records
alter table public.encrypted_records
  drop constraint if exists encrypted_records_record_type_check;

alter table public.encrypted_records
  add constraint encrypted_records_record_type_check
  check (
    record_type in (
      'cheat_sheet',
      'date_event',
      'status_strip',
      'gift_idea_private',
      'squeeze',
      'daily_q',
      'photo_drop',
      'meetup_list',
      'saved_links',
      'wish_list',
      'album_items',
      'albums'
    )
  );

-- 3. Ensure encrypted_records emits Realtime postgres_changes
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'encrypted_records'
  ) then
    alter publication supabase_realtime add table public.encrypted_records;
  end if;
end $$;
