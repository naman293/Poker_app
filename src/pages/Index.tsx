import { useState } from "react";
import Sidebar from "@/components/dashboard/Sidebar";
import WelcomeBanner from "@/components/dashboard/WelcomeBanner";
import GameActions from "@/components/dashboard/GameActions";
import RecentSessions from "@/components/dashboard/RecentSessions";
import LeaderboardPreview from "@/components/dashboard/LeaderboardPreview";
import Leaderboard from "@/components/dashboard/Leaderboard";
import ProfilePanel from "@/components/dashboard/ProfilePanel";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2, BarChart3 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { motion } from "framer-motion";

const Index = () => {
  const [activeTab, setActiveTabState] = useState(() => {
    return localStorage.getItem("tabletales-active-tab") || "home";
  });
  const [isSavingDetails, setIsSavingDetails] = useState(false);
  const [displayName, setDisplayName] = useState("");

  const { user, profile } = useAuth();

  const setActiveTab = (tab: string) => {
    setActiveTabState(tab);
    localStorage.setItem("tabletales-active-tab", tab);
  };

  const renderContent = () => {
    switch (activeTab) {
      case "games":
        return (
          <div className="max-w-4xl mx-auto space-y-6">
            <WelcomeBanner />
            <RecentSessions limit={50} />
          </div>
        );
      case "stats":
        return (
          <div className="max-w-4xl mx-auto space-y-6">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
                <BarChart3 className="w-5 h-5 text-blue-400" />
              </div>
              <div>
                <h1 className="text-2xl font-heading font-bold" style={{ color: 'hsl(45 95% 78%)' }}>Career Stats</h1>
                <p className="text-xs text-muted-foreground">Track your poker journey</p>
              </div>
            </div>
            <motion.div
              className="premium-card p-10 flex flex-col items-center justify-center min-h-[220px] border-blue-500/10"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <BarChart3 className="w-12 h-12 text-blue-400/30 mb-4" />
              <h3 className="text-lg font-heading font-semibold mb-2" style={{ color: 'hsl(45 95% 70%)' }}>Keep Playing!</h3>
              <p className="text-muted-foreground text-sm text-center max-w-xs">
                Detailed VPIP, PFR, and C-Bet% career tracking coming soon. Play more games to unlock your stats!
              </p>
            </motion.div>
          </div>
        );
      case "leaderboard":
        return (
          <div className="max-w-4xl mx-auto space-y-6">
            <Leaderboard />
          </div>
        );
      case "settings":
        return (
          <div className="max-w-2xl mx-auto space-y-6">
            <div className="mb-6">
              <h1 className="text-2xl font-heading font-bold" style={{ color: 'hsl(45 95% 78%)' }}>Settings</h1>
              <p className="text-xs text-muted-foreground mt-1">Manage your account preferences</p>
            </div>
            <motion.div className="premium-card p-6" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
              <h2 className="text-base font-heading font-semibold mb-4 pb-3 border-b border-border/50" style={{ color: 'hsl(45 95% 72%)' }}>
                Profile Identity
              </h2>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground uppercase tracking-wider">Display Name</Label>
                  <div className="flex gap-2">
                    <Input
                      placeholder={profile?.username || user?.user_metadata?.full_name || "Enter a username"}
                      className="bg-muted/30 border-border/40 focus:border-amber-500/50"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                    />
                    <Button
                      disabled={isSavingDetails || !displayName.trim() || displayName === profile?.username}
                      onClick={async () => {
                        if (!displayName.trim() || !user) return;
                        setIsSavingDetails(true);
                        try {
                          const { error } = await supabase.auth.updateUser({ data: { full_name: displayName.trim() } });
                          if (error) throw error;
                          await supabase.from("profiles").update({ username: displayName.trim() }).eq("id", user.id);
                          toast.success("Profile updated!");
                          setDisplayName("");
                        } catch (err: unknown) {
                          toast.error(err instanceof Error ? err.message : String(err));
                        } finally {
                          setIsSavingDetails(false);
                        }
                      }}
                      className="gold-button rounded-lg px-4 text-amber-950 font-semibold shrink-0"
                    >
                      {isSavingDetails ? <Loader2 className="w-4 h-4 animate-spin" /> : "Save"}
                    </Button>
                  </div>
                  <p className="text-[10px] text-muted-foreground">This name will be visible to other players.</p>
                </div>
              </div>
            </motion.div>
          </div>
        );
      case "profile":
        return (
          <div className="max-w-4xl mx-auto">
            <div className="block lg:hidden">
              <ProfilePanel />
            </div>
            <div className="hidden lg:block">
              <motion.div className="premium-card p-10 text-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <p className="text-muted-foreground text-sm">Your profile is shown in the right panel.</p>
              </motion.div>
            </div>
          </div>
        );
      case "home":
      default:
        return (
          <div className="max-w-5xl mx-auto space-y-8">
            <WelcomeBanner />
            <GameActions />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <RecentSessions limit={5} />
              <LeaderboardPreview />
            </div>
          </div>
        );
    }
  };

  return (
    <div className="flex min-h-screen">
      <Sidebar activeTab={activeTab} onTabChange={setActiveTab} />

      {/* Main content */}
      <main className="flex-1 p-6 lg:p-8 overflow-y-auto min-h-screen"
        style={{ background: "linear-gradient(160deg, hsl(230 35% 7%) 0%, hsl(228 32% 8%) 100%)" }}>
        {renderContent()}
      </main>

      {/* Right panel — only on large screens */}
      <div className="hidden lg:block">
        <ProfilePanel />
      </div>
    </div>
  );
};

export default Index;
