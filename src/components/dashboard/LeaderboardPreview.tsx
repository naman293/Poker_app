import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Trophy, Crown, Loader2, PartyPopper } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery } from "@tanstack/react-query";

interface LeaderData {
  name: string;
  profit: number;
  rank: number;
  isMe: boolean;
  avatarChar: string;
}

const rankColors: Record<number, string> = {
  1: "text-gold",
  2: "text-muted-foreground",
  3: "text-warning",
};

const LeaderboardPreview = () => {
  const { user } = useAuth();
  const { data, isLoading: loading } = useQuery({
    queryKey: ['leaderboardPreview', user?.id],
    queryFn: async () => {
      if (!user) return { leaders: [], tableName: "" };

      // 1. Get sessions the user has played in
      const { data: userSessions } = await supabase
        .from("session_players")
        .select("session_id")
        .eq("player_id", user.id);

      if (!userSessions || userSessions.length === 0) return { leaders: [], tableName: "" };
      const sessionIds = userSessions.map(s => s.session_id);
      if (sessionIds.length === 0) return { leaders: [], tableName: "" };

      // 2. Find the most recently completed one
      const { data: recentSession, error: rsError } = await supabase
        .from("sessions")
        .select("id, config")
        .eq("status", "completed")
        .in("id", sessionIds)
        .order("ended_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (rsError || !recentSession) return { leaders: [], tableName: "" };

      const tableName = recentSession.config?.tableName || "Recent Session";
      const buyIn = recentSession.config?.startingChips || 1000;

      // 3. getting all players for this session
      const { data: players, error: plError } = await supabase
        .from("session_players")
        .select("player_name, player_id, chips")
        .eq("session_id", recentSession.id);

      if (plError || !players) return { leaders: [], tableName: "" };

      const ranked = players
        .map(p => ({
          name: p.player_id === user.id ? "You" : p.player_name,
          profit: (p.chips || 0) - buyIn,
          isMe: p.player_id === user.id,
          avatarChar: p.player_name.charAt(0).toUpperCase()
        }))
        .sort((a, b) => b.profit - a.profit)
        .map((p, i) => ({ ...p, rank: i + 1 }));

      return { leaders: ranked.slice(0, 5), tableName };
    },
    enabled: !!user,
    staleTime: 1000 * 60 * 5, // 5 min cache
  });

  const leaders = data?.leaders || [];
  const tableName = data?.tableName || "";

  if (loading && leaders.length === 0) {
    return (
      <div>
        <h2 className="text-lg font-heading font-semibold mb-4 text-glow">Latest Leaderboard</h2>
        <div className="flex items-center justify-center p-8 glass-card">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </div>
      </div>
    );
  }

  if (leaders.length === 0) {
    return (
      <div>
        <h2 className="text-lg font-heading font-semibold mb-4 text-glow">Latest Leaderboard</h2>
        <div className="glass-card flex flex-col items-center justify-center p-8 text-center text-muted-foreground gap-2">
          <PartyPopper className="w-8 h-8 opacity-20 mb-2" />
          <p className="text-sm">Complete a game to see your rankings!</p>
        </div>
      </div>
    )
  }

  return (
    <div>
      <div className="flex justify-between items-end mb-4">
        <h2 className="text-lg font-heading font-semibold text-glow">
          {tableName} Rankings
        </h2>
        <span className="text-xs text-muted-foreground uppercase tracking-widest font-semibold flex items-center gap-1">
          <Trophy className="w-3 h-3 text-gold" /> Latest
        </span>
      </div>
      <div className="glass-card overflow-hidden">
        {leaders.map((leader, i) => (
          <motion.div
            key={leader.name + String(i)}
            className={`flex items-center gap-3 px-4 py-3 ${i < leaders.length - 1 ? "border-b border-border/50" : ""} ${leader.isMe ? "bg-primary/5" : ""}`}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.5 + i * 0.08 }}
          >
            <span className={`text-sm font-bold font-heading w-6 ${rankColors[leader.rank] || "text-muted-foreground"}`}>
              #{leader.rank}
            </span>
            {leader.rank === 1 && <Crown className="w-4 h-4 text-gold" />}
            <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center text-xs font-medium">
              {leader.avatarChar}
            </div>
            <span className="flex-1 text-sm font-medium">{leader.name}</span>
            <span className={`text-sm font-semibold font-heading ${leader.profit > 0 ? "text-success" : leader.profit < 0 ? "text-destructive" : ""}`}>
              {leader.profit > 0 ? "+" : ""}{leader.profit.toLocaleString()}
            </span>
          </motion.div>
        ))}
      </div>
    </div>
  );
};

export default LeaderboardPreview;
