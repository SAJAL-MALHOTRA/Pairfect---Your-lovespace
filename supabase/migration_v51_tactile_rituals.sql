begin;

alter table public.gratitude_entries
  add column if not exists paper_tint text;

-- Accept both tint names used by the earlier migrations so older notes keep their paper.
alter table public.gratitude_entries
  drop constraint if exists gratitude_entries_paper_tint_check;

alter table public.gratitude_entries
  add constraint gratitude_entries_paper_tint_check
  check (paper_tint in ('blush', 'cream', 'honey', 'sage', 'sky', 'rose', 'ivory'));

drop policy if exists "Active partners can receive live presence" on realtime.messages;
create policy "Active partners can receive live presence"
  on realtime.messages for select to authenticated
  using (
    realtime.messages.extension in ('presence', 'broadcast')
    and exists (
      select 1 from public.pairs as pair
      where (select realtime.topic()) in ('pair-presence-' || pair.id::text, 'pair-presence:' || pair.id::text)
        and pair.status = 'active'
        and pair.user_b_id is not null
        and (select auth.uid()) in (pair.user_a_id, pair.user_b_id)
    )
  );

drop policy if exists "Active partners can publish live presence" on realtime.messages;
create policy "Active partners can publish live presence"
  on realtime.messages for insert to authenticated
  with check (
    realtime.messages.extension in ('presence', 'broadcast')
    and exists (
      select 1 from public.pairs as pair
      where (select realtime.topic()) in ('pair-presence-' || pair.id::text, 'pair-presence:' || pair.id::text)
        and pair.status = 'active'
        and pair.user_b_id is not null
        and (select auth.uid()) in (pair.user_a_id, pair.user_b_id)
    )
  );

commit;
