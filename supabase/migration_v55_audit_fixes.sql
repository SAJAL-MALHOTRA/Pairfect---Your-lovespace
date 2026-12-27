-- Migration v55: Comprehensive functional audit fixes
-- 1. Add missing pairs.bucket_list jsonb column used by /profile Shared Bucket List
-- 2. Allow 'game_started' in notifications.type CHECK constraint (Riddle Night & IQ Duel)
-- 3. Prevent duplicate iq_duel_results rows per (duel_id, user_id)
-- 4. Add riddle_sessions, riddle_answers, and gratitude_entries to supabase_realtime publication

begin;

alter table public.pairs
  add column if not exists bucket_list jsonb default '[]'::jsonb;

alter table public.notifications
  drop constraint if exists notifications_type_check;

alter table public.notifications
  add constraint notifications_type_check
  check (type in ('letter_sent', 'ping_sent', 'memory_added', 'gratitude_note', 'reaction_reply', 'game_started'));

-- Deduplicate any accidental double-submitted iq_duel_results before adding unique index
delete from public.iq_duel_results a
using public.iq_duel_results b
where a.ctid < b.ctid
  and a.duel_id = b.duel_id
  and a.user_id = b.user_id;

create unique index if not exists idx_iq_duel_results_duel_user
  on public.iq_duel_results (duel_id, user_id);

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'riddle_sessions'
    ) then
      alter publication supabase_realtime add table public.riddle_sessions;
    end if;
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'riddle_answers'
    ) then
      alter publication supabase_realtime add table public.riddle_answers;
    end if;
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'gratitude_entries'
    ) then
      alter publication supabase_realtime add table public.gratitude_entries;
    end if;
  end if;
end $$;

notify pgrst, 'reload schema';

commit;
