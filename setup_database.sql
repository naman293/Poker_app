-- Drop previous tables if they exist
DROP TABLE IF EXISTS public.session_players;
DROP TABLE IF EXISTS public.sessions;

-- Create the sessions table
CREATE TABLE public.sessions (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    "inviteCode" TEXT NOT NULL UNIQUE,
    config JSONB NOT NULL,
    "hostId" TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'waiting',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Create the session_players table
CREATE TABLE public.session_players (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    session_id UUID REFERENCES public.sessions(id) ON DELETE CASCADE,
    player_id TEXT NOT NULL,
    player_name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'waiting',
    joined_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE(session_id, player_id)
);

-- Turn on Row Level Security
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session_players ENABLE ROW LEVEL SECURITY;

-- Sessions Policies
CREATE POLICY "Enable read access for all users" ON public.sessions FOR SELECT USING (true);
CREATE POLICY "Enable insert for all users" ON public.sessions FOR INSERT WITH CHECK (true);
CREATE POLICY "Enable update for all users" ON public.sessions FOR UPDATE USING (true);

-- Session Players Policies
CREATE POLICY "Enable read access for all users" ON public.session_players FOR SELECT USING (true);
CREATE POLICY "Enable insert for all users" ON public.session_players FOR INSERT WITH CHECK (true);
CREATE POLICY "Enable update for all users" ON public.session_players FOR UPDATE USING (true);
