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
  time_bank_chips?: number;
  last_seen?: string;
  joined_at: string;
}

// Helper: map raw DB row (w/ camelCase quoted cols) to our Session interface
function mapSession(row: Record<string, unknown>): Session {
  return {
    id: row.id as string,
    inviteCode: (row["inviteCode"] ?? row.inviteCode ?? row.invite_code) as string,
    config: row.config as SessionConfig,
    hostId: (row["hostId"] ?? row.hostId ?? row.host_id) as string,
    status: row.status as Session["status"],
    createdAt: (row.created_at ?? row.createdAt) as string,
    current_hand_id: row.current_hand_id as string | undefined,
    current_dealer_seat: row.current_dealer_seat as number | undefined,
  };
}

export const createSession = async (config: SessionConfig, hostId: string): Promise<Session> => {
  const inviteCode = "TT-" + Math.random().toString(36).substring(2, 8).toUpperCase();

  // Use quoted column names to match the DB exactly
  const newSession = {
    inviteCode: inviteCode,   // DB col: "inviteCode"
    config: config,
    hostId: hostId,            // DB col: "hostId"
    status: "waiting",
  };

  const { data, error } = await supabase
    .from("sessions")
    .insert([newSession])
    .select()
    .single();

  if (error) {
    console.error("Error creating session:", error);
    throw new Error(`${error.message} (code: ${error.code})`);
  }

  return mapSession(data as Record<string, unknown>);
};

export const getSessionByCode = async (inviteCode: string): Promise<Session | null> => {
  const { data, error } = await supabase
    .from("sessions")
    .select("*")
    .eq("inviteCode", inviteCode)
    .maybeSingle();

  if (error) {
    console.error("Error fetching session by code:", error);
    return null;
  }
  if (!data) return null;

  return mapSession(data as Record<string, unknown>);
};

export const getSessionById = async (sessionId: string): Promise<Session | null> => {
  const { data, error } = await supabase
    .from("sessions")
    .select("*")
    .eq("id", sessionId)
    .maybeSingle();

  if (error) {
    console.error("Error fetching session by ID:", error);
    return null;
  }
  if (!data) return null;

  return mapSession(data as Record<string, unknown>);
};

export const getSessionPlayers = async (sessionId: string): Promise<SessionPlayer[]> => {
  const { data, error } = await supabase
    .from("session_players")
    .select("*")
    .eq("session_id", sessionId)
    .order("joined_at", { ascending: true });

  if (error || !data) {
    console.error("Error fetching session players:", error);
    return [];
  }

  return data as SessionPlayer[];
};

export const updateSessionStatus = async (
  sessionId: string,
  status: "waiting" | "active" | "completed"
): Promise<void> => {
  const { error } = await supabase
    .from("sessions")
    .update({ status })
    .eq("id", sessionId);

  if (error) {
    console.error("Error updating session status:", error);
    throw new Error(error.message);
  }
};

export const joinSession = async (
  sessionId: string,
  playerName: string,
  playerId: string
): Promise<SessionPlayer> => {
  // First check if already joined — avoids unique constraint error
  const { data: existing } = await supabase
    .from("session_players")
    .select("*")
    .eq("session_id", sessionId)
    .eq("player_id", playerId)
    .maybeSingle();

  if (existing) {
    // Already a member — return the existing row
    return existing as SessionPlayer;
  }

  const { data, error } = await supabase
    .from("session_players")
    .insert([
      {
        session_id: sessionId,
        player_id: playerId,
        player_name: playerName,
        status: "waiting",
      },
    ])
    .select()
    .single();

  if (error) {
    if (error.code === "23505") {
      // Unique violation — race condition, fetch the existing row
      const { data: existing2 } = await supabase
        .from("session_players")
        .select("*")
        .eq("session_id", sessionId)
        .eq("player_id", playerId)
        .single();
      if (existing2) return existing2 as SessionPlayer;
      throw new Error("Already joined this session.");
    }
    console.error("Error joining session:", error);
    throw new Error(`${error.message} (code: ${error.code})`);
  }

  return data as SessionPlayer;
};

/** Transfer the host role to another player */
export const transferHost = async (sessionId: string, newHostId: string): Promise<void> => {
  const { error } = await supabase
    .from("sessions")
    .update({ hostId: newHostId })
    .eq("id", sessionId);
  if (error) throw new Error(error.message);
};

/** Update the session's blind levels (blind increase mid-session) */
export const updateSessionBlinds = async (
  sessionId: string,
  currentConfig: SessionConfig,
  smallBlind: number,
  bigBlind: number
): Promise<void> => {
  const newConfig = { ...currentConfig, smallBlind, bigBlind };
  const { error } = await supabase
    .from("sessions")
    .update({ config: newConfig })
    .eq("id", sessionId);
  if (error) throw new Error(error.message);
};

/**
 * End a session, marking it completed and saving player profits.
 */
export const endSession = async (
  sessionId: string,
  players: SessionPlayer[],
  buyIn: number
): Promise<void> => {
  // 1. Mark session complete
  await supabase
    .from("sessions")
    .update({ status: "completed", ended_at: new Date().toISOString() })
    .eq("id", sessionId);

  // 2. Update player stats in their profiles
  // Since some players might not be logged in (or we need to do it in bulk),
  // we could use a postgres function, but doing it one-by-one frontend side is fine for the MVP
  // as the host is driving it.
  const updates = players.map(async (p) => {
    const profit = (p.chips ?? 0) - buyIn;
    // get current profile
    const { data: prof } = await supabase.from('profiles').select('total_sessions, total_winnings').eq('id', p.player_id).single();
    if (prof) {
      await supabase.from('profiles').update({
        total_sessions: (prof.total_sessions ?? 0) + 1,
        total_winnings: (prof.total_winnings ?? 0) + profit
      }).eq('id', p.player_id);
    }
  });

  await Promise.all(updates);
};

/**
 * Delete a session (only allowed for hosts on waiting/active tables)
 */
export const deleteSession = async (sessionId: string): Promise<void> => {
  const { error } = await supabase
    .from("sessions")
    .delete()
    .eq("id", sessionId);

  if (error) {
    console.error("Error deleting session:", error);
    throw new Error(error.message);
  }
};

