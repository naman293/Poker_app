import { motion } from "framer-motion";
import { Trophy, Flame, Target, TrendingUp, LogOut, LogIn, UserPlus } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { useState } from "react";
import { EmojiManagerDialog } from "./EmojiManagerDialog";

const ProfilePanel = () => {
  const { profile, user, signOut, loading } = useAuth();
  const navigate = useNavigate();
  const [showEmojiDialog, setShowEmojiDialog] = useState(false);

  const username = profile?.username || user?.user_metadata?.full_name || "Player";
  const initials = username.substring(0, 2).toUpperCase();
  const avatarUrl = profile?.avatar_url || user?.user_metadata?.avatar_url;
  const joinDate = profile?.created_at
    ? new Date(profile.created_at).toLocaleDateString(undefined, { month: "long", year: "numeric" })
    : "Recently";

  return (
    <aside className="w-72 border-l border-border p-5 flex flex-col gap-5 overflow-y-auto shrink-0">
      {/* Profile / Auth card */}
      <motion.div
        className="glass-card p-5 text-center relative"
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 0.3 }}
      >
        {loading ? (
          <div className="flex flex-col items-center gap-3 py-2">
            <div className="w-16 h-16 rounded-full bg-muted animate-pulse mx-auto" />
            <div className="h-4 w-24 bg-muted animate-pulse rounded" />
          </div>
        ) : user ? (
          /* ── LOGGED IN ── */
          <>
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={username}
                className="w-16 h-16 rounded-full mx-auto mb-3 object-cover ring-2 ring-primary/40"
              />
            ) : (
              <div className="w-16 h-16 rounded-full bg-gradient-to-br from-primary to-accent mx-auto mb-3 flex items-center justify-center text-primary-foreground text-xl font-bold font-heading">
                {initials}
              </div>
            )}
            <h3 className="font-heading font-semibold truncate px-2">{username}</h3>
            <p className="text-xs text-muted-foreground mt-1">Joined {joinDate}</p>
            <Button
              variant="ghost"
              size="sm"
              onClick={signOut}
              className="absolute top-2 right-2 h-8 w-8 p-0 text-muted-foreground hover:text-destructive"
              title="Sign Out"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </>
        ) : (
          /* ── LOGGED OUT ── */
          <div className="flex flex-col items-center gap-4 py-2">
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-muted/50 to-muted border-2 border-dashed border-border/60 mx-auto flex items-center justify-center">
              <span className="text-2xl text-muted-foreground">?</span>
            </div>
            <div>
              <h3 className="font-heading font-semibold text-muted-foreground">Not signed in</h3>
              <p className="text-xs text-muted-foreground mt-1">Sign in to track your games</p>
            </div>
            <div className="flex flex-col gap-2 w-full">
              <Button
                variant="glow"
                size="sm"
                className="w-full"
                onClick={() => navigate("/auth")}
              >
                <LogIn className="w-4 h-4 mr-1.5" />
                Sign In
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => navigate("/auth?mode=signup")}
              >
                <UserPlus className="w-4 h-4 mr-1.5" />
                Create Account
              </Button>
            </div>
          </div>
        )}
      </motion.div>

      {/* Quick stats — only when logged in */}
      {user && (
        <motion.div
          className="glass-card p-4"
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.4 }}
        >
          <h4 className="text-sm font-heading font-semibold mb-3">Your Stats</h4>
          <div className="grid grid-cols-2 gap-3">
            <div className="text-center p-2 rounded-lg bg-muted/50 border border-primary/10">
              <Target className="w-4 h-4 text-primary mx-auto mb-1" />
              <p className="text-lg font-bold font-heading">{profile?.total_sessions || 0}</p>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Sessions</p>
            </div>
            <div className="text-center p-2 rounded-lg bg-muted/50 border border-primary/10">
              <Trophy className="w-4 h-4 text-accent mx-auto mb-1" />
              <p className="text-lg font-bold font-heading">{profile?.total_winnings || 0}</p>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Winnings</p>
            </div>
            <div className="text-center p-2 rounded-lg bg-muted/50 border border-primary/10">
              <TrendingUp className="w-4 h-4 text-success mx-auto mb-1" />
              <p className="text-lg font-bold font-heading">0%</p>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Win Rate</p>
            </div>
            <div className="text-center p-2 rounded-lg bg-muted/50 border border-primary/10">
              <Flame className="w-4 h-4 text-destructive mx-auto mb-1" />
              <p className="text-lg font-bold font-heading">0</p>
              <p className="text-[10px] text-muted-foreground uppercase tracking-wider">Streak</p>
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            className="w-full mt-4 text-xs font-heading font-semibold border-primary/20 hover:bg-primary/10"
            onClick={() => setShowEmojiDialog(true)}
          >
            <Flame className="w-3.5 h-3.5 mr-1.5 text-orange-500" />
            Manage Custom Emojis
          </Button>
        </motion.div>
      )}

      {/* Friends section */}
      <motion.div
        className="glass-card p-4"
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 0.5 }}
      >
        <h4 className="text-sm font-heading font-semibold mb-3">Friends Online</h4>
        {user ? (
          <div className="space-y-2">
            {["Alex", "Jordan", "Sam", "Casey"].map((name) => (
              <div key={name} className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-full bg-secondary flex items-center justify-center text-xs font-medium">
                  {name[0]}
                </div>
                <span className="text-sm flex-1">{name}</span>
                <div className="w-2 h-2 rounded-full bg-success animate-pulse" />
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground italic text-center py-2">
            Sign in to see your friends
          </p>
        )}
      </motion.div>
      <EmojiManagerDialog open={showEmojiDialog} onOpenChange={setShowEmojiDialog} />
    </aside>
  );
};

export default ProfilePanel;
