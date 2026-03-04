import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import {
  ArrowLeft, MessageCircle, BarChart3, Timer, Hand,
  PhoneCall, X as XIcon, ChevronsUp, Send, Users, Play, Copy, Check, Plus
} from "lucide-react";
import PlayerSeat, { type PlayerData } from "@/components/game/PlayerSeat";
import PlayingCard from "@/components/game/PlayingCard";
import ChipStack from "@/components/game/ChipStack";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { getSessionById, getSessionPlayers, updateSessionStatus, type Session, type SessionPlayer } from "@/services/sessionService";
import { startHand, advanceStreet, resolveHand, applyPlayerAction, type ActivePlayer } from "@/services/gameService";
import type { Card } from "@/services/pokerEngine";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Hand {
  id: string;
  session_id: string;
  hand_number: number;
  community_cards: Card[];
  deck: Card[];
  pot: number;
  street: string;
  current_player_seat: number | null;
  small_blind: number;
  big_blind: number;
  winner_player_ids: string[];
  winning_hand: string | null;
  status: string;
}

// ─── Seat Positions ───────────────────────────────────────────────────────────

const SEAT_POSITIONS = [
  { x: 50, y: 88 }, { x: 15, y: 72 }, { x: 5, y: 40 },
  { x: 15, y: 12 }, { x: 40, y: 3 }, { x: 60, y: 3 },
  { x: 85, y: 12 }, { x: 95, y: 40 }, { x: 85, y: 72 },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function sessionPlayerToActivePlayer(sp: SessionPlayer): ActivePlayer {
  return {
    id: sp.id,
    playerId: sp.player_id,
    playerName: sp.player_name,
    seatIndex: sp.seat_index ?? 0,
    chips: sp.chips ?? 1000,
    holeCards: (sp.hole_cards as Card[]) ?? [],
    status: sp.status,
    currentBet: sp.current_bet ?? 0,
    isDealer: sp.is_dealer ?? false,
    isSmallBlind: sp.is_small_blind ?? false,
    isBigBlind: sp.is_big_blind ?? false,
  };
}

// ─── Main Component ───────────────────────────────────────────────────────────

const GamePage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get("session");
  const { user } = useAuth();

  // Session & players
  const [session, setSession] = useState<Session | null>(null);
  const [players, setPlayers] = useState<SessionPlayer[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  // Hand state
  const [currentHand, setCurrentHand] = useState<Hand | null>(null);
  const [handNumber, setHandNumber] = useState(1);
  const [isMyTurn, setIsMyTurn] = useState(false);
  const [isDealing, setIsDealing] = useState(false);

  // UI
  const [raiseAmount, setRaiseAmount] = useState(0);
  const [showChat, setShowChat] = useState(false);
  const [chatMessage, setChatMessage] = useState("");
  const [timeLeft, setTimeLeft] = useState(30);
  const [showWinner, setShowWinner] = useState<{ names: string[]; hand: string } | null>(null);
  const [lastActions, setLastActions] = useState<Record<string, { action: string; amount: number }>>({});

  // ─── Load initial data and subscribe to realtime ─────────────────────────

  useEffect(() => {
    if (!sessionId) { navigate("/"); return; }

    const fetchData = async () => {
      setIsLoading(true);
      const [sessionData, playersData] = await Promise.all([
        getSessionById(sessionId),
        getSessionPlayers(sessionId),
      ]);
      if (!sessionData) { toast.error("Session not found"); navigate("/"); return; }
      setSession(sessionData);
      setPlayers(playersData);
      if (sessionData.current_hand_id) {
        const { data: hand } = await supabase.from('hands').select('*').eq('id', sessionData.current_hand_id).single();
        if (hand) setCurrentHand(hand as Hand);
      }
      setIsLoading(false);
    };

    fetchData();

    // Realtime subscriptions
    const sessionSub = supabase
      .channel('session_updates_' + sessionId)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'sessions', filter: `id=eq.${sessionId}` }, payload => {
        setSession(payload.new as Session);
      })
      .subscribe();

    const playersSub = supabase
      .channel('players_updates_' + sessionId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'session_players', filter: `session_id=eq.${sessionId}` }, () => {
        getSessionPlayers(sessionId).then(setPlayers);
      })
      .subscribe();

    const handsSub = supabase
      .channel('hands_updates_' + sessionId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'hands', filter: `session_id=eq.${sessionId}` }, payload => {
        setCurrentHand(payload.new as Hand);
        if ((payload.new as Hand).status === 'completed') {
          const hand = payload.new as Hand;
          const winnerNames = (hand.winner_player_ids as string[]).map(wid => {
            const p = players.find(pp => pp.player_id === wid);
            return p?.player_name ?? wid;
          });
          setShowWinner({ names: winnerNames, hand: hand.winning_hand ?? '' });
          setTimeout(() => setShowWinner(null), 4000);
        }
      })
      .subscribe();

    const actionsSub = supabase
      .channel('actions_' + sessionId)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'hand_actions', filter: `session_id=eq.${sessionId}` }, payload => {
        const a = payload.new as any;
        setLastActions(prev => ({ ...prev, [a.player_id]: { action: a.action, amount: a.amount } }));
      })
      .subscribe();

    return () => {
      supabase.removeChannel(sessionSub);
      supabase.removeChannel(playersSub);
      supabase.removeChannel(handsSub);
      supabase.removeChannel(actionsSub);
    };
  }, [sessionId, navigate]);

  // Timer for turns
  useEffect(() => {
    if (currentHand?.status !== 'active' || !isMyTurn) return;
    setTimeLeft(30);
    const t = setInterval(() => setTimeLeft(v => {
      if (v <= 1) { clearInterval(t); handleAction('fold'); return 0; }
      return v - 1;
    }), 1000);
    return () => clearInterval(t);
  }, [currentHand?.current_player_seat, isMyTurn]);

  // Raise amount default = big blind
  useEffect(() => {
    if (currentHand) setRaiseAmount(currentHand.big_blind * 2);
  }, [currentHand?.id]);

  // ─── Game Actions ────────────────────────────────────────────────────────

  // ─── Game Actions ────────────────────────────────────────────────────────

  const MY_PLAYER_ID = user?.id || "";
  const myPlayer = players.find(p => p.player_id === MY_PLAYER_ID);
  const myPlayerActive = myPlayer ? sessionPlayerToActivePlayer(myPlayer) : null;

  useEffect(() => {
    const currentSeat = currentHand?.current_player_seat;
    setIsMyTurn(currentSeat === myPlayerActive?.seatIndex && currentHand?.status === 'active');
  }, [currentHand?.current_player_seat, myPlayerActive?.seatIndex]);

  const isHost = session?.hostId === MY_PLAYER_ID;

  const getNextActiveSeat = useCallback((excludeSeat: number) => {
    const activePlayers = players.filter(p => p.status === 'active').sort((a, b) => (a.seat_index ?? 0) - (b.seat_index ?? 0));
    const cur = activePlayers.findIndex(p => p.seat_index === excludeSeat);
    return activePlayers[(cur + 1) % activePlayers.length]?.seat_index ?? 0;
  }, [players]);

  const handleStartHand = async () => {
    if (!session || !sessionId) return;
    setIsDealing(true);
    try {
      const activePlayers = players.filter(p => p.status !== 'eliminated').map(sessionPlayerToActivePlayer);
      // Assign seats if not yet assigned
      const seatedPlayers = activePlayers.map((p, i) => ({ ...p, seatIndex: p.seatIndex || i }));
      const { nextDealerSeat } = await startHand(
        sessionId,
        seatedPlayers,
        session.current_dealer_seat ?? 0,
        session.config.smallBlind,
        session.config.bigBlind,
        handNumber
      );
      setHandNumber(n => n + 1);
    } catch (e: any) {
      toast.error("Failed to deal: " + e.message);
    } finally {
      setIsDealing(false);
    }
  };

  const handleAction = async (action: 'fold' | 'check' | 'call' | 'raise' | 'all_in') => {
    if (!currentHand || !myPlayerActive || !sessionId) return;
    const callAmount = currentHand.big_blind; // simplified
    const nextSeat = getNextActiveSeat(myPlayerActive.seatIndex);

    await applyPlayerAction(
      sessionId, currentHand.id,
      myPlayerActive, action,
      raiseAmount, nextSeat,
      callAmount, currentHand.street
    );
  };

  const handleAdvanceStreet = async () => {
    if (!currentHand || !sessionId) return;
    const activePlayers = players.filter(p => p.status === 'active').map(sessionPlayerToActivePlayer);
    const firstSeat = activePlayers[0]?.seatIndex ?? 0;
    await advanceStreet(currentHand.id, currentHand.street as any, currentHand.deck, firstSeat);
  };

  const handleResolveHand = async () => {
    if (!currentHand || !sessionId) return;
    const activePlayers = players.map(sessionPlayerToActivePlayer);
    await resolveHand(currentHand.id, sessionId, activePlayers, currentHand.community_cards, currentHand.pot);
    // Clear local hand state so the Deal Hand button appears for the next round
    setCurrentHand(null);
  };

  const handleStartGame = async () => {
    if (!sessionId) return;
    await updateSessionStatus(sessionId, 'active');
  };

  const handleCopyCode = () => {
    if (!session) return;
    navigator.clipboard.writeText(session.inviteCode);
    setCopied(true);
    toast.success("Code copied!");
    setTimeout(() => setCopied(false), 2000);
  };

  // ─── Render: Loading ──────────────────────────────────────────────────────

  if (isLoading) {
    return (
      <div className="flex flex-col h-screen bg-background items-center justify-center">
        <div className="w-8 h-8 rounded-full border-t-2 border-primary animate-spin" />
        <p className="mt-4 text-muted-foreground text-sm">Loading session...</p>
      </div>
    );
  }

  if (!session) return null;

  // ─── Render: Waiting Lobby ────────────────────────────────────────────────

  if (session.status === 'waiting') {
    return (
      <div className="flex flex-col h-screen bg-background overflow-hidden relative">
        <div className="absolute inset-0 bg-secondary/20 pointer-events-none" />

        <header className="flex items-center justify-between px-6 py-4 border-b border-border/50 relative z-10 bg-background/50 backdrop-blur-md">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => navigate("/")} className="rounded-full bg-muted/50">
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div>
              <h2 className="text-xl font-heading font-bold glow-text">{session.config.tableName || "Poker Table"}</h2>
              <p className="text-sm text-muted-foreground flex items-center gap-2">
                <Users className="w-3.5 h-3.5" /> {players.length} / {session.config.playerLimit} Players Waiting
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
            initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
            className="w-24 h-24 rounded-full bg-primary/10 flex items-center justify-center mb-8 border border-primary/20"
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
                  key={player.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.1 }}
                  className="glass-card flex flex-col items-center p-4 border-primary/20"
                >
                  <div className="w-12 h-12 rounded-full bg-accent/20 flex items-center justify-center mb-3 text-xl font-bold font-heading text-accent">
                    {player.player_name.charAt(0).toUpperCase()}
                  </div>
                  <span className="font-semibold text-sm truncate w-full text-center">{player.player_name}</span>
                  <span className="text-[10px] text-muted-foreground mt-1 uppercase tracking-wider">
                    {player.player_id === session.hostId ? '♛ Host' : '● Ready'}
                  </span>
                </motion.div>
              ))}
              {Array.from({ length: Math.max(0, session.config.playerLimit - players.length) }).map((_, idx) => (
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
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mt-16 w-full max-w-sm">
              <Button variant="glow" size="lg" className="w-full py-6 text-lg" onClick={handleStartGame}>
                <Play className="w-5 h-5 mr-2" /> Start Game
              </Button>
            </motion.div>
          )}
        </div>
      </div>
    );
  }

  // ─── Render: Active Game ──────────────────────────────────────────────────

  const communityCards = currentHand?.community_cards ?? [];
  const pot = currentHand?.pot ?? 0;
  const myCards = myPlayerActive?.holeCards ?? [];

  const seatPlayers: PlayerData[] = players
    .filter(p => p.seat_index != null)
    .sort((a, b) => (a.seat_index ?? 0) - (b.seat_index ?? 0))
    .map((sp) => ({
      id: sp.seat_index ?? 0,
      name: sp.player_name,
      chips: sp.chips ?? 0,
      cards: sp.player_id === MY_PLAYER_ID
        ? myCards.map(c => ({ suit: c.suit, rank: c.rank }))
        : [{ suit: 'clubs', rank: '?' }, { suit: 'clubs', rank: '?' }],
      isActive: currentHand?.current_player_seat === sp.seat_index,
      isFolded: sp.status === 'folded',
      isDealer: sp.is_dealer ?? false,
      bet: sp.current_bet ?? 0,
    }));

  const minRaise = (currentHand?.big_blind ?? 20) * 2;
  const myChips = myPlayerActive?.chips ?? 0;

  return (
    <div className="flex flex-col h-screen bg-background overflow-hidden">
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-2 border-b border-border/50">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/")}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h2 className="text-sm font-heading font-semibold">{session.config.tableName || "Poker Table"}</h2>
            <p className="text-[10px] text-muted-foreground">
              Hand {handNumber - 1} · {currentHand?.street ?? 'Waiting'} · Blinds {session.config.smallBlind}/{session.config.bigBlind}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" onClick={() => setShowChat(!showChat)}>
            <MessageCircle className="w-4 h-4" />
          </Button>
          <Button variant="ghost" size="icon"><BarChart3 className="w-4 h-4" /></Button>
        </div>
      </header>

      {/* Game Area */}
      <div className="flex-1 relative flex items-center justify-center p-4">
        {/* Winner Banner */}
        <AnimatePresence>
          {showWinner && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8, y: -20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.8 }}
              className="absolute top-4 left-1/2 -translate-x-1/2 z-50 glass-card px-6 py-3 border-primary/50 text-center shadow-[0_0_40px_rgba(255,255,255,0.1)]"
            >
              <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Winner!</p>
              <p className="text-xl font-heading font-bold glow-text">{showWinner.names.join(' & ')}</p>
              <p className="text-sm text-accent mt-1">{showWinner.hand}</p>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="relative w-full max-w-4xl aspect-[16/10]">
          {/* Oval felt */}
          <div className="absolute inset-[8%] rounded-[50%] border-[6px] border-border/30"
            style={{ background: "radial-gradient(ellipse at center, hsl(160 30% 18%), hsl(160 25% 12%), hsl(var(--background)))", boxShadow: "inset 0 0 60px hsl(var(--background) / 0.5), 0 0 40px hsl(var(--background) / 0.3)" }} />
          <div className="absolute inset-[5%] rounded-[50%] border-[12px]"
            style={{ borderColor: "hsl(var(--card))", boxShadow: "inset 0 2px 8px hsl(var(--background) / 0.5), 0 4px 16px hsl(var(--background) / 0.4)" }} />

          {/* Pot */}
          <motion.div className="absolute left-1/2 top-[38%] -translate-x-1/2 -translate-y-1/2 text-center"
            initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.5 }}>
            <p className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1">Pot</p>
            <ChipStack amount={pot} />
          </motion.div>

          {/* Community Cards */}
          <div className="absolute left-1/2 top-[52%] -translate-x-1/2 -translate-y-1/2 flex gap-1.5">
            {Array.from({ length: 5 }).map((_, i) => (
              <motion.div key={i} initial={{ opacity: 0, rotateY: 180 }} animate={{ opacity: 1, rotateY: communityCards[i] ? 0 : 180 }}
                transition={{ delay: 0.8 + i * 0.2 }}>
                {communityCards[i] ? (
                  <PlayingCard suit={communityCards[i].suit} rank={communityCards[i].rank} delay={0.8 + i * 0.2} />
                ) : (
                  <div className="w-14 h-20 rounded-lg border border-border/20 bg-muted/20" />
                )}
              </motion.div>
            ))}
          </div>

          {/* Player Seats */}
          {seatPlayers.map((player, i) => (
            <PlayerSeat key={player.id} player={player} position={SEAT_POSITIONS[i % SEAT_POSITIONS.length]} index={i} />
          ))}

          {/* Deal / Advance buttons for host */}
          {isHost && (
            <div className="absolute left-1/2 bottom-[16%] -translate-x-1/2 flex gap-2 z-20">
              {!currentHand || currentHand.status === 'completed' ? (
                <Button variant="glow" size="sm" onClick={handleStartHand} disabled={isDealing}>
                  {isDealing ? "Dealing..." : "Deal Hand"}
                </Button>
              ) : currentHand.street !== 'showdown' ? (
                <Button variant="outline" size="sm" onClick={handleAdvanceStreet}>
                  Next Street →
                </Button>
              ) : (
                <Button variant="glow" size="sm" onClick={handleResolveHand}>
                  Resolve & Award Pot
                </Button>
              )}
            </div>
          )}

          {/* Chat Panel */}
          <AnimatePresence>
            {showChat && (
              <motion.div className="absolute right-4 top-16 bottom-24 w-72 glass-card flex flex-col overflow-hidden z-20"
                initial={{ opacity: 0, x: 50 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 50 }}>
                <div className="flex items-center justify-between p-3 border-b border-border/50">
                  <span className="text-sm font-heading font-semibold">Chat</span>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setShowChat(false)}>
                    <XIcon className="w-3 h-3" />
                  </Button>
                </div>
                <div className="flex-1 p-3 overflow-y-auto text-xs text-muted-foreground italic">
                  Chat coming soon...
                </div>
                <div className="p-2 border-t border-border/50 flex gap-1">
                  <Input placeholder="Type..." value={chatMessage} onChange={e => setChatMessage(e.target.value)}
                    className="h-8 text-xs bg-muted/50 border-border/50" />
                  <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0"><Send className="w-3 h-3" /></Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Action Bar */}
      <motion.div className="border-t border-border/50 px-4 py-3 glass-card rounded-none"
        initial={{ y: 50, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.6 }}>
        <div className="max-w-2xl mx-auto flex items-center gap-3">
          {/* Timer */}
          <div className="flex flex-col items-center gap-1 mr-2">
            <div className="relative w-10 h-10">
              <svg className="w-10 h-10 -rotate-90" viewBox="0 0 36 36">
                <circle cx="18" cy="18" r="16" fill="none" strokeWidth="2" stroke="hsl(var(--muted))" />
                <circle cx="18" cy="18" r="16" fill="none" strokeWidth="2.5"
                  stroke={timeLeft <= 10 ? "hsl(var(--destructive))" : "hsl(var(--primary))"}
                  strokeDasharray={`${(timeLeft / 30) * 100} 100`} strokeLinecap="round"
                  className="transition-all duration-1000" />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center text-xs font-heading font-bold">{timeLeft}</span>
            </div>
            <span className="text-[9px] text-muted-foreground flex items-center gap-0.5">
              <Timer className="w-2.5 h-2.5" /> Turn
            </span>
          </div>

          {/* Action Buttons */}
          {isMyTurn ? (
            <>
              <Button variant="outline" className="flex-1 border-destructive/30 text-destructive hover:bg-destructive/10"
                onClick={() => handleAction('fold')}>
                <Hand className="w-4 h-4" /> Fold
              </Button>
              <Button variant="outline" className="flex-1" onClick={() => handleAction('check')}>
                <PhoneCall className="w-4 h-4" /> Check
              </Button>
              <Button variant="outline" className="flex-1" onClick={() => handleAction('call')}>
                Call {currentHand?.big_blind}
              </Button>
              <div className="flex-[2] flex items-center gap-2">
                <Slider value={[raiseAmount]} onValueChange={([v]) => setRaiseAmount(v)}
                  min={minRaise} max={myChips} step={currentHand?.big_blind ?? 20} className="flex-1" />
                <Button variant="glow" className="min-w-[100px]" onClick={() => handleAction('raise')}>
                  <ChevronsUp className="w-4 h-4" /> Raise {raiseAmount}
                </Button>
              </div>
            </>
          ) : (
            <div className="flex-1 text-center text-sm text-muted-foreground">
              {currentHand?.status === 'active'
                ? `Waiting for ${seatPlayers.find(p => p.id === currentHand?.current_player_seat)?.name ?? 'player'}...`
                : isHost ? 'Click "Deal Hand" to start the next hand.' : 'Waiting for host to deal...'
              }
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
};

export default GamePage;
