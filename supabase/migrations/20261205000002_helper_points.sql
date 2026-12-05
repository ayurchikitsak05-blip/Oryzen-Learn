-- Helper points (owner, 5 Dec 2026): students earn points for sharing their own notes and
-- when other students find their shared notes helpful; points are spent on free Pro days.
-- No money is paid to students.
--
-- helper_points_ledger: every point earned or spent, one row each. The balance is the sum.
--   note_shared   +20 when a student shares their OWN notes (at most 5 a day)
--   note_helpful   +5 each time a different student marks a shared note helpful (at most 100 a day)
--   reversed      -20 when a shared own note is hidden after 3 reports
--   redeemed      -70 for 7 Pro days, -300 for 30 Pro days
-- note_transcription_log: handwritten pages typed out by AI, to keep that within a daily limit.
-- Only the server (service role) reads or writes these tables and functions.
-- Requires 20261205000001_shared_book_notes_and_feedback.sql. Safe to re-run.

CREATE TABLE IF NOT EXISTS public.helper_points_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  delta INTEGER NOT NULL CHECK (delta <> 0 AND delta BETWEEN -1000 AND 1000),
  reason TEXT NOT NULL CHECK (reason IN ('note_shared', 'note_helpful', 'reversed', 'redeemed')),
  note_id UUID REFERENCES public.shared_book_notes(id) ON DELETE SET NULL,
  from_user UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_helper_points_user ON public.helper_points_ledger (user_id, created_at);
-- A note pays its sharing bonus once, and each student's "helpful" pays once.
CREATE UNIQUE INDEX IF NOT EXISTS uq_helper_points_shared
  ON public.helper_points_ledger (note_id) WHERE reason = 'note_shared';
CREATE UNIQUE INDEX IF NOT EXISTS uq_helper_points_helpful
  ON public.helper_points_ledger (note_id, from_user) WHERE reason = 'note_helpful';
CREATE UNIQUE INDEX IF NOT EXISTS uq_helper_points_reversed
  ON public.helper_points_ledger (note_id) WHERE reason = 'reversed';

CREATE TABLE IF NOT EXISTS public.note_transcription_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  pages INTEGER NOT NULL CHECK (pages BETWEEN 1 AND 20),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_note_transcription_user ON public.note_transcription_log (user_id, created_at);

ALTER TABLE public.helper_points_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.note_transcription_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.helper_points_ledger FROM anon, authenticated;
REVOKE ALL ON public.note_transcription_log FROM anon, authenticated;
GRANT ALL ON public.helper_points_ledger TO service_role;
GRANT ALL ON public.note_transcription_log TO service_role;

CREATE OR REPLACE FUNCTION public.helper_points_balance(p_user_id UUID)
RETURNS INTEGER
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(SUM(delta), 0)::INTEGER FROM public.helper_points_ledger WHERE user_id = p_user_id;
$$;

