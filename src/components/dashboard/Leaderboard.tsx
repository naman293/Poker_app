import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Trophy, Medal, Coins } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuth } from "@/contexts/AuthContext";

interface ProfileStats {
    id: string;
    username: string;
    total_sessions: number;
    total_winnings: number;
}

const Leaderboard = () => {
    const { user } = useAuth();
    const [leaders, setLeaders] = useState<ProfileStats[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchLeaderboard = async () => {
            try {
                const { data, error } = await supabase
                    .from("profiles")
                    .select("id, username, total_sessions, total_winnings")
                    .order("total_winnings", { ascending: false })
                    .limit(50);

                if (!error && data) {
                    setLeaders(data as ProfileStats[]);
                }
            } catch (err) {
                console.error("Failed to load leaderboard", err);
            } finally {
                setLoading(false);
            }
        };

        fetchLeaderboard();
    }, []);

    if (loading) {
        return <div className="p-8 text-center text-muted-foreground animate-pulse">Loading rankings...</div>;
    }

    if (leaders.length === 0) {
        return <div className="p-8 text-center text-muted-foreground">No data yet. Play some games!</div>;
    }

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
            className="glass-card overflow-hidden border-primary/10 relative"
        >
            <div className="absolute top-0 right-0 w-64 h-64 bg-yellow-500/5 blur-[100px] rounded-full pointer-events-none" />

            <div className="p-6 border-b border-border/50 bg-muted/20 flex items-center justify-between">
                <div>
                    <h2 className="text-xl font-heading font-bold flex items-center gap-2">
                        <Trophy className="w-5 h-5 text-yellow-500" /> Global Leaderboard
                    </h2>
                    <p className="text-sm text-muted-foreground">Top players by career profit</p>
                </div>
            </div>

            <div className="p-0">
                <Table>
                    <TableHeader className="bg-muted/10">
                        <TableRow>
                            <TableHead className="w-[60px] text-center">Rank</TableHead>
                            <TableHead>Player</TableHead>
                            <TableHead className="text-right">Sessions</TableHead>
                            <TableHead className="text-right text-primary font-bold">Total Profit</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {leaders.map((p, idx) => {
                            const isMe = p.id === user?.id;

                            let rankIcon = <span className="text-muted-foreground font-bold">{idx + 1}</span>;
                            if (idx === 0) rankIcon = <Trophy className="w-5 h-5 mx-auto text-yellow-500" />;
                            else if (idx === 1) rankIcon = <Medal className="w-5 h-5 mx-auto text-slate-300" />;
                            else if (idx === 2) rankIcon = <Medal className="w-5 h-5 mx-auto text-amber-600" />;

                            return (
                                <TableRow key={p.id} className={`${isMe ? "bg-primary/10" : ""} hover:bg-muted/30 transition-colors`}>
                                    <TableCell className="text-center">{rankIcon}</TableCell>
                                    <TableCell>
                                        <span className={`font-medium ${isMe ? "text-primary font-bold" : ""}`}>
                                            {p.username} {isMe && "(You)"}
                                        </span>
                                    </TableCell>
                                    <TableCell className="text-right text-muted-foreground text-sm">{p.total_sessions || 0}</TableCell>
                                    <TableCell className={`text-right font-bold ${p.total_winnings > 0 ? "text-green-400" : p.total_winnings < 0 ? "text-red-400" : ""}`}>
                                        {p.total_winnings > 0 ? "+" : ""}{p.total_winnings || 0}
                                    </TableCell>
                                </TableRow>
                            );
                        })}
                    </TableBody>
                </Table>
            </div>
        </motion.div>
    );
};

export default Leaderboard;
