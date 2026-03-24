import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Trophy, ArrowLeft, History, ChevronDown, ChevronUp } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { supabase } from "@/lib/supabase";
import { getSessionById, getSessionPlayers, type Session, type SessionPlayer } from "@/services/sessionService";
import { fetchSessionStats, type PlayerStats } from "@/services/statsService";

const SessionSummaryPage = () => {
    const { id: sessionId } = useParams<{ id: string }>();
    const navigate = useNavigate();

    const [session, setSession] = useState<Session | null>(null);
    const [players, setPlayers] = useState<SessionPlayer[]>([]);
    const [stats, setStats] = useState<PlayerStats[]>([]);
    const [hands, setHands] = useState<Record<string, unknown>[]>([]);
    const [expandedHand, setExpandedHand] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const loadData = async () => {
            if (!sessionId) return;
            try {
                const sess = await getSessionById(sessionId);
                setSession(sess);

                const plyrs = await getSessionPlayers(sessionId);
                setPlayers(plyrs);

                const stts = await fetchSessionStats(sessionId, plyrs, sess.config.startingChips || 1000);
                setStats(stts);

                // Fetch completed hands for history
                const { data: handsData } = await supabase
                    .from("hands")
                    .select("*")
                    .eq("session_id", sessionId)
                    .eq("status", "completed")
                    .order("hand_number", { ascending: false });

                setHands(handsData || []);
            } catch (err) {
                console.error("Error loading summary:", err);
            } finally {
                setLoading(false);
            }
        };

        loadData();
    }, [sessionId]);

    if (loading) {
        return (
            <div className="min-h-screen bg-background flex items-center justify-center p-4">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
            </div>
        );
    }

    if (!session) {
        return (
            <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
                <h2 className="text-xl font-heading mb-4 text-destructive">Session Not Found</h2>
                <Button onClick={() => navigate("/dashboard")}>Return Home</Button>
            </div>
        );
    }

    // Find top winner
    const topWinner = stats.length > 0 && stats[0].profit > 0 ? stats[0] : null;

    return (
        <div className="min-h-screen bg-background p-4 md:p-8 overflow-y-auto">
            <div className="max-w-4xl mx-auto space-y-8">

                {/* Header */}
                <div className="flex items-center gap-4">
                    <Button variant="ghost" size="icon" onClick={() => navigate("/dashboard")}>
                        <ArrowLeft className="w-6 h-6" />
                    </Button>
                    <div>
                        <h1 className="text-3xl font-heading font-bold text-glow">Session Summary</h1>
                        <p className="text-sm text-muted-foreground">
                            {session.config.tableName || "Poker Table"} · Played {new Date(session.createdAt).toLocaleDateString()}
                        </p>
                    </div>
                </div>

                {/* Top Winner Card (if any) */}
                {topWinner && (
                    <motion.div
                        initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}
                        className="glass-card p-6 flex flex-col items-center text-center border-yellow-500/30 shadow-[0_0_30px_rgba(234,179,8,0.15)] relative overflow-hidden"
                    >
                        <div className="absolute inset-x-0 -top-24 h-48 bg-yellow-500/10 blur-3xl rounded-full" />
                        <Trophy className="w-16 h-16 text-yellow-500 mb-2 drop-shadow-md animate-bounce" />
                        <h2 className="text-2xl font-heading font-bold mb-1">Big Winner</h2>
                        <p className="text-xl text-yellow-500 font-bold">
                            {topWinner.playerName} <span className="text-sm ml-2 text-muted-foreground">(+{topWinner.profit} chips)</span>
                        </p>
                    </motion.div>
                )}

                {/* Stats Table */}
                <div className="glass-card overflow-hidden">
                    <div className="p-4 border-b border-border/50 bg-muted/20">
                        <h3 className="font-heading font-semibold">Final Results</h3>
                    </div>
                    <div className="p-0 overflow-x-auto">
                        <Table>
                            <TableHeader className="bg-muted/10">
                                <TableRow>
                                    <TableHead className="w-[50px]">Rank</TableHead>
                                    <TableHead>Player</TableHead>
                                    <TableHead className="text-right">Final Chips</TableHead>
                                    <TableHead className="text-right">VPIP / PFR</TableHead>
                                    <TableHead className="text-right font-bold text-primary">Profit</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {stats.map((s, idx) => (
                                    <TableRow key={s.playerId}>
                                        <TableCell className="font-bold text-muted-foreground">{idx + 1}</TableCell>
                                        <TableCell className="font-medium flex items-center gap-2">
                                            {s.playerName}
                                            {idx === 0 && s.profit > 0 && <Trophy className="w-3 h-3 text-yellow-500 inline" />}
                                        </TableCell>
                                        <TableCell className="text-right">{s.currentChips}</TableCell>
                                        <TableCell className="text-right text-xs text-muted-foreground">
                                            {s.vpip}% / {s.pfr}%
                                        </TableCell>
                                        <TableCell className={`text-right font-bold ${s.profit > 0 ? "text-green-400" : s.profit < 0 ? "text-red-400" : ""}`}>
                                            {s.profit > 0 ? "+" : ""}{s.profit}
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                </div>

                {/* Hand History Accordion */}
                <div className="glass-card">
                    <div className="p-4 border-b border-border/50 flex items-center gap-2 bg-muted/20">
                        <History className="w-4 h-4 text-primary" />
                        <h3 className="font-heading font-semibold">Hand History</h3>
                        <span className="text-xs text-muted-foreground ml-auto">{hands.length} hands</span>
                    </div>

                    <div className="divide-y divide-border/30 max-h-[500px] overflow-y-auto scrollbar-none">
                        {hands.length === 0 ? (
                            <div className="p-8 text-center text-muted-foreground text-sm italic">
                                No hands completed in this session.
                            </div>
                        ) : (
                            hands.map((hand) => {
                                const isExpanded = expandedHand === hand.id;

                                // Format winners
                                const winnersText = (() => {
                                    try {
                                        const wIds: string[] = typeof hand.winner_player_ids === 'string' ? JSON.parse(hand.winner_player_ids as string) : hand.winner_player_ids as string[];
                                        if (!wIds || wIds.length === 0) return "No winner";
                                        const names = wIds.map(id => players.find(p => p.player_id === id)?.player_name || "Unknown");
                                        return names.join(", ");
                                    } catch (e) { return "Unknown"; }
                                })();

                                return (
                                    <div key={hand.id as string} className="flex flex-col">
                                        {/* Header Row (Click to expand) */}
                                        <div
                                            className="flex items-center justify-between p-4 hover:bg-muted/10 cursor-pointer transition-colors"
                                            onClick={() => setExpandedHand(isExpanded ? null : hand.id as string)}
                                        >
                                            <div className="flex items-center gap-4">
                                                <span className="text-xs font-mono font-bold bg-primary/10 text-primary px-2 py-1 rounded">
                                                    #{hand.hand_number as number}
                                                </span>
                                                <div className="text-sm">
                                                    <span className="font-medium">{winnersText}</span>
                                                    <span className="text-xs text-muted-foreground mx-2">won pot of</span>
                                                    <span className="font-bold text-green-400">{hand.pot as number}</span>
                                                </div>
                                            </div>
                                            <Button variant="ghost" size="icon" className="h-6 w-6 rounded-full shrink-0">
                                                {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                            </Button>
                                        </div>

                                        {/* Expanded Details */}
                                        {isExpanded && (
                                            <motion.div
                                                initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }}
                                                className="px-4 pb-4 bg-muted/5 text-sm grid grid-cols-1 md:grid-cols-2 gap-4"
                                            >
                                                {/* Summary of victory */}
                                                <div className="space-y-2">
                                                    <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">Winning Hand</p>
                                                    <p className="font-medium text-primary">{hand.winning_hand as string || "Fold"}</p>
                                                </div>

                                                {/* Community Cards */}
                                                <div className="space-y-2">
                                                    <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">Board</p>
                                                    <div className="flex gap-1 flex-wrap">
                                                        {(() => {
                                                            try {
                                                                const board: Record<string, unknown>[] = typeof hand.community_cards === 'string' ? JSON.parse(hand.community_cards as string) : hand.community_cards as Record<string, unknown>[];
                                                                if (!board || board.length === 0) return <span className="text-xs italic text-muted-foreground mt-1">Pre-flop finish</span>;

                                                                return board.map((c, i) => {
                                                                    const isRed = c.suit === '♥' || c.suit === '♦';
                                                                    return (
                                                                        <span key={i} className={`inline-flex items-center justify-center w-8 h-10 bg-background border border-border/50 rounded text-sm font-bold shadow-sm ${isRed ? 'text-red-500' : 'text-foreground'}`}>
                                                                            {c.rank as string}{c.suit as string}
                                                                        </span>
                                                                    );
                                                                });
                                                            } catch (e) { return null; }
                                                        })()}
                                                    </div>
                                                </div>
                                            </motion.div>
                                        )}
                                    </div>
                                );
                            })
                        )}
                    </div>
                </div>

            </div>
        </div>
    );
};

export default SessionSummaryPage;