-- +20 for sharing one's own notes, at most 5 notes a day.
CREATE OR REPLACE FUNCTION public.award_note_shared(p_note_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  author UUID;
  today_count INTEGER;
BEGIN
  SELECT author_id INTO author FROM public.shared_book_notes
    WHERE id = p_note_id AND kind = 'note' AND status = 'published';
  IF author IS NULL THEN
    RETURN FALSE;
  END IF;
  SELECT COUNT(*) INTO today_count FROM public.helper_points_ledger
    WHERE user_id = author AND reason = 'note_shared' AND created_at > now() - INTERVAL '1 day';
  IF today_count >= 5 THEN
    RETURN FALSE;
  END IF;
  INSERT INTO public.helper_points_ledger (user_id, delta, reason, note_id)
    VALUES (author, 20, 'note_shared', p_note_id)
    ON CONFLICT DO NOTHING;
  RETURN FOUND;
END;
$$;

-- Reactions (replaces the 5 Dec version): a new "helpful" from another student pays the author
-- +5 (at most 100 points a day from helpful marks); a note hidden after 3 reports loses its
-- sharing bonus.
CREATE OR REPLACE FUNCTION public.react_shared_book_note(p_note_id UUID, p_user_id UUID, p_reaction TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  added INTEGER := 0;
  author UUID;
  now_status TEXT;
  helpful_today INTEGER;
BEGIN
  IF p_reaction NOT IN ('helpful', 'report', 'view') THEN
    RAISE EXCEPTION 'unknown reaction';
  END IF;
  SELECT author_id INTO author FROM public.shared_book_notes WHERE id = p_note_id;
  IF author IS NULL OR author = p_user_id THEN
    RETURN FALSE;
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
  WHERE id = p_note_id
  RETURNING status INTO now_status;

  IF p_reaction = 'helpful' THEN
    SELECT COALESCE(SUM(delta), 0) INTO helpful_today FROM public.helper_points_ledger
      WHERE user_id = author AND reason = 'note_helpful' AND created_at > now() - INTERVAL '1 day';
    IF helpful_today < 100 THEN
      INSERT INTO public.helper_points_ledger (user_id, delta, reason, note_id, from_user)
        VALUES (author, 5, 'note_helpful', p_note_id, p_user_id)
        ON CONFLICT DO NOTHING;
    END IF;
  ELSIF p_reaction = 'report' AND now_status = 'hidden' THEN
    IF EXISTS (SELECT 1 FROM public.helper_points_ledger WHERE note_id = p_note_id AND reason = 'note_shared') THEN
      INSERT INTO public.helper_points_ledger (user_id, delta, reason, note_id)
        VALUES (author, -20, 'reversed', p_note_id)
        ON CONFLICT DO NOTHING;
    END IF;
  END IF;
  RETURN TRUE;
END;
$$;

-- Spend points on Pro days: 70 points = 7 days, 300 points = 30 days. Pro is extended from
-- whichever is later, now or the current Pro end, and never shortened. Class-sponsored
-- students already have access, so they keep their points.
CREATE OR REPLACE FUNCTION public.redeem_helper_points(p_user_id UUID, p_days INTEGER)
RETURNS TIMESTAMPTZ
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  cost INTEGER;
  balance INTEGER;
  profile RECORD;
  new_until TIMESTAMPTZ;
BEGIN
  cost := CASE p_days WHEN 7 THEN 70 WHEN 30 THEN 300 ELSE NULL END;
  IF cost IS NULL THEN
    RAISE EXCEPTION 'unknown_option';
  END IF;
  -- One redemption at a time per student.
  PERFORM pg_advisory_xact_lock(hashtext('redeem:' || p_user_id::TEXT));
  SELECT id, access_status, pro_until INTO profile FROM public.profiles WHERE id = p_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'no_profile';
  END IF;
  IF profile.access_status = 'class_sponsored' THEN
    RAISE EXCEPTION 'sponsored';
  END IF;
  IF profile.access_status = 'active_paid' AND profile.pro_until IS NULL THEN
    RAISE EXCEPTION 'unlimited';
  END IF;
  SELECT COALESCE(SUM(delta), 0) INTO balance FROM public.helper_points_ledger WHERE user_id = p_user_id;
  IF balance < cost THEN
    RAISE EXCEPTION 'not_enough_points';
  END IF;
  new_until := GREATEST(COALESCE(profile.pro_until, now()), now()) + make_interval(days => p_days);
  INSERT INTO public.helper_points_ledger (user_id, delta, reason) VALUES (p_user_id, -cost, 'redeemed');
  PERFORM set_config('app.allow_access_update', 'on', true);
  UPDATE public.profiles
    SET pro_until = new_until,
        access_status = 'active_paid',
        access_granted_at = CASE WHEN access_status = 'active_paid' THEN access_granted_at ELSE now() END
    WHERE id = p_user_id;
  RETURN new_until;
END;
$$;

REVOKE ALL ON FUNCTION public.helper_points_balance(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.award_note_shared(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.react_shared_book_note(UUID, UUID, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.redeem_helper_points(UUID, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.helper_points_balance(UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.award_note_shared(UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.react_shared_book_note(UUID, UUID, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.redeem_helper_points(UUID, INTEGER) TO service_role;
