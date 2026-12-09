-- Expand encrypted_records.record_type check constraint for live couple rituals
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
      'wish_list'
    )
  );
