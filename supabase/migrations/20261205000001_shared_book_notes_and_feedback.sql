-- Shared notes for the same book, and "Report a mistake" (owner, 5 Dec 2026).
--
-- 1. shared_book_notes: notes a student chose to share with everyone who has the SAME book
--    file (matched by the file's SHA-256 fingerprint). The first student pays for the AI notes;
--    every student after reads them free. Only the server (service role) reads and writes, so
--    students never see who shared a note beyond the nickname the author chose.
-- 2. shared_book_note_reactions: one "helpful", "report" or "view" per student per note, so
--    counts can't be inflated. A note reported by 3 different students is hidden for review.
-- 3. feedback_reports: "Report a mistake" messages. Students can add their own; only the
--    server reads them.

CREATE TABLE IF NOT EXISTS public.shared_book_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  file_hash TEXT NOT NULL CHECK (file_hash ~ '^[a-f0-9]{64}$'),
  book_title TEXT NOT NULL CHECK (char_length(book_title) BETWEEN 1 AND 200),
  scope_label TEXT NOT NULL CHECK (char_length(scope_label) BETWEEN 1 AND 160),
  page_from INTEGER NOT NULL CHECK (page_from >= 1),
  page_to INTEGER NOT NULL CHECK (page_to >= page_from AND page_to - page_from <= 5000),
  kind TEXT NOT NULL CHECK (kind IN ('explain', 'illustrative', 'story', 'high_yield_revision', 'note')),
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  body TEXT NOT NULL CHECK (char_length(body) BETWEEN 20 AND 20000),
  author_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL DEFAULT 'A student' CHECK (char_length(author_name) BETWEEN 1 AND 40),
  helpful_count INTEGER NOT NULL DEFAULT 0 CHECK (helpful_count >= 0),
  report_count INTEGER NOT NULL DEFAULT 0 CHECK (report_count >= 0),
  view_count INTEGER NOT NULL DEFAULT 0 CHECK (view_count >= 0),
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'hidden')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_shared_book_notes_hash
  ON public.shared_book_notes (file_hash, status, page_from);
CREATE INDEX IF NOT EXISTS idx_shared_book_notes_author
  ON public.shared_book_notes (author_id, created_at);

CREATE TABLE IF NOT EXISTS public.shared_book_note_reactions (
  note_id UUID NOT NULL REFERENCES public.shared_book_notes(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reaction TEXT NOT NULL CHECK (reaction IN ('helpful', 'report', 'view')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (note_id, user_id, reaction)
);

CREATE TABLE IF NOT EXISTS public.feedback_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  kind TEXT NOT NULL CHECK (kind IN ('fact', 'bug', 'idea')),
  message TEXT NOT NULL CHECK (char_length(message) BETWEEN 5 AND 2000),
  page TEXT NOT NULL DEFAULT '' CHECK (char_length(page) <= 300),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.shared_book_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shared_book_note_reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feedback_reports ENABLE ROW LEVEL SECURITY;

-- Server only: no student session can read or write these tables directly.
REVOKE ALL ON public.shared_book_notes FROM anon, authenticated;
REVOKE ALL ON public.shared_book_note_reactions FROM anon, authenticated;
REVOKE ALL ON public.feedback_reports FROM anon, authenticated;
GRANT ALL ON public.shared_book_notes TO service_role;
GRANT ALL ON public.shared_book_note_reactions TO service_role;
GRANT ALL ON public.feedback_reports TO service_role;

-- One reaction per student per note; counts only move when a new reaction is recorded.
-- Three reports from different students hide the note until someone reviews it.
CREATE OR REPLACE FUNCTION public.react_shared_book_note(p_note_id UUID, p_user_id UUID, p_reaction TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  added INTEGER := 0;
BEGIN
  IF p_reaction NOT IN ('helpful', 'report', 'view') THEN
    RAISE EXCEPTION 'unknown reaction';
  END IF;
  INSERT INTO public.shared_book_note_reactions (note_id, user_id, reaction)
  VALUES (p_note_id, p_user_id, p_reaction)
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS added = ROW_COUNT;
  IF added = 0 THEN
    RETURN FALSE;
  END IF;
  UPDATE public.shared_book_notes
  SET helpful_count = helpful_count + (CASE WHEN p_reaction = 'helpful' THEN 1 ELSE 0 END),
      report_count = report_count + (CASE WHEN p_reaction = 'report' THEN 1 ELSE 0 END),
      view_count = view_count + (CASE WHEN p_reaction = 'view' THEN 1 ELSE 0 END),
      status = CASE WHEN p_reaction = 'report' AND report_count + 1 >= 3 THEN 'hidden' ELSE status END
  WHERE id = p_note_id;
  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.react_shared_book_note(UUID, UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.react_shared_book_note(UUID, UUID, TEXT) TO service_role;
