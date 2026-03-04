import { Home, Gamepad2, BarChart3, User, Settings, Trophy } from "lucide-react";
import { motion } from "framer-motion";
import GameActions from "./GameActions";
import RecentSessions from "./RecentSessions";
import { useParams } from "react-router-dom";
import { Separator } from "@/components/ui/separator"; // Assuming Separator is from shadcn/ui

interface SidebarProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
}

const navItems = [
  { id: "home", icon: Home, label: "Home" },
  { id: "games", icon: Gamepad2, label: "Games" },
  { id: "stats", icon: BarChart3, label: "Stats" },
  { id: "leaderboard", icon: Trophy, label: "Leaderboard" },
  { id: "profile", icon: User, label: "Profile" },
  { id: "settings", icon: Settings, label: "Settings" },
];

const Sidebar = ({ activeTab, onTabChange }: SidebarProps) => {
  const { code } = useParams();

  return (
    <aside className="w-full md:w-80 h-full flex flex-col gap-6 p-4 border-r border-border/50 bg-background/50 backdrop-blur-xl relative z-10">
      {/* Logo */}
      <motion.div
        className="mb-8 w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center"
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.95 }}
      >
        <Gamepad2 className="w-5 h-5 text-primary" />
      </motion.div>

      {/* Nav */}
      <nav className="flex flex-col gap-2 flex-1">
        {navItems.map((item) => (
          <motion.button
            key={item.id}
            className={`nav-icon ${activeTab === item.id ? "active" : "text-sidebar-foreground"}`}
            onClick={() => onTabChange(item.id)}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            title={item.label}
          >
            <item.icon className="w-5 h-5" />
          </motion.button>
        ))}
      </nav>

      <Separator className="bg-border/50" />
      <GameActions defaultJoinCode={code} />
      <Separator className="bg-border/50" />
    </aside>
  );
};

export default Sidebar;
