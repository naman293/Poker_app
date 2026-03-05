import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { TrendingUp, TrendingDown, Clock, Loader2, Play } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";

interface SessionData {
  id: string;
  created_at: string;
  ended_at: string | null;
  status: string;
  config: any;
  profit: number;
  playersCount: number;
}

const RecentSessions = ({ limit = 5 }: { limit?: number }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [sessions, setSessions] = useState<SessionData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchRecent = async () => {
      if (!user) return;
      try {
        // Fetch sessions where I am a player
        const { data, error } = await supabase
          .from("session_players")
          .select(`
            session_id,
            chips,
            sessions!inner (
              id,
              created_at,
              ended_at,
              status,
              config,
              session_players (count)
            )
          `)
          .eq("player_id", user.id)
          .order("joined_at", { ascending: false })
          .limit(limit);

        if (error) {
          console.error("Error fetching recent sessions:", error);
          return;
        }

        const formatted: SessionData[] = data.map((row: any) => {
          const sess = Array.isArray(row.sessions) ? row.sessions[0] : row.sessions;
          const buyIn = sess?.config?.startingChips || 1000;
          return {
            id: sess.id,
            created_at: sess.created_at,
            ended_at: sess.ended_at,
            status: sess.status,
            config: sess.config,
            profit: row.chips - buyIn,
            playersCount: sess.session_players?.[0]?.count || 0,
          };
        });

        // Deduplicate in case a user joined multiple times somehow, shouldn't happen with UNIQUE constraint but just in case
        const unique = Array.from(new Map(formatted.map(item => [item.id, item])).values());
        setSessions(unique);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchRecent();
  }, [user, limit]);

  const calculateDuration = (start: string, end: string | null) => {
    if (!end) return "Active";
    const ms = new Date(end).getTime() - new Date(start).getTime();
    if (ms <= 0) return "< 1m";
    const mins = Math.floor(ms / 60000);
    const hrs = Math.floor(mins / 60);
    if (hrs > 0) return `${hrs}h ${mins % 60}m`;
    return `${mins}m`;
  };

  if (loading) {
    return (
      <div>
        <h2 className="text-lg font-heading font-semibold mb-4 text-glow">Recent Sessions</h2>
        <div className="flex items-center justify-center p-8 glass-card">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </div>
      </div>
    );
  }

  if (sessions.length === 0) {
    return (
      <div>
        <h2 className="text-lg font-heading font-semibold mb-4 text-glow">Recent Sessions</h2>
        <div className="glass-card p-8 text-center text-muted-foreground flex flex-col items-center gap-2">
          <Play className="w-8 h-8 opacity-20 mb-2" />
          <p>You haven't played any sessions yet.</p>
          <p className="text-xs">Create or join a table to start tracking!</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <h2 className="text-lg font-heading font-semibold mb-4 text-glow">Recent Sessions</h2>
      <div className="space-y-3">
        {sessions.map((session, i) => {
          const isActive = session.status === "active" || session.status === "waiting";
          return (
            <motion.div
              key={session.id}
              onClick={() => {
                if (isActive) navigate("/game");
                else navigate(`/session/${session.id}/summary`);
              }}
              className={`glass-card p-4 flex items-center justify-between cursor-pointer transition-colors border ${isActive ? "border-primary/50 hover:bg-primary/10" : "border-border/30 hover:border-primary/30"
                }`}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.1 }}
            >
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${isActive ? "bg-primary/20" : session.profit > 0 ? "bg-success/15" : session.profit < 0 ? "bg-destructive/15" : "bg-muted"
                  }`}>
                  {isActive ? (
                    <Play className="w-4 h-4 text-primary animate-pulse" />
                  ) : session.profit > 0 ? (
                    <TrendingUp className="w-4 h-4 text-success" />
                  ) : session.profit < 0 ? (
                    <TrendingDown className="w-4 h-4 text-destructive" />
                  ) : (
                    <div className="w-3 h-0.5 bg-muted-foreground rounded-full" />
                  )}
                </div>
                <div>
                  <p className="text-sm font-medium">{session.config?.tableName || "Poker Table"}</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(session.created_at).toLocaleDateString()} · {session.playersCount} players
                  </p>
                </div>
              </div>
              <div className="text-right">
                {isActive ? (
                  <span className="text-xs font-bold uppercase tracking-wider text-primary">In Progress</span>
                ) : (
                  <>
                    <p className={`text-sm font-semibold font-heading ${session.profit > 0 ? "text-success" : session.profit < 0 ? "text-destructive" : ""}`}>
                      {session.profit > 0 ? "+" : ""}{session.profit}
                    </p>
                    <div className="flex items-center justify-end gap-1 text-xs text-muted-foreground mt-0.5">
                      <Clock className="w-3 h-3" />
                      {calculateDuration(session.created_at, session.ended_at)}
                    </div>
                  </>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
};

export default RecentSessions;
