import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import {
  ArrowLeft, MessageCircle, BarChart3, Timer, Hand,
  TrendingUp, PhoneCall, X as XIcon, ChevronsUp, Send, Users, Play, Copy, Check, Plus
} from "lucide-react";
import PlayerSeat, { type PlayerData } from "@/components/game/PlayerSeat";
import PlayingCard from "@/components/game/PlayingCard";
import ChipStack from "@/components/game/ChipStack";
import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { getSessionById, getSessionPlayers, updateSessionStatus, type Session, type SessionPlayer } from "@/services/sessionService";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";

// Seat positions around the oval table (percentages)
const SEAT_POSITIONS = [
  { x: 50, y: 88 },  // bottom center (you)
  { x: 15, y: 72 },
  { x: 5, y: 40 },
  { x: 15, y: 12 },
  { x: 40, y: 3 },
  { x: 60, y: 3 },
  { x: 85, y: 12 },
  { x: 95, y: 40 },
  { x: 85, y: 72 },
];

const MOCK_PLAYERS: PlayerData[] = [
  { id: 0, name: "You", chips: 2450, cards: [{ suit: "hearts", rank: "A" }, { suit: "spades", rank: "K" }], isActive: true, bet: 40 },
  { id: 1, name: "Jordan", chips: 3200, cards: [{ suit: "clubs", rank: "?" }, { suit: "clubs", rank: "?" }], bet: 40, isDealer: true },
  { id: 2, name: "Alex", chips: 1800, cards: [{ suit: "clubs", rank: "?" }, { suit: "clubs", rank: "?" }], isFolded: true },
  { id: 3, name: "Sam", chips: 4100, cards: [{ suit: "clubs", rank: "?" }, { suit: "clubs", rank: "?" }], bet: 80 },
  { id: 4, name: "Casey", chips: 950, cards: [{ suit: "clubs", rank: "?" }, { suit: "clubs", rank: "?" }], bet: 40 },
  { id: 5, name: "Riley", chips: 2800, cards: [{ suit: "clubs", rank: "?" }, { suit: "clubs", rank: "?" }], isFolded: true },
];

const COMMUNITY_CARDS = [
  { suit: "diamonds", rank: "Q" },
  { suit: "hearts", rank: "10" },
  { suit: "spades", rank: "7" },
  null, // turn not dealt
  null, // river not dealt
];

