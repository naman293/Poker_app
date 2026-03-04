import { motion } from "framer-motion";
import { Trophy, Flame, Target, TrendingUp } from "lucide-react";

const stats = [
  { label: "Sessions", value: "47", icon: Target },
  { label: "Win Rate", value: "62%", icon: TrendingUp },
  { label: "Best Streak", value: "5", icon: Flame },
  { label: "Trophies", value: "3", icon: Trophy },
];

const ProfilePanel = () => {
  return (
    <aside className="w-72 border-l border-border p-5 flex flex-col gap-5 overflow-y-auto">
      {/* Profile card */}
      <motion.div
        className="glass-card p-5 text-center"
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 0.3 }}
      >
        <div className="w-16 h-16 rounded-full bg-gradient-to-br from-primary to-accent mx-auto mb-3 flex items-center justify-center text-primary-foreground text-xl font-bold font-heading">
          TT
        </div>
        <h3 className="font-heading font-semibold">TableTales Player</h3>
        <p className="text-xs text-muted-foreground mt-1">Joined March 2026</p>
      </motion.div>

      {/* Quick stats */}
      <motion.div
        className="glass-card p-4"
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 0.4 }}
      >
        <h4 className="text-sm font-heading font-semibold mb-3">Your Stats</h4>
        <div className="grid grid-cols-2 gap-3">
          {stats.map((stat) => (
            <div key={stat.label} className="text-center p-2 rounded-lg bg-muted/50">
              <stat.icon className="w-4 h-4 text-primary mx-auto mb-1" />
              <p className="text-lg font-bold font-heading">{stat.value}</p>
              <p className="text-[10px] text-muted-foreground">{stat.label}</p>
            </div>
          ))}
        </div>
      </motion.div>

      {/* Online friends */}
      <motion.div
        className="glass-card p-4"
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 0.5 }}
      >
        <h4 className="text-sm font-heading font-semibold mb-3">Friends Online</h4>
        <div className="space-y-2">
          {["Alex", "Jordan", "Sam", "Casey"].map((name, i) => (
            <div key={name} className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full bg-secondary flex items-center justify-center text-xs font-medium">
                {name[0]}
              </div>
              <span className="text-sm flex-1">{name}</span>
              <div className="w-2 h-2 rounded-full bg-success animate-pulse" />
            </div>
          ))}
        </div>
      </motion.div>
    </aside>
  );
};

export default ProfilePanel;
