import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { TrendingUp, TrendingDown, Clock, Loader2, Play, Trash2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { deleteSession } from "@/services/sessionService";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useQuery, useQueryClient } from "@tanstack/react-query";

interface SessionData {
  id: string;
  created_at: string;
  ended_at: string | null;
  status: string;
  config: Record<string, unknown>;
  hostId: string;
  profit: number;
  playersCount: number;
}

const RecentSessions = ({ limit = 5 }: { limit?: number }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: sessions = [], isLoading: loading } = useQuery({
    queryKey: ['recentSessions', user?.id, limit],
    queryFn: async () => {
      if (!user) return [];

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
            hostId,
            session_players (count)
          )
        `)
        .eq("player_id", user.id)
        .order("joined_at", { ascending: false })
        .limit(limit);

      if (error) return [];

      const formatted: SessionData[] = data.map((row: Record<string, unknown>) => {
        const sess = Array.isArray(row.sessions) ? row.sessions[0] : row.sessions;
        const sessObj = sess as Record<string, unknown>;
        const config = sessObj?.config as Record<string, unknown> | undefined;
        const buyIn = Number(config?.startingChips) || 1000;
        const sessionPlayers = sessObj?.session_players as { count: number }[] | undefined;
        return {
          id: String(sessObj.id),
          created_at: String(sessObj.created_at),
          ended_at: sessObj.ended_at ? String(sessObj.ended_at) : null,
          status: String(sessObj.status),
          config: config || {},
          hostId: String(sessObj.hostId),
          profit: Number(row.chips || 0) - buyIn,
          playersCount: sessionPlayers?.[0]?.count || 0,
        };
      });

      return Array.from(new Map(formatted.map(item => [item.id, item])).values());
    },
    enabled: !!user,
    staleTime: 1000 * 60 * 5, // Cache for 5 minutes (will instantly show old data on refresh, then background update)
  });

  const handleDelete = async (sessionId: string) => {
    try {
      await deleteSession(sessionId);
      queryClient.setQueryData(['recentSessions', user?.id, limit], (old: SessionData[] | undefined) =>
        old ? old.filter(s => s.id !== sessionId) : []
      );
      toast.success("Session deleted successfully");
    } catch (err: unknown) {
      toast.error("Failed to delete session: " + (err instanceof Error ? err.message : String(err)));
    }
  };

  const calculateDuration = (start: string, end: string | null) => {
    if (!end) return "Active";
    const ms = new Date(end).getTime() - new Date(start).getTime();
    if (ms <= 0) return "< 1m";
    const mins = Math.floor(ms / 60000);
    const hrs = Math.floor(mins / 60);
    if (hrs > 0) return `${hrs}h ${mins % 60}m`;
    return `${mins}m`;
  };

  if (loading && sessions.length === 0) {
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
        <AnimatePresence initial={false}>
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
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9, height: 0, marginBottom: 0, padding: 0, borderWidth: 0, overflow: 'hidden' }}
                transition={{ delay: i * 0.05, duration: 0.2 }}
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
                    <p className="text-sm font-medium">{String(session.config?.tableName || "Poker Table")}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(session.created_at).toLocaleDateString()} · {session.playersCount} players
                    </p>
                  </div>
                </div>
                <div className="text-right flex items-center justify-end gap-3">
                  {isActive ? (
                    <>
                      <span className="text-xs font-bold uppercase tracking-wider text-primary">In Progress</span>
                      {session.hostId === user?.id && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10 -mr-2"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(session.id);
                          }}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </>
                  ) : (
                    <div>
                      <p className={`text-sm font-semibold font-heading ${session.profit > 0 ? "text-success" : session.profit < 0 ? "text-destructive" : ""}`}>
                        {session.profit > 0 ? "+" : ""}{session.profit}
                      </p>
                      <div className="flex items-center justify-end gap-1 text-xs text-muted-foreground mt-0.5">
                        <Clock className="w-3 h-3" />
                        {calculateDuration(session.created_at, session.ended_at)}
                      </div>
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default RecentSessions;