const PokerTable = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get("session");

  const [session, setSession] = useState<Session | null>(null);
  const [players, setPlayers] = useState<SessionPlayer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  const [raiseAmount, setRaiseAmount] = useState(80);
  const [showChat, setShowChat] = useState(false);
  const [chatMessage, setChatMessage] = useState("");
  const [timeLeft, setTimeLeft] = useState(24);
  const [timeBankChips, setTimeBankChips] = useState(10);

  const pot = 280;
  const minRaise = 80;
  const maxRaise = 2450;

  useEffect(() => {
    if (!sessionId) {
      navigate("/");
      return;
    }

    const fetchSessionData = async () => {
      setIsLoading(true);
      const sessionData = await getSessionById(sessionId);
      if (sessionData) {
        setSession(sessionData);
        const playersData = await getSessionPlayers(sessionId);
        setPlayers(playersData);
      } else {
        toast.error("Session not found");
        navigate("/");
      }
      setIsLoading(false);
    };

    fetchSessionData();

    // Subscribe to new players joining
    const playersSubscription = supabase
      .channel('session_players_changes')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'session_players',
        filter: `session_id=eq.${sessionId}`
      }, (payload) => {
        setPlayers((current) => [...current, payload.new as SessionPlayer]);
      })
      .subscribe();

    // Subscribe to session updates (like status changing to 'active')
    const sessionSubscription = supabase
      .channel('session_updates')
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'sessions',
        filter: `id=eq.${sessionId}`
      }, (payload) => {
        setSession(payload.new as Session);
        if (payload.new.status === 'active') {
          toast.success("Game is starting!");
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(playersSubscription);
      supabase.removeChannel(sessionSubscription);
    };
  }, [sessionId, navigate]);

  const handleCopyCode = () => {
    if (!session) return;
    navigator.clipboard.writeText(session.inviteCode);
    setCopied(true);
    toast.success("Code copied to clipboard!");
    setTimeout(() => setCopied(false), 2000);
  };

  if (isLoading) {
    return (
      <div className="flex flex-col h-screen bg-background items-center justify-center">
        <div className="w-8 h-8 rounded-full border-t-2 border-primary animate-spin" />
        <p className="mt-4 text-muted-foreground text-sm">Loading session...</p>
      </div>
    );
  }

  if (!session) return null;

  // Render Waiting Lobby if session hasn't started
  if (session.status === 'waiting') {
    // Simplistic auth check until accounts are fully hooked up
    const isHost = session.hostId === "mock-user-123";

    const handleStartGame = async () => {
      try {
        await updateSessionStatus(session.id, "active");
      } catch (e) {
        toast.error("Failed to start game.");
      }
    };

    return (
      <div className="flex flex-col h-screen bg-background overflow-hidden relative">
        <div className="absolute inset-0 bg-secondary/20 pointer-events-none" />

        <header className="flex items-center justify-between px-6 py-4 border-b border-border/50 relative z-10 bg-background/50 backdrop-blur-md">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => navigate("/")} className="rounded-full bg-muted/50">
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div>
              <h2 className="text-xl font-heading font-bold glow-text">{session.config.tableName}</h2>
              <p className="text-sm text-muted-foreground flex items-center gap-2">
                <Users className="w-3.5 h-3.5" />
                {players.length} / {session.config.playerLimit} Players Waiting
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 bg-muted/30 px-3 py-1.5 rounded-full border border-border/50">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Code:</span>
            <span className="font-mono font-bold tracking-widest">{session.inviteCode}</span>
            <Button variant="ghost" size="icon" className="h-6 w-6 ml-2" onClick={handleCopyCode}>
              {copied ? <Check className="w-3 h-3 text-green-500" /> : <Copy className="w-3 h-3" />}
            </Button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-6 md:p-12 relative z-10 max-w-5xl mx-auto w-full flex flex-col items-center">

          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-24 h-24 rounded-full bg-primary/10 flex items-center justify-center mb-8 border border-primary/20 shadow-[0_0_30px_rgba(255,255,255,0.05)]"
          >
            <Users className="w-10 h-10 text-primary animate-pulse" />
          </motion.div>

          <h1 className="text-2xl font-bold font-heading mb-2">Waiting for Players...</h1>
          <p className="text-muted-foreground text-center max-w-md mb-12">
            Share the invite link or code with your friends. The host can start the game once everyone has joined.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 w-full">
            <AnimatePresence>
              {players.map((player, idx) => (
                <motion.div
                  key={player.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.1 }}
                  className="glass-card flex flex-col items-center p-4 border-primary/20"
                >
                  <div className="w-12 h-12 rounded-full bg-accent/20 flex items-center justify-center mb-3 mb-text-xl font-bold font-heading text-accent">
                    {player.player_name.charAt(0).toUpperCase()}
                  </div>
                  <span className="font-semibold text-sm truncate w-full text-center">{player.player_name}</span>
                  <span className="text-[10px] text-muted-foreground mt-1 uppercase tracking-wider">
                    {player.player_id === session.hostId ? 'Host' : 'Ready'}
                  </span>
                </motion.div>
              ))}

              {/* Empty seats placeholders */}
              {Array.from({ length: session.config.playerLimit - players.length }).map((_, idx) => (
                <div key={`empty-${idx}`} className="border-2 border-dashed border-border/50 rounded-xl flex flex-col items-center justify-center p-4 opacity-50 bg-muted/10 h-[124px]">
                  <div className="w-12 h-12 rounded-full border border-border/50 flex items-center justify-center mb-3">
                    <Plus className="w-4 h-4 text-muted-foreground" />
                  </div>
                  <span className="text-xs font-semibold text-muted-foreground">Empty Seat</span>
                </div>
              ))}
            </AnimatePresence>
          </div>

          {isHost && players.length >= 1 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-16 w-full max-w-sm"
            >
              <Button variant="glow" size="lg" className="w-full py-6 text-lg" onClick={handleStartGame}>
                <Play className="w-5 h-5 mr-2" /> Start Game
              </Button>
            </motion.div>
          )}
        </div>
      </div>
    );
  }

  // Active Game State
  return (
    <div className="flex flex-col h-screen bg-background overflow-hidden">
      {/* Top bar */}
      <header className="flex items-center justify-between px-4 py-2 border-b border-border/50">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/")}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h2 className="text-sm font-heading font-semibold">{session.config.tableName}</h2>
            <p className="text-[10px] text-muted-foreground">Round 1 / {session.config.totalRounds} · Blinds {session.config.smallBlind}/{session.config.bigBlind}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={() => setShowChat(!showChat)}>
            <MessageCircle className="w-4 h-4" />
          </Button>
          <Button variant="ghost" size="icon">
            <BarChart3 className="w-4 h-4" />
          </Button>
        </div>
      </header>

      {/* Game area */}
      <div className="flex-1 relative flex items-center justify-center p-4">
        {/* Table */}
        <div className="relative w-full max-w-4xl aspect-[16/10]">
          {/* Oval felt */}
          <div
            className="absolute inset-[8%] rounded-[50%] border-[6px] border-border/30"
            style={{
              background: "radial-gradient(ellipse at center, hsl(160 30% 18%), hsl(160 25% 12%), hsl(var(--background)))",
              boxShadow: "inset 0 0 60px hsl(var(--background) / 0.5), 0 0 40px hsl(var(--background) / 0.3)",
            }}
          />

          {/* Rim */}
          <div
            className="absolute inset-[5%] rounded-[50%] border-[12px]"
            style={{
              borderColor: "hsl(var(--card))",
              boxShadow: "inset 0 2px 8px hsl(var(--background) / 0.5), 0 4px 16px hsl(var(--background) / 0.4)",
            }}
          />

          {/* Pot */}
          <motion.div
            className="absolute left-1/2 top-[38%] -translate-x-1/2 -translate-y-1/2 text-center"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.5 }}
          >
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">Pot</p>
            <ChipStack amount={pot} />
          </motion.div>

          {/* Community cards */}
          <div className="absolute left-1/2 top-[52%] -translate-x-1/2 -translate-y-1/2 flex gap-1.5">
            {COMMUNITY_CARDS.map((card, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, rotateY: 180 }}
                animate={{ opacity: 1, rotateY: card ? 0 : 180 }}
                transition={{ delay: 0.8 + i * 0.2 }}
              >
                {card ? (
                  <PlayingCard suit={card.suit} rank={card.rank} delay={0.8 + i * 0.2} />
                ) : (
                  <div className="w-14 h-20 rounded-lg border border-border/20 bg-muted/20" />
                )}
              </motion.div>
            ))}
          </div>

          {/* Player seats */}
          {MOCK_PLAYERS.map((player, i) => (
            <PlayerSeat
              key={player.id}
              player={player}
              position={SEAT_POSITIONS[i]}
              index={i}
            />
          ))}
        </div>

        {/* Chat panel */}
        <AnimatePresence>
          {showChat && (
            <motion.div
              className="absolute right-4 top-16 bottom-24 w-72 glass-card flex flex-col overflow-hidden z-20"
              initial={{ opacity: 0, x: 50 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 50 }}
            >
              <div className="flex items-center justify-between p-3 border-b border-border/50">
                <span className="text-sm font-heading font-semibold">Chat</span>
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setShowChat(false)}>
                  <XIcon className="w-3 h-3" />
                </Button>
              </div>
              <div className="flex-1 p-3 space-y-2 overflow-y-auto">
                {[
                  { name: "Jordan", msg: "Nice hand! 🔥" },
                  { name: "Sam", msg: "All in next round 😤" },
                  { name: "Casey", msg: "lol sure" },
                ].map((chat, i) => (
                  <div key={i} className="text-xs">
                    <span className="font-semibold text-primary">{chat.name}: </span>
                    <span className="text-foreground/80">{chat.msg}</span>
                  </div>
                ))}
              </div>
              <div className="p-2 border-t border-border/50 flex gap-1">
                <Input
                  placeholder="Type..."
                  value={chatMessage}
                  onChange={(e) => setChatMessage(e.target.value)}
                  className="h-8 text-xs bg-muted/50 border-border/50"
                />
                <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0">
                  <Send className="w-3 h-3" />
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Action bar */}
      <motion.div
        className="border-t border-border/50 px-4 py-3 glass-card rounded-none"
        initial={{ y: 50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.6 }}
      >
        <div className="max-w-2xl mx-auto flex items-center gap-3">
          {/* Timer */}
          <div className="flex flex-col items-center gap-1 mr-2">
            <div className="relative w-10 h-10">
              <svg className="w-10 h-10 -rotate-90" viewBox="0 0 36 36">
                <circle cx="18" cy="18" r="16" fill="none" strokeWidth="2" stroke="hsl(var(--muted))" />
                <circle
                  cx="18" cy="18" r="16" fill="none" strokeWidth="2.5"
                  stroke={timeLeft <= 10 ? "hsl(var(--destructive))" : "hsl(var(--primary))"}
                  strokeDasharray={`${(timeLeft / 30) * 100} 100`}
                  strokeLinecap="round"
                  className="transition-all duration-1000"
                />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center text-xs font-heading font-bold">
                {timeLeft}
              </span>
            </div>
            <button className="text-[9px] text-muted-foreground hover:text-primary transition-colors flex items-center gap-0.5">
              <Timer className="w-2.5 h-2.5" />
              {timeBankChips}
            </button>
          </div>

          {/* Fold / Call / Raise */}
          <Button
            variant="outline"
            className="flex-1 border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
          >
            <Hand className="w-4 h-4" />
            Fold
          </Button>
          <Button variant="outline" className="flex-1">
            <PhoneCall className="w-4 h-4" />
            Call 40
          </Button>
          <div className="flex-[2] flex items-center gap-2">
            <Slider
              value={[raiseAmount]}
              onValueChange={([v]) => setRaiseAmount(v)}
              min={minRaise}
              max={maxRaise}
              step={10}
              className="flex-1"
            />
            <Button variant="glow" className="min-w-[100px]">
              <ChevronsUp className="w-4 h-4" />
              Raise {raiseAmount}
            </Button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default PokerTable;
