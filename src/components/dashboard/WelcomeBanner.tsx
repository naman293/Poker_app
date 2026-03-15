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
    <div className="space-y-6">
      {/* Hero Banner */}
      <motion.div
        className="relative rounded-2xl overflow-hidden"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        {/* Background */}
        <div
          className="absolute inset-0"
          style={{
            background: `
              radial-gradient(ellipse at 80% 50%, hsl(38 85% 55% / 0.12) 0%, transparent 60%),
              radial-gradient(ellipse at 20% 80%, hsl(152 55% 48% / 0.08) 0%, transparent 50%),
              linear-gradient(135deg, hsl(228 32% 11%) 0%, hsl(230 35% 8%) 100%)
            `,
          }}
        />
        {/* Decorative suit symbols */}
        <div className="absolute right-8 top-1/2 -translate-y-1/2 text-8xl opacity-[0.04] select-none pointer-events-none font-heading">
          ♠♥♦♣
        </div>
        <div className="absolute inset-0 border border-white/5 rounded-2xl" />

        <div className="relative z-10 px-8 py-8 flex items-center justify-between gap-6">
          <div className="flex-1">
            <p className="text-xs text-amber-400/70 uppercase tracking-widest mb-2 font-semibold">
              {user ? "Welcome back" : "Welcome to"}
            </p>
            <motion.h1
              className="text-3xl font-heading font-bold mb-2 leading-tight"
              style={{ color: 'hsl(45 95% 72%)' }}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.15 }}
            >
              {user && username ? `${username.split(" ")[0]}, ready to play?` : "TableTales"}
            </motion.h1>
            <motion.p
              className="text-muted-foreground text-sm max-w-md"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.25 }}
            >
              {user
                ? `Your private Texas Hold'em league. Create a table or jump into a friend's game.`
                : "Sign in to track wins, climb the leaderboard, and host private tables."}
            </motion.p>
            <motion.div
              className="flex gap-3 mt-5"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.4 }}
            >
              {user ? (
                <button
                  className="gold-button px-5 py-2.5 rounded-xl text-sm font-semibold text-amber-950 flex items-center gap-2"
                  onClick={() => document.getElementById("quick-play-section")?.scrollIntoView({ behavior: "smooth" })}
                >
                  <Play className="w-4 h-4" />
                  Start Playing
                </button>
              ) : (
                <>
                  <button
                    className="gold-button px-5 py-2.5 rounded-xl text-sm font-semibold text-amber-950 flex items-center gap-2"
                    onClick={() => navigate("/auth")}
                  >
                    <LogIn className="w-4 h-4" />
                    Sign In
                  </button>
                  <Button variant="outline" size="sm" className="h-10 px-5 border-border/50 hover:border-amber-500/30" onClick={() => navigate("/auth?mode=signup")}>
                    Create Account
                  </Button>
                </>
              )}
            </motion.div>
          </div>
        </div>
      </motion.div>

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
