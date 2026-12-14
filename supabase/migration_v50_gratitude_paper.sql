-- Existing slips had no saved tint and keep a stable fallback in the client.
ALTER TABLE public.gratitude_entries
  ADD COLUMN IF NOT EXISTS paper_tint text
  CHECK (paper_tint IN ('blush', 'cream', 'honey', 'sage', 'sky'));
