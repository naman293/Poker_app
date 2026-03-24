import { Home, Gamepad2, BarChart3, User, Settings, Trophy, LogOut } from "lucide-react";
import { motion } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";

interface SidebarProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
}

const navItems = [
  { id: "home", icon: Home, label: "Dashboard" },
  { id: "games", icon: Gamepad2, label: "My Games" },
  { id: "stats", icon: BarChart3, label: "Stats" },
  { id: "leaderboard", icon: Trophy, label: "Leaderboard" },
  { id: "profile", icon: User, label: "Profile" },
  { id: "settings", icon: Settings, label: "Settings" },
];

const Sidebar = ({ activeTab, onTabChange }: SidebarProps) => {
  const { user, profile, signOut } = useAuth();
  const navigate = useNavigate();

  const username = profile?.username || user?.user_metadata?.full_name || "Player";
  const initials = username.substring(0, 2).toUpperCase();
  const avatarUrl = profile?.avatar_url || user?.user_metadata?.avatar_url;

  return (
    <aside className="w-64 shrink-0 h-screen flex flex-col border-r border-sidebar-border bg-sidebar sticky top-0 overflow-y-auto">
      {/* Logo */}
      <div className="px-6 py-8 border-b border-sidebar-border/60">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center text-xl shadow-lg shadow-primary/20 shrink-0 text-white">
            🂱
          </div>
          <div>
            <h1 className="text-xl font-heading font-bold leading-tight text-white">
              TableTales
            </h1>
            <p className="text-[10px] text-primary font-medium tracking-widest uppercase">Premium Club</p>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex flex-col gap-1 p-3 flex-1 pt-4">
        {navItems.map((item, idx) => (
          <motion.button
            key={item.id}
            className={`nav-item ${activeTab === item.id ? "active" : ""}`}
            onClick={() => onTabChange(item.id)}
            whileHover={{ x: 2 }}
            whileTap={{ scale: 0.98 }}
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: idx * 0.06 }}
            title={item.label}
          >
            <item.icon className="w-4.5 h-4.5 shrink-0" style={{ width: '18px', height: '18px' }} />
            <span>{item.label}</span>
          </motion.button>
        ))}
      </nav>

      {/* VIP Status Banner */}
      <div className="p-4 pt-4 mt-auto">
        <div className="rounded-2xl bg-gradient-to-br from-primary to-amber-600 p-4 relative overflow-hidden group">
          <div className="relative z-10">
            <p className="text-[10px] font-bold text-white/80 uppercase tracking-tighter">VIP Status</p>
            <h3 className="text-sm font-bold text-white mb-3">Upgrade to Pro</h3>
            <button className="w-full py-1.5 bg-white text-primary font-bold rounded-lg text-[10px] hover:bg-opacity-90 transition-all">
              Get Full Access
            </button>
          </div>
          <div className="absolute -right-4 -top-4 opacity-10 transform group-hover:scale-110 transition-transform select-none">
            <Trophy className="w-24 h-24" />
          </div>
        </div>
      </div>

      {/* User profile strip at bottom */}
      <div className="px-4 py-4 border-t border-sidebar-border/60 mt-auto">
        {user ? (
          <div className="flex items-center gap-3">
            {avatarUrl ? (
              <img src={avatarUrl} alt={username} className="w-8 h-8 rounded-full object-cover ring-1 ring-yellow-500/30" />
            ) : (
              <div className="w-8 h-8 rounded-full gold-gradient flex items-center justify-center text-xs font-bold font-heading text-amber-950 shrink-0">
                {initials}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold truncate text-sidebar-accent-foreground">{username}</p>
              <p className="text-[10px] text-sidebar-foreground/50">Online</p>
            </div>
            <button
              onClick={signOut}
              className="text-sidebar-foreground/40 hover:text-destructive transition-colors p-1"
              title="Sign Out"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button
            onClick={() => navigate("/auth")}
            className="w-full text-xs text-sidebar-foreground/60 hover:text-gold transition-colors text-left"
          >
            Sign in to play →
          </button>
        )}
      </div>
    </aside>
  );
};

export default Sidebar;
