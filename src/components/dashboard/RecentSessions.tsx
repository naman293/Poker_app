import { motion } from "framer-motion";
import { Trophy, TrendingUp, TrendingDown, Clock } from "lucide-react";

const sessions = [
  { id: 1, date: "Mar 2, 2026", players: 6, profit: +1250, hands: 42, duration: "2h 15m" },
  { id: 2, date: "Feb 28, 2026", players: 8, profit: -400, hands: 55, duration: "3h 10m" },
  { id: 3, date: "Feb 25, 2026", players: 5, profit: +800, hands: 38, duration: "1h 45m" },
  { id: 4, date: "Feb 22, 2026", players: 7, profit: +2100, hands: 69, duration: "4h 00m" },
];

const RecentSessions = () => {
  return (
    <div>
      <h2 className="text-lg font-heading font-semibold mb-4">Recent Sessions</h2>
      <div className="space-y-3">
        {sessions.map((session, i) => (
          <motion.div
            key={session.id}
            className="glass-card p-4 flex items-center justify-between cursor-pointer hover:border-primary/30 transition-colors"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.4 + i * 0.1 }}
          >
            <div className="flex items-center gap-3">
              <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${session.profit > 0 ? "bg-success/15" : "bg-destructive/15"}`}>
                {session.profit > 0 ? (
                  <TrendingUp className="w-4 h-4 text-success" />
                ) : (
                  <TrendingDown className="w-4 h-4 text-destructive" />
                )}
              </div>
              <div>
                <p className="text-sm font-medium">{session.date}</p>
                <p className="text-xs text-muted-foreground">{session.players} players · {session.hands} hands</p>
              </div>
            </div>
            <div className="text-right">
              <p className={`text-sm font-semibold font-heading ${session.profit > 0 ? "text-success" : "text-destructive"}`}>
                {session.profit > 0 ? "+" : ""}{session.profit.toLocaleString()}
              </p>
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <Clock className="w-3 h-3" />
                {session.duration}
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
};

export default RecentSessions;
