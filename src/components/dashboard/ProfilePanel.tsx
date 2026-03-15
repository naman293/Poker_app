import { motion } from "framer-motion";
import { Trophy, Flame, Target, TrendingUp, LogOut, LogIn, UserPlus, Crown, Star } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import { EmojiManagerDialog } from "./EmojiManagerDialog";
import { supabase } from "@/lib/supabase";
import { useQuery } from "@tanstack/react-query";

const RANK_LABELS = [
  { threshold: 30, label: "Diamond", color: "text-cyan-300", icon: "💎" },
  { threshold: 15, label: "Platinum", color: "text-slate-300", icon: "🏅" },
  { threshold: 5, label: "Gold", color: "text-yellow-400", icon: "🥇" },
  { threshold: 0, label: "Silver", color: "text-gray-300", icon: "🥈" },
];

function getRank(sessions: number) {
  return RANK_LABELS.find((r) => sessions >= r.threshold) ?? RANK_LABELS[RANK_LABELS.length - 1];
}

const ProfilePanel = () => {
  const { profile, user, signOut, loading } = useAuth();
  const navigate = useNavigate();
  const [showEmojiDialog, setShowEmojiDialog] = useState(false);
  const [onlineFriends, setOnlineFriends] = useState<Set<string>>(new Set());

  const { data: statsData } = useQuery({
    queryKey: ['profileStats', user?.id],
    queryFn: async () => {
      if (!user) return { winRate: 0, streak: 0 };
      const { data } = await supabase
        .from("session_players")
        .select(`chips, joined_at, sessions!inner ( status, config, ended_at )`)
        .eq("player_id", user.id)
        .eq("sessions.status", "completed")
        .order("joined_at", { ascending: false });

      if (!data || data.length === 0) return { winRate: 0, streak: 0 };
      let wins = 0, currentStreak = 0;
      let streakBroken = false;
      data.forEach((row: Record<string, unknown>) => {
        const sess = Array.isArray(row.sessions) ? row.sessions[0] : row.sessions;
        const config = (sess as Record<string, unknown>)?.config as Record<string, unknown> | undefined;
        const buyIn = Number(config?.startingChips || 1000);
        const chips = Number(row.chips || 0);
        if (chips - buyIn > 0) {
          wins++;
          if (!streakBroken) currentStreak++;
        } else {
          streakBroken = true;
        }
      });
      return { winRate: Math.round((wins / data.length) * 100), streak: currentStreak };
    },
    enabled: !!user,
    staleTime: 1000 * 60 * 5,
  });

  const { data: friends = [] } = useQuery({
    queryKey: ['profileFriends', user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data: mySessions } = await supabase.from("session_players").select("session_id").eq("player_id", user.id);
      if (!mySessions || mySessions.length === 0) return [];
      const { data: players } = await supabase.from("session_players").select("player_id, player_name").in("session_id", mySessions.map((s) => s.session_id)).neq("player_id", user.id);
      if (!players) return [];
      return Array.from(new Map(players.map((p) => [p.player_id, { id: p.player_id, name: p.player_name }])).values()).slice(0, 8);
    },
    enabled: !!user,
    staleTime: 1000 * 60 * 5,
  });

  const winRate = statsData?.winRate || 0;
  const streak = statsData?.streak || 0;
  const sessions = profile?.total_sessions || 0;
  const rank = getRank(sessions);

  useEffect(() => {
    if (!user) return;
    const ch = supabase.channel("global_lobby", { config: { presence: { key: user.id } } });
    ch.on("presence", { event: "sync" }, () => setOnlineFriends(new Set(Object.keys(ch.presenceState()))))
      .subscribe(async (status) => { if (status === "SUBSCRIBED") await ch.track({ userId: user.id }); });
    return () => { supabase.removeChannel(ch); };
  }, [user]);

  const username = profile?.username || user?.user_metadata?.full_name || "Player";
  const initials = username.substring(0, 2).toUpperCase();
  const avatarUrl = profile?.avatar_url || user?.user_metadata?.avatar_url;
  const joinDate = profile?.created_at
    ? new Date(profile.created_at).toLocaleDateString(undefined, { month: "long", year: "numeric" })
    : "Recently";

  return (
    <aside className="w-72 border-l border-border/50 flex flex-col gap-4 overflow-y-auto shrink-0 bg-card/30 backdrop-blur-sm p-4">

      {/* Profile Card */}
      <motion.div
        className="premium-card p-5 text-center relative"
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 0.1 }}
      >
        {loading ? (
          <div className="flex flex-col items-center gap-3 py-2">
            <div className="w-16 h-16 rounded-full bg-muted animate-pulse mx-auto" />
            <div className="h-4 w-24 bg-muted animate-pulse rounded" />
          </div>
        ) : user ? (
          <>
            <Button variant="ghost" size="sm" onClick={signOut}
              className="absolute top-2 right-2 h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
              title="Sign Out">
              <LogOut className="h-3.5 w-3.5" />
            </Button>

            {/* Avatar with glow ring */}
            <div className="relative inline-block mb-3">
              <div className="w-16 h-16 rounded-full gold-gradient p-0.5 shadow-lg" style={{ boxShadow: '0 0 20px hsl(38 85% 55% / 0.3)' }}>
                {avatarUrl ? (
                  <img src={avatarUrl} alt={username} className="w-full h-full rounded-full object-cover" />
                ) : (
                  <div className="w-full h-full rounded-full bg-card flex items-center justify-center text-xl font-bold font-heading" style={{ color: 'hsl(38 85% 55%)' }}>
                    {initials}
                  </div>
                )}
              </div>
              {/* Online dot */}
              <div className="absolute bottom-0 right-0 w-4 h-4 rounded-full bg-emerald-400 border-2 border-card" style={{ animation: 'goldPulse 2s ease-in-out infinite' }} />
            </div>

            <h3 className="font-heading font-semibold truncate px-2" style={{ color: 'hsl(45 95% 80%)' }}>{username}</h3>
            <div className={`flex items-center justify-center gap-1 mt-1 ${rank.color}`}>
              <span className="text-sm">{rank.icon}</span>
              <span className="text-[11px] font-semibold">{rank.label}</span>
            </div>
            <p className="text-[10px] text-muted-foreground mt-1">Member since {joinDate}</p>
          </>
        ) : (
          <div className="flex flex-col items-center gap-3 py-2">
            <div className="w-14 h-14 rounded-full border-2 border-dashed border-border/60 flex items-center justify-center text-2xl">🂠</div>
            <div>
              <h3 className="font-heading font-semibold text-muted-foreground">Not signed in</h3>
              <p className="text-[11px] text-muted-foreground mt-0.5">Sign in to track your games</p>
            </div>
            <div className="flex flex-col gap-2 w-full">
              <Button variant="outline" size="sm" className="w-full border-amber-500/30 text-amber-400 hover:bg-amber-500/10" onClick={() => navigate("/auth")}>
                <LogIn className="w-3.5 h-3.5 mr-1.5" /> Sign In
              </Button>
              <Button variant="ghost" size="sm" className="w-full text-muted-foreground" onClick={() => navigate("/auth?mode=signup")}>
                <UserPlus className="w-3.5 h-3.5 mr-1.5" /> Create Account
              </Button>
            </div>
          </div>
        )}
      </motion.div>

      {/* Stats */}
      {user && (
        <motion.div
          className="premium-card p-4"
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.2 }}
        >
          <h4 className="text-xs uppercase tracking-widest text-muted-foreground mb-3 font-semibold flex items-center gap-1.5">
            <Star className="w-3 h-3 text-amber-400" /> Performance
          </h4>
          <div className="grid grid-cols-2 gap-2">
            {[
              { icon: Target, color: "text-blue-400", val: sessions, label: "Sessions" },
              { icon: Trophy, color: "text-amber-400", val: `${profile?.total_winnings ?? 0}`, label: "Net Chips" },
              { icon: TrendingUp, color: "text-emerald-400", val: `${winRate}%`, label: "Win Rate" },
              { icon: Flame, color: "text-orange-400", val: streak, label: "Streak" },
            ].map(({ icon: Icon, color, val, label }) => (
              <div key={label} className="text-center p-2.5 rounded-xl bg-muted/40 border border-border/40 hover:border-amber-500/20 transition-colors">
                <Icon className={`w-3.5 h-3.5 ${color} mx-auto mb-1`} />
                <p className={`text-base font-bold font-heading ${color}`}>{val}</p>
                <p className="text-[9px] text-muted-foreground uppercase tracking-wider">{label}</p>
              </div>
            ))}
          </div>
          <button
            className="w-full mt-3 px-3 py-1.5 rounded-lg text-[11px] font-semibold border border-amber-500/20 text-amber-400 hover:bg-amber-500/10 transition-colors flex items-center justify-center gap-1.5"
            onClick={() => setShowEmojiDialog(true)}
          >
            <Flame className="w-3 h-3 text-orange-500" /> Manage Custom Emojis
          </button>
        </motion.div>
      )}

      {/* Friends Online */}
      <motion.div
        className="premium-card p-4 flex-1"
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 0.3 }}
      >
        <h4 className="text-xs uppercase tracking-widest text-muted-foreground mb-3 font-semibold flex items-center gap-1.5">
          <Crown className="w-3 h-3 text-amber-400" /> Friends Online
        </h4>
        {user ? (
          <div className="space-y-2">
            {friends.length === 0 && (
              <p className="text-xs text-muted-foreground italic text-center py-2 opacity-60">
                Play some games to make friends!
              </p>
            )}
            {friends.map((friend) => {
              const isOnline = onlineFriends.has(friend.id);
              return (
                <div key={friend.id} className="flex items-center gap-2.5 group">
                  <div className="w-7 h-7 rounded-full bg-secondary flex items-center justify-center text-[11px] font-semibold">
                    {friend.name[0]?.toUpperCase() || "?"}
                  </div>
                  <span className="text-xs flex-1 truncate text-foreground/80 group-hover:text-foreground transition-colors">{friend.name}</span>
                  <div className={`w-2 h-2 rounded-full shrink-0 ${isOnline ? "bg-emerald-400" : "bg-muted-foreground/30"}`} style={isOnline ? { animation: 'goldPulse 2s ease-in-out infinite' } : {}} />
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground italic text-center py-2 opacity-60">Sign in to see friends</p>
        )}
      </motion.div>

      <EmojiManagerDialog open={showEmojiDialog} onOpenChange={setShowEmojiDialog} />
    </aside>
  );
};

export default ProfilePanel;
