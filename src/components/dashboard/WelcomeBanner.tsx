import { Button } from "@/components/ui/button";
import { Play, LogIn, TrendingUp, Target, Trophy, Zap } from "lucide-react";
import { motion } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";

const WelcomeBanner = () => {
  const { user, profile } = useAuth();
  const navigate = useNavigate();

  const username = profile?.username ||
    user?.user_metadata?.full_name ||
    user?.email?.split("@")[0] ||
    null;

  const { data: statsData } = useQuery({
    queryKey: ['welcomeStats', user?.id],
    queryFn: async () => {
      if (!user) return null;
      const { data } = await supabase
        .from("session_players")
        .select(`chips, sessions!inner ( status, config )`)
        .eq("player_id", user.id)
        .eq("sessions.status", "completed");
      if (!data || data.length === 0) return { sessions: 0, winnings: 0, winRate: 0 };
      let wins = 0, totalWinnings = 0;
      data.forEach((row: Record<string, unknown>) => {
        const sess = Array.isArray(row.sessions) ? row.sessions[0] : row.sessions;
        const config = (sess as Record<string, unknown>)?.config as Record<string, unknown> | undefined;
        const buyIn = Number(config?.startingChips || 1000);
        const chips = Number(row.chips || 0);
        const profit = chips - buyIn;
        totalWinnings += profit;
        if (profit > 0) wins++;
      });
      return {
        sessions: data.length,
        winnings: totalWinnings,
        winRate: Math.round((wins / data.length) * 100),
      };
    },
    enabled: !!user,
    staleTime: 1000 * 60 * 5,
  });

  const stats = [
    {
      label: "Total Sessions",
      value: statsData?.sessions ?? 0,
      icon: Target,
      color: "text-blue-400",
      bg: "bg-blue-500/10",
      border: "border-blue-500/20",
    },
    {
      label: "Net Chips",
      value: (statsData?.winnings ?? 0) >= 0
        ? `+${statsData?.winnings ?? 0}`
        : `${statsData?.winnings ?? 0}`,
      icon: TrendingUp,
      color: (statsData?.winnings ?? 0) >= 0 ? "text-emerald-400" : "text-red-400",
      bg: (statsData?.winnings ?? 0) >= 0 ? "bg-emerald-500/10" : "bg-red-500/10",
      border: (statsData?.winnings ?? 0) >= 0 ? "border-emerald-500/20" : "border-red-500/20",
    },
    {
      label: "Win Rate",
      value: `${statsData?.winRate ?? 0}%`,
      icon: Zap,
      color: "text-amber-400",
      bg: "bg-amber-500/10",
      border: "border-amber-500/20",
    },
    {
      label: "Rank",
      value: profile?.total_sessions ? (profile.total_sessions > 20 ? "Diamond" : profile.total_sessions > 10 ? "Gold" : "Silver") : "Rookie",
      icon: Trophy,
      color: "text-yellow-400",
      bg: "bg-yellow-500/10",
      border: "border-yellow-500/20",
    },
  ];

  return (
    <div className="space-y-8">
      {/* Dashboard Header - Simplified to match Stitch design */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-3xl font-heading font-bold text-white mb-1">Player Dashboard</h2>
          <p className="text-muted-foreground text-sm">
            {user && username ? `Welcome back, ${username.split(" ")[0]}. Your win rate is up 2.4% this week.` : "Sign in to track wins and host private tables."}
          </p>
        </div>
        
        <div className="flex gap-3">
          {user ? (
            <button
              className="gold-button px-6 py-3 rounded-xl font-bold flex items-center gap-2 shadow-lg shadow-amber-900/20"
              onClick={() => navigate("/game")}
            >
              <Play className="w-5 h-5" />
              Join High Stakes Table
            </button>
          ) : (
            <button
              className="gold-button px-6 py-3 rounded-xl font-bold flex items-center gap-2 shadow-lg shadow-amber-900/20"
              onClick={() => navigate("/auth")}
            >
              <LogIn className="w-5 h-5" />
              Sign In to Play
            </button>
          )}
        </div>
      </div>

      {/* Stats Row */}
      {user && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {stats.map((stat, idx) => (
            <motion.div
              key={stat.label}
              className={`stat-card border ${stat.border}`}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 + idx * 0.08 }}
            >
              <div className={`w-8 h-8 rounded-lg ${stat.bg} flex items-center justify-center mb-2`}>
                <stat.icon className={`w-4 h-4 ${stat.color}`} />
              </div>
              <p className={`text-xl font-heading font-bold ${stat.color}`}>{stat.value}</p>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">{stat.label}</p>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
};

export default WelcomeBanner;
