-- ============================================================
-- TableTales Full Database Schema  v2
-- Paste this ENTIRE script into Supabase → SQL Editor → Run
-- ============================================================

-- 1. Drop everything in dependency order (safe re-run)
DROP TRIGGER  IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user();

DROP TABLE IF EXISTS public.hand_actions    CASCADE;
DROP TABLE IF EXISTS public.hands           CASCADE;
DROP TABLE IF EXISTS public.session_players CASCADE;
DROP TABLE IF EXISTS public.sessions        CASCADE;
DROP TABLE IF EXISTS public.profiles        CASCADE;

-- ============================================================
-- 2. PROFILES
-- ============================================================
CREATE TABLE public.profiles (
    id           TEXT PRIMARY KEY,          -- Supabase auth UID (UUID stored as text)
    username     TEXT NOT NULL DEFAULT 'Player',
    avatar_url   TEXT,
    bio          TEXT DEFAULT '',
    total_sessions  INT DEFAULT 0,
    total_winnings  INT DEFAULT 0,
    created_at   TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Disable RLS so the anon key can insert/select without policy errors
ALTER TABLE public.profiles DISABLE ROW LEVEL SECURITY;

-- ============================================================
-- 3. SESSIONS (Game Tables)
-- ============================================================
CREATE TABLE public.sessions (
    id                  UUID    DEFAULT gen_random_uuid() PRIMARY KEY,
    "inviteCode"        TEXT    NOT NULL UNIQUE,
    config              JSONB   NOT NULL DEFAULT '{}',
    "hostId"            TEXT    NOT NULL,
    status              TEXT    NOT NULL DEFAULT 'waiting',   -- waiting | active | completed
    current_hand_id     UUID,
    current_dealer_seat INT     DEFAULT 0,
    created_at          TIMESTAMPTZ DEFAULT now() NOT NULL,
    started_at          TIMESTAMPTZ,
    ended_at            TIMESTAMPTZ
);

ALTER TABLE public.sessions DISABLE ROW LEVEL SECURITY;

-- ============================================================
-- 4. SESSION PLAYERS
-- ============================================================
CREATE TABLE public.session_players (
    id              UUID    DEFAULT gen_random_uuid() PRIMARY KEY,
    session_id      UUID    NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
    player_id       TEXT    NOT NULL,
    player_name     TEXT    NOT NULL,
    seat_index      INT,
    chips           INT     NOT NULL DEFAULT 1000,
    hole_cards      JSONB   DEFAULT '[]',
    status          TEXT    NOT NULL DEFAULT 'waiting',
    is_dealer       BOOLEAN DEFAULT false,
    is_small_blind  BOOLEAN DEFAULT false,
    is_big_blind    BOOLEAN DEFAULT false,
    current_bet     INT     DEFAULT 0,
    total_bet       INT     DEFAULT 0,
    last_action     TEXT,
    time_bank_chips INT     DEFAULT 10,
    last_seen       TIMESTAMPTZ,
    joined_at       TIMESTAMPTZ DEFAULT now() NOT NULL,
    UNIQUE(session_id, player_id)
);

ALTER TABLE public.session_players DISABLE ROW LEVEL SECURITY;

-- ============================================================
-- 5. HANDS
-- ============================================================
CREATE TABLE public.hands (
    id                  UUID    DEFAULT gen_random_uuid() PRIMARY KEY,
    session_id          UUID    NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
    hand_number         INT     NOT NULL DEFAULT 1,
    community_cards     JSONB   DEFAULT '[]',
    deck                JSONB   DEFAULT '[]',
    pot                 INT     DEFAULT 0,
    side_pots           JSONB   DEFAULT '[]',
    street              TEXT    DEFAULT 'preflop',
    current_player_seat INT,
    small_blind         INT     NOT NULL DEFAULT 10,
    big_blind           INT     NOT NULL DEFAULT 20,
    winner_player_ids   JSONB   DEFAULT '[]',
    winning_hand        TEXT,
    status              TEXT    DEFAULT 'active',
    betting_state       JSONB   DEFAULT '{}',
    created_at          TIMESTAMPTZ DEFAULT now() NOT NULL,
    completed_at        TIMESTAMPTZ
);

ALTER TABLE public.hands DISABLE ROW LEVEL SECURITY;

-- ============================================================
-- 6. HAND ACTIONS
-- ============================================================
CREATE TABLE public.hand_actions (
    id          UUID    DEFAULT gen_random_uuid() PRIMARY KEY,
    hand_id     UUID    NOT NULL REFERENCES public.hands(id) ON DELETE CASCADE,
    session_id  UUID    NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
    player_id   TEXT    NOT NULL,
    player_name TEXT    NOT NULL,
    seat_index  INT     NOT NULL,
    street      TEXT    NOT NULL,
    action      TEXT    NOT NULL,
    amount      INT     DEFAULT 0,
    created_at  TIMESTAMPTZ DEFAULT now() NOT NULL
);

ALTER TABLE public.hand_actions DISABLE ROW LEVEL SECURITY;

-- ============================================================
-- 7. SESSION MESSAGES (Chat)
-- ============================================================
CREATE TABLE public.session_messages (
    id          UUID    DEFAULT gen_random_uuid() PRIMARY KEY,
    session_id  UUID    NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
    player_id   TEXT    NOT NULL,
    player_name TEXT    NOT NULL,
    content     TEXT    NOT NULL,
    created_at  TIMESTAMPTZ DEFAULT now() NOT NULL
);

ALTER TABLE public.session_messages DISABLE ROW LEVEL SECURITY;

-- ============================================================
-- 8. CUSTOM EMOJIS
-- ============================================================
CREATE TABLE public.custom_emojis (
    id          UUID    DEFAULT gen_random_uuid() PRIMARY KEY,
    creator_id  TEXT    NOT NULL,
    name        TEXT    NOT NULL,
    image_url   TEXT    NOT NULL,
    created_at  TIMESTAMPTZ DEFAULT now() NOT NULL
);

ALTER TABLE public.custom_emojis DISABLE ROW LEVEL SECURITY;

-- ============================================================
-- 9. REALTIME
-- ============================================================
ALTER PUBLICATION supabase_realtime ADD TABLE public.sessions;
ALTER PUBLICATION supabase_realtime ADD TABLE public.session_players;
ALTER PUBLICATION supabase_realtime ADD TABLE public.hands;
ALTER PUBLICATION supabase_realtime ADD TABLE public.hand_actions;
ALTER PUBLICATION supabase_realtime ADD TABLE public.session_messages;

-- ============================================================
-- 10. AUTH TRIGGER  — auto-create profile when user signs up
-- ============================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, username, avatar_url)
  VALUES (
    NEW.id::TEXT,
    COALESCE(
      NEW.raw_user_meta_data->>'username',
      NEW.raw_user_meta_data->>'full_name',
      split_part(NEW.email, '@', 1),
      'Player'
    ),
    NEW.raw_user_meta_data->>'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;   -- idempotent: never blow up on re-run
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();
