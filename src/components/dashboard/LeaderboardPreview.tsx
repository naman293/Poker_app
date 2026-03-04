import { motion } from "framer-motion";
import { Trophy, Crown } from "lucide-react";

const leaders = [
  { name: "Jordan", profit: 12400, wins: 8, rank: 1 },
  { name: "Alex", profit: 9800, wins: 5, rank: 2 },
  { name: "Sam", profit: 7200, wins: 4, rank: 3 },
  { name: "You", profit: 6100, wins: 3, rank: 4 },
  { name: "Casey", profit: 4300, wins: 2, rank: 5 },
];

const rankColors: Record<number, string> = {
  1: "text-gold",
  2: "text-muted-foreground",
  3: "text-warning",
};

const LeaderboardPreview = () => {
  return (
    <div>
      <h2 className="text-lg font-heading font-semibold mb-4">Leaderboard</h2>
      <div className="glass-card overflow-hidden">
        {leaders.map((leader, i) => (
          <motion.div
            key={leader.name}
            className={`flex items-center gap-3 px-4 py-3 ${i < leaders.length - 1 ? "border-b border-border/50" : ""} ${leader.name === "You" ? "bg-primary/5" : ""}`}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.5 + i * 0.08 }}
          >
            <span className={`text-sm font-bold font-heading w-6 ${rankColors[leader.rank] || "text-muted-foreground"}`}>
              #{leader.rank}
            </span>
            {leader.rank === 1 && <Crown className="w-4 h-4 text-gold" />}
            <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center text-xs font-medium">
              {leader.name[0]}
            </div>
            <span className="flex-1 text-sm font-medium">{leader.name}</span>
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <Trophy className="w-3 h-3" />
              {leader.wins}
            </div>
            <span className="text-sm font-semibold font-heading text-success">
              +{leader.profit.toLocaleString()}
            </span>
          </motion.div>
        ))}
      </div>
    </div>
  );
};

export default LeaderboardPreview;
