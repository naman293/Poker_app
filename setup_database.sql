-- ============================================================
-- TableTales Full Database Schema
-- Run this in Supabase SQL Editor to reset and rebuild all tables
-- ============================================================

-- Drop all tables in dependency order
DROP TABLE IF EXISTS public.hand_actions CASCADE;
DROP TABLE IF EXISTS public.hands CASCADE;
DROP TABLE IF EXISTS public.session_players CASCADE;
DROP TABLE IF EXISTS public.sessions CASCADE;
DROP TABLE IF EXISTS public.profiles CASCADE;

-- ============================================================
-- 1. PROFILES
-- ============================================================
CREATE TABLE public.profiles (
    id TEXT PRIMARY KEY,                       -- matches Supabase auth UID or mock player ID
    username TEXT NOT NULL DEFAULT 'Player',
    avatar_url TEXT,
    bio TEXT DEFAULT '',
    total_sessions INT DEFAULT 0,
    total_winnings INT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc', now()) NOT NULL
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read" ON public.profiles FOR SELECT USING (true);
CREATE POLICY "Public insert" ON public.profiles FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update" ON public.profiles FOR UPDATE USING (true);

-- ============================================================
-- 2. SESSIONS (Game Tables)
-- ============================================================
CREATE TABLE public.sessions (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    "inviteCode" TEXT NOT NULL UNIQUE,
    config JSONB NOT NULL,               -- { tableName, smallBlind, bigBlind, playerLimit, totalRounds, startingChips, turnTimer, blindIncrease }
    "hostId" TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'waiting',  -- waiting | active | completed
    current_hand_id UUID,                -- FK to hands.id (set after each deal)
    current_dealer_seat INT DEFAULT 0,   -- rotating dealer button seat index
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc', now()) NOT NULL,
    started_at TIMESTAMP WITH TIME ZONE,
    ended_at TIMESTAMP WITH TIME ZONE
);

ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read" ON public.sessions FOR SELECT USING (true);
CREATE POLICY "Public insert" ON public.sessions FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update" ON public.sessions FOR UPDATE USING (true);

-- ============================================================
-- 3. SESSION PLAYERS
-- ============================================================
CREATE TABLE public.session_players (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    session_id UUID REFERENCES public.sessions(id) ON DELETE CASCADE NOT NULL,
    player_id TEXT NOT NULL,
    player_name TEXT NOT NULL,
    seat_index INT,                      -- assigned when game starts (0-based)
    chips INT NOT NULL DEFAULT 1000,     -- updated after each hand
    hole_cards JSONB DEFAULT '[]',       -- [ { suit, rank }, { suit, rank } ] — only visible to the player
    status TEXT NOT NULL DEFAULT 'waiting', -- waiting | active | folded | all_in | sitting_out | eliminated
    is_dealer BOOLEAN DEFAULT false,
    is_small_blind BOOLEAN DEFAULT false,
    is_big_blind BOOLEAN DEFAULT false,
    current_bet INT DEFAULT 0,           -- chips bet in current betting round
    total_bet INT DEFAULT 0,             -- chips bet over entire hand (for side pots)
    last_action TEXT,                   -- fold | check | call | raise | all_in | small_blind | big_blind
    joined_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc', now()) NOT NULL,
    UNIQUE(session_id, player_id),
    UNIQUE(session_id, seat_index)
);

ALTER TABLE public.session_players ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read" ON public.session_players FOR SELECT USING (true);
CREATE POLICY "Public insert" ON public.session_players FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update" ON public.session_players FOR UPDATE USING (true);

-- ============================================================
-- 4. HANDS
-- ============================================================
CREATE TABLE public.hands (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    session_id UUID REFERENCES public.sessions(id) ON DELETE CASCADE NOT NULL,
    hand_number INT NOT NULL DEFAULT 1,
    community_cards JSONB DEFAULT '[]',  -- [ { suit, rank } ] — grows as street advances
    deck JSONB DEFAULT '[]',             -- remaining shuffled deck (managed by host)
    pot INT DEFAULT 0,
    side_pots JSONB DEFAULT '[]',        -- [ { amount, eligible_player_ids[] } ]
    street TEXT DEFAULT 'preflop',       -- preflop | flop | turn | river | showdown
    current_player_seat INT,             -- whose turn it is (seat_index)
    small_blind INT NOT NULL DEFAULT 10,
    big_blind INT NOT NULL DEFAULT 20,
    winner_player_ids JSONB DEFAULT '[]',
    winning_hand TEXT,                   -- e.g. "Full House"
    status TEXT DEFAULT 'active',        -- active | completed
    betting_state JSONB DEFAULT '{}',    -- { maxBet, lastRaiserSeat, actedSeats[] }
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc', now()) NOT NULL,
    completed_at TIMESTAMP WITH TIME ZONE
);

ALTER TABLE public.hands ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read" ON public.hands FOR SELECT USING (true);
CREATE POLICY "Public insert" ON public.hands FOR INSERT WITH CHECK (true);
CREATE POLICY "Public update" ON public.hands FOR UPDATE USING (true);

-- ============================================================
-- 5. HAND ACTIONS
-- ============================================================
CREATE TABLE public.hand_actions (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    hand_id UUID REFERENCES public.hands(id) ON DELETE CASCADE NOT NULL,
    session_id UUID REFERENCES public.sessions(id) ON DELETE CASCADE NOT NULL,
    player_id TEXT NOT NULL,
    player_name TEXT NOT NULL,
    seat_index INT NOT NULL,
    street TEXT NOT NULL,                -- preflop | flop | turn | river
    action TEXT NOT NULL,               -- fold | check | call | raise | all_in | small_blind | big_blind
    amount INT DEFAULT 0,               -- chips involved (0 for check/fold)
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc', now()) NOT NULL
);

ALTER TABLE public.hand_actions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read" ON public.hand_actions FOR SELECT USING (true);
CREATE POLICY "Public insert" ON public.hand_actions FOR INSERT WITH CHECK (true);

-- ============================================================
-- Enable Realtime on all tables
-- ============================================================
ALTER PUBLICATION supabase_realtime ADD TABLE public.sessions;
ALTER PUBLICATION supabase_realtime ADD TABLE public.session_players;
ALTER PUBLICATION supabase_realtime ADD TABLE public.hands;
ALTER PUBLICATION supabase_realtime ADD TABLE public.hand_actions;

-- ============================================================
-- 6. AUTH TRIGGER (Creates profile on signup)
-- ============================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, username, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'username', split_part(NEW.email, '@', 1)),
    NEW.raw_user_meta_data->>'avatar_url'
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();
