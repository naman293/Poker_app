import { useState } from "react";
import Sidebar from "@/components/dashboard/Sidebar";
import WelcomeBanner from "@/components/dashboard/WelcomeBanner";
import GameActions from "@/components/dashboard/GameActions";
import RecentSessions from "@/components/dashboard/RecentSessions";
import LeaderboardPreview from "@/components/dashboard/LeaderboardPreview";
import ProfilePanel from "@/components/dashboard/ProfilePanel";

const Index = () => {
  const [activeTab, setActiveTab] = useState("home");

  return (
    <div className="flex min-h-screen">
      <Sidebar activeTab={activeTab} onTabChange={setActiveTab} />

      {/* Main content */}
      <main className="flex-1 p-6 overflow-y-auto">
        <div className="max-w-4xl mx-auto space-y-6">
          <WelcomeBanner />
          <GameActions />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <RecentSessions />
            <LeaderboardPreview />
          </div>
        </div>
      </main>

      {/* Right panel */}
      <ProfilePanel />
    </div>
  );
};

export default Index;
