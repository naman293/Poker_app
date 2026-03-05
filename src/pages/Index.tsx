import { useState } from "react";
import Sidebar from "@/components/dashboard/Sidebar";
import WelcomeBanner from "@/components/dashboard/WelcomeBanner";
import GameActions from "@/components/dashboard/GameActions";
import RecentSessions from "@/components/dashboard/RecentSessions";
import LeaderboardPreview from "@/components/dashboard/LeaderboardPreview";
import Leaderboard from "@/components/dashboard/Leaderboard";
import ProfilePanel from "@/components/dashboard/ProfilePanel";
import { useAuth } from "@/contexts/AuthContext";
import { Coins, Hand } from "lucide-react";

const Index = () => {
  const [activeTab, setActiveTab] = useState("home");
  const { user } = useAuth();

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
            <h1 className="text-3xl font-heading font-bold mb-6">Career Stats</h1>
            {/* Simple stats block for MVP */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="glass-card p-6 flex flex-col items-center justify-center min-h-[200px] border-primary/20">
                <Hand className="w-12 h-12 text-primary mb-4 opacity-50" />
                <h3 className="text-xl font-heading font-semibold">Keep Playing!</h3>
                <p className="text-muted-foreground text-sm text-center mt-2">
                  Detailed VPIP, PFR, and C-Bet% career tracking is coming in a future update.
                </p>
              </div>
            </div>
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
          <div className="max-w-4xl mx-auto space-y-6">
            <h1 className="text-3xl font-heading font-bold mb-6">Settings</h1>
            <div className="glass-card p-6">
              <p className="text-muted-foreground">Account and game settings coming soon.</p>
            </div>
          </div>
        );
      case "profile":
        return (
          <div className="max-w-4xl mx-auto">
            {/* We show profile panel in main view on mobile if tab is clicked, but right panel is always visible on desktop */}
            <div className="block lg:hidden">
              <ProfilePanel />
            </div>
            <div className="hidden lg:block glass-card p-12 text-center text-muted-foreground">
              Profile details are visible in the side panel.
            </div>
          </div>
        );
      case "home":
      default:
        return (
          <div className="max-w-4xl mx-auto space-y-6">
            <WelcomeBanner />
            <GameActions />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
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
      <main className="flex-1 p-6 overflow-y-auto">
        {renderContent()}
      </main>

      {/* Right panel (always visible on desktop, hidden on mobile unless specifically toggled) */}
      <div className={`hidden lg:block ${activeTab === 'profile' ? 'block' : ''}`}>
        <ProfilePanel />
      </div>
    </div>
  );
};

export default Index;
