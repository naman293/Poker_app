import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { X, Lock, RefreshCcw } from "lucide-react";
import {
    Table, TableBody, TableCell, TableHead, TableHeader, TableRow
} from "@/components/ui/table";
import { fetchSessionStats, type PlayerStats } from "@/services/statsService";
import type { SessionPlayer } from "@/services/sessionService";

// Unlock requirement: 15 hands
const HANDS_REQUIRED = 15;

interface LiveStatsPanelProps {
    sessionId: string;
    myPlayerId: string;
    players: SessionPlayer[];
    onClose: () => void;
}

const LiveStatsPanel = ({ sessionId, myPlayerId, players, onClose }: LiveStatsPanelProps) => {
    const [stats, setStats] = useState<PlayerStats[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    const loadStats = async () => {
        setIsLoading(true);
        try {
            const data = await fetchSessionStats(sessionId, players, 1000);
            setStats(data);
        } catch (e) {
            console.error("Error loading stats:", e);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        loadStats();
    }, [sessionId, players.length]); // Reload when player counts change

    const myStats = stats.find(s => s.playerId === myPlayerId);
    const myHandsPlayed = myStats?.handsPlayed || 0;
    const isUnlocked = myHandsPlayed >= HANDS_REQUIRED;

    return (
        <motion.div
            className="absolute right-2 top-14 bottom-4 w-80 md:w-96 glass-card flex flex-col overflow-hidden z-40 border-primary/20 shadow-xl"
            initial={{ opacity: 0, x: 50 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 50 }}
        >
            <div className="flex items-center justify-between p-3 border-b border-border/50 bg-muted/20">
                <span className="text-sm font-heading font-semibold flex items-center gap-2">
                    Live Session Stats
                    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={loadStats} disabled={!isUnlocked || isLoading}>
                        <RefreshCcw className={`w-3 h-3 ${isLoading ? "animate-spin" : ""}`} />
                    </Button>
                </span>
                <Button variant="ghost" size="icon" className="h-7 w-7 rounded-full hover:bg-destructive/20 hover:text-destructive" onClick={onClose}>
                    <X className="w-3 h-3" />
                </Button>
            </div>

            <div className="flex-1 p-0 overflow-y-auto relative">
                <Table>
                    <TableHeader className="bg-muted/30">
                        <TableRow>
                            <TableHead className="w-[100px] text-xs">Player</TableHead>
                            <TableHead className="text-right text-xs" title="Voluntarily Put Money In Pot %">VPIP</TableHead>
                            <TableHead className="text-right text-xs" title="Pre-Flop Raise %">PFR</TableHead>
                            <TableHead className="text-right text-xs" title="Flop Continuation Bet %">C-Bet</TableHead>
                            <TableHead className="text-right text-xs text-primary">Profit</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {stats.map(s => (
                            <TableRow key={s.playerId} className={`${s.playerId === myPlayerId ? "bg-primary/5" : ""}`}>
                                <TableCell className="font-medium text-xs py-2">{s.playerName}</TableCell>
                                <TableCell className="text-right text-xs py-2">{s.vpip}%</TableCell>
                                <TableCell className="text-right text-xs py-2">{s.pfr}%</TableCell>
                                <TableCell className="text-right text-xs py-2">{s.cbetFlop}%</TableCell>
                                <TableCell className={`text-right text-xs font-bold py-2 ${s.profit > 0 ? "text-green-400" : s.profit < 0 ? "text-red-400" : ""}`}>
                                    {s.profit > 0 ? "+" : ""}{s.profit}
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>

                {/* Lock Overlay */}
                <AnimatePresence>
                    {!isUnlocked && (
                        <motion.div
                            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                            className="absolute inset-0 bg-background/80 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center z-10"
                        >
                            <div className="w-12 h-12 rounded-full bg-muted/40 flex items-center justify-center mb-4">
                                <Lock className="w-5 h-5 text-muted-foreground" />
                            </div>
                            <h3 className="font-heading font-bold mb-2">Stats Locked</h3>
                            <p className="text-xs text-muted-foreground mb-4">
                                Play <strong>{HANDS_REQUIRED}</strong> hands to unlock live session stats.
                            </p>

                            {/* Progress Bar */}
                            <div className="w-full bg-muted/30 rounded-full h-2 mb-2 overflow-hidden">
                                <div
                                    className="bg-primary h-full transition-all duration-500 ease-out"
                                    style={{ width: `${Math.min(100, (myHandsPlayed / HANDS_REQUIRED) * 100)}%` }}
                                />
                            </div>
                            <p className="text-[10px] text-primary font-bold">
                                {myHandsPlayed} / {HANDS_REQUIRED} Hands
                            </p>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </motion.div>
    );
};

export default LiveStatsPanel;
