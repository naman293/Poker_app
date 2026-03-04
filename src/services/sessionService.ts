import { supabase } from "@/lib/supabase";

export interface SessionConfig {
  tableName: string;
  smallBlind: number;
  bigBlind: number;
  playerLimit: number;
  totalRounds: number;
  startingChips: number;
  turnTimer: number;
  blindIncrease: string;
}

export interface Session {
  id: string;
  inviteCode: string;
  config: SessionConfig;
  hostId: string;
  status: "waiting" | "active" | "completed";
  createdAt: string;
  current_hand_id?: string;
  current_dealer_seat?: number;
}

export interface SessionPlayer {
  id: string;
  session_id: string;
  player_id: string;
  player_name: string;
  seat_index?: number;
  chips?: number;
  hole_cards?: unknown[];
  status: "waiting" | "active" | "playing" | "folded" | "all_in" | "sitting_out" | "eliminated";
  is_dealer?: boolean;
  is_small_blind?: boolean;
  is_big_blind?: boolean;
  current_bet?: number;
  total_bet?: number;
  last_action?: string | null;
  joined_at: string;
}

export const createSession = async (config: SessionConfig, hostId: string): Promise<Session> => {
  const inviteCode = "TT-" + Math.random().toString(36).substring(2, 8).toUpperCase();
  const newSession = {
    inviteCode: inviteCode,
    config: config as any,
    hostId: hostId,
    status: "waiting",
  };

  const { data, error } = await supabase
    .from('sessions')
    .insert([newSession])
    .select()
    .single();

  if (error) {
    console.error("Error creating session in Supabase:", error);
    throw new Error(error.message);
  }

  return {
    id: data.id,
    inviteCode: data.inviteCode,
    config: data.config,
    hostId: data.hostId,
    status: data.status,
    createdAt: data.created_at || data.createdAt,
  };
};

export const getSessionByCode = async (inviteCode: string): Promise<Session | null> => {
  const { data, error } = await supabase
    .from('sessions')
    .select('*')
    .eq('inviteCode', inviteCode)
    .single();

  if (error || !data) {
    console.error("Error fetching session:", error);
    return null;
  }

  return {
    id: data.id,
    inviteCode: data.inviteCode,
    config: data.config,
    hostId: data.hostId,
    status: data.status,
    createdAt: data.created_at || data.createdAt,
  };
};

export const getSessionById = async (sessionId: string): Promise<Session | null> => {
  const { data, error } = await supabase
    .from('sessions')
    .select('*')
    .eq('id', sessionId)
    .single();

  if (error || !data) {
    console.error("Error fetching session by ID:", error);
    return null;
  }

  return {
    id: data.id,
    inviteCode: data.inviteCode,
    config: data.config,
    hostId: data.hostId,
    status: data.status,
    createdAt: data.created_at || data.createdAt,
  };
};

export const getSessionPlayers = async (sessionId: string): Promise<SessionPlayer[]> => {
  const { data, error } = await supabase
    .from('session_players')
    .select('*')
    .eq('session_id', sessionId)
    .order('joined_at', { ascending: true });

  if (error || !data) {
    console.error("Error fetching session players:", error);
    return [];
  }

  return data as SessionPlayer[];
};

export const updateSessionStatus = async (sessionId: string, status: "waiting" | "active" | "completed"): Promise<void> => {
  const { error } = await supabase
    .from('sessions')
    .update({ status })
    .eq('id', sessionId);

  if (error) {
    console.error("Error updating session status:", error);
    throw new Error(error.message);
  }
};

export const joinSession = async (sessionId: string, playerName: string, playerId: string): Promise<SessionPlayer> => {
  const newPlayer = {
    session_id: sessionId,
    player_id: playerId,
    player_name: playerName,
    status: "waiting",
  };

  const { data, error } = await supabase
    .from('session_players')
    .insert([newPlayer])
    .select()
    .single();

  if (error) {
    if (error.code === '23505') { // Unique violation
      throw new Error("You have already joined this session.");
    }
    console.error("Error joining session:", error);
    throw new Error(error.message);
  }

  return data as SessionPlayer;
};
