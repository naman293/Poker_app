import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import {
  ArrowLeft, MessageCircle, BarChart3, Timer, Hand,
  TrendingUp, PhoneCall, X as XIcon, ChevronsUp, Send,
} from "lucide-react";
import PlayerSeat, { type PlayerData } from "@/components/game/PlayerSeat";
import PlayingCard from "@/components/game/PlayingCard";
import ChipStack from "@/components/game/ChipStack";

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
  const [raiseAmount, setRaiseAmount] = useState(80);
  const [showChat, setShowChat] = useState(false);
  const [chatMessage, setChatMessage] = useState("");
  const [timeLeft, setTimeLeft] = useState(24);
  const [timeBankChips, setTimeBankChips] = useState(10);

  const pot = 280;
  const minRaise = 80;
  const maxRaise = 2450;

  return (
    <div className="flex flex-col h-screen bg-background overflow-hidden">
      {/* Top bar */}
      <header className="flex items-center justify-between px-4 py-2 border-b border-border/50">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/")}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h2 className="text-sm font-heading font-semibold">Friday Night Poker</h2>
            <p className="text-[10px] text-muted-foreground">Round 12 / 69 · Blinds 10/20</p>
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
