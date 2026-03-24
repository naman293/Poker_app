import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import {
  ArrowLeft, MessageCircle, X as XIcon, ChevronsUp, Send, Users, Play,
  Copy, Check, Plus, Timer, ArrowRightLeft, Clock, Zap, BarChart,
} from "lucide-react";
import PlayerSeat, { type PlayerData } from "@/components/game/PlayerSeat";
import PlayingCard from "@/components/game/PlayingCard";
import ChipStack from "@/components/game/ChipStack";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import {
  getSessionById, getSessionPlayers, updateSessionStatus, transferHost,
  updateSessionBlinds, endSession, type Session, type SessionPlayer,
} from "@/services/sessionService";
import { startHand, applyPlayerAction, type ActivePlayer, type HandBettingState } from "@/services/gameService";
import type { Card } from "@/services/pokerEngine";
import ChatPanel from "@/components/game/ChatPanel";
import LiveStatsPanel from "@/components/game/LiveStatsPanel";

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
  betting_state?: HandBettingState & { allInRunout?: boolean };
}

// ─── Seat Positions around the oval table ─────────────────────────────────────

const SEAT_POSITIONS = [
  { x: 50, y: 90 }, // bottom center (hero)
  { x: 18, y: 78 }, // bottom left
  { x: 5, y: 50 },  // left
  { x: 18, y: 22 }, // top left
  { x: 40, y: 5 },  // top left-center
  { x: 60, y: 5 },  // top right-center
  { x: 82, y: 22 }, // top right
  { x: 95, y: 50 }, // right
  { x: 82, y: 78 }, // bottom right
];

// ─── Helper ───────────────────────────────────────────────────────────────────

function toActive(sp: SessionPlayer): ActivePlayer {
  return {
    id: sp.id,
    playerId: sp.player_id,
    playerName: sp.player_name,
    seatIndex: sp.seat_index ?? 0,
    chips: sp.chips ?? 1000,
    holeCards: (sp.hole_cards as Card[]) ?? [],
    status: sp.status as ActivePlayer["status"],
    currentBet: sp.current_bet ?? 0,
    totalBet: sp.total_bet ?? 0,
    isDealer: sp.is_dealer ?? false,
    isSmallBlind: sp.is_small_blind ?? false,
    isBigBlind: sp.is_big_blind ?? false,
    lastAction: sp.last_action ?? undefined,
  };
}

// Blind increase schedule
function getNextBlinds(sb: number, bb: number): { sb: number; bb: number } {
  const newSb = Math.round(sb * 1.5 / 5) * 5 || sb + 5;
  return { sb: newSb, bb: newSb * 2 };
}

function increaseEveryN(config: Session["config"]): number {
  return config.blindIncrease === "slow" ? 15 :
    config.blindIncrease === "medium" ? 10 :
      config.blindIncrease === "fast" ? 5 : 0;
}

// ─── Main Component ───────────────────────────────────────────────────────────

const GamePage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get("session");
  const { user, profile } = useAuth();

  const queryClient = useQueryClient();

  const { data: session = null, isLoading: isSessionLoading } = useQuery({
    queryKey: ['session', sessionId],
    queryFn: () => getSessionById(sessionId!),
    initialData: () => {
      if (typeof window === "undefined" || !sessionId) return undefined;
      const cached = sessionStorage.getItem(`poker_session_${sessionId}`);
      return cached ? JSON.parse(cached) : undefined;
    },
    enabled: !!sessionId,
  });

  const { data: players = [], isLoading: isPlayersLoading } = useQuery({
    queryKey: ['players', sessionId],
    queryFn: () => getSessionPlayers(sessionId!),
    initialData: () => {
      if (typeof window === "undefined" || !sessionId) return undefined;
      const cached = sessionStorage.getItem(`poker_players_${sessionId}`);
      return cached ? JSON.parse(cached) : undefined;
    },
    enabled: !!sessionId,
  });

  const { data: currentHand = null, isLoading: isHandLoading } = useQuery({
    queryKey: ['hand', sessionId],
    queryFn: async () => {
      const sess = await getSessionById(sessionId!);
      if (!sess?.current_hand_id) return null;
      const { data } = await supabase.from("hands").select("*").eq("id", sess.current_hand_id).single();
      return data?.status === "active" ? (data as Hand) : null;
    },
    initialData: () => {
      if (typeof window === "undefined" || !sessionId) return undefined;
      const cached = sessionStorage.getItem(`poker_hand_${sessionId}`);
      return cached ? JSON.parse(cached) : undefined;
    },
    enabled: !!sessionId,
  });

  // Keep local state in sync with React Query output safely
  useEffect(() => {
    const me = players.find(p => p.player_id === user?.id);
    if (me) setMyTimeBankChips((me as SessionPlayer & { time_bank_chips?: number }).time_bank_chips ?? 10);
  }, [players, user?.id]);

  const setSession = useCallback((updater: Session | ((prev: Session | undefined | null) => Session | null)) => {
    queryClient.setQueryData(['session', sessionId], updater);
  }, [queryClient, sessionId]);

  const setPlayers = useCallback((updater: SessionPlayer[] | ((prev: SessionPlayer[] | undefined) => SessionPlayer[])) => {
    queryClient.setQueryData(['players', sessionId], updater);
  }, [queryClient, sessionId]);

  const setCurrentHand = useCallback((updater: Hand | null | ((prev: Hand | undefined | null) => Hand | null)) => {
    queryClient.setQueryData(['hand', sessionId], updater);
  }, [queryClient, sessionId]);

  const isInitialLoading = isSessionLoading && !session;

  useEffect(() => {
    if (session) sessionStorage.setItem(`poker_session_${sessionId}`, JSON.stringify(session));
  }, [session, sessionId]);
  useEffect(() => {
    if (players.length > 0) sessionStorage.setItem(`poker_players_${sessionId}`, JSON.stringify(players));
  }, [players, sessionId]);
  useEffect(() => {
    if (currentHand) sessionStorage.setItem(`poker_hand_${sessionId}`, JSON.stringify(currentHand));
  }, [currentHand, sessionId]);

  const [isDealing, setIsDealing] = useState(false);
  const [copied, setCopied] = useState(false);

  // UI/Game state
  const [raiseAmount, setRaiseAmount] = useState(0);
  const [showChat, setShowChat] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [showWinner, setShowWinner] = useState<{ names: string[]; hand: string; pot: number } | null>(null);
  const [lastActions, setLastActions] = useState<Record<string, { action: string; amount: number }>>({});
  const [handNumber, setHandNumber] = useState(1);

  // New features state
  const [myTimeBankChips, setMyTimeBankChips] = useState(10);
  const [onlinePlayerIds, setOnlinePlayerIds] = useState<Set<string>>(new Set());
  const [hostTransferTarget, setHostTransferTarget] = useState<SessionPlayer | null>(null);
  const [showTimeBankWarning, setShowTimeBankWarning] = useState(false);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const presenceChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  // ─── Realtime ────────────────────────────────────────────────────────────

  useEffect(() => {
    if (!sessionId) { navigate("/dashboard"); return; }

    const roomSub = supabase
      .channel("room_" + sessionId)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "sessions", filter: `id=eq.${sessionId}` }, payload => {
        setSession(prev => prev ? ({ ...prev, ...payload.new } as Session) : prev as Session);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "session_players", filter: `session_id=eq.${sessionId}` }, () => {
        queryClient.invalidateQueries({ queryKey: ['players', sessionId] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "hands", filter: `session_id=eq.${sessionId}` }, payload => {
        const h = payload.new as Hand;
        setCurrentHand(h.status === "active" ? h : null);
        if (h.status === "completed") {
          queryClient.invalidateQueries({ queryKey: ['players', sessionId] });
        }
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "hand_actions", filter: `session_id=eq.${sessionId}` }, payload => {
        const a = payload.new as { player_id: string; action: string; amount: number };
        setLastActions(prev => ({ ...prev, [a.player_id]: { action: a.action, amount: a.amount } }));
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "hands", filter: `session_id=eq.${sessionId}` }, payload => {
        const h = payload.new as Hand;
        if (h.status === "completed" && h.winner_player_ids?.length > 0) {
          getSessionPlayers(sessionId!).then(freshPlayers => {
            const winnerNames = h.winner_player_ids.map(wid =>
              freshPlayers.find(pp => pp.player_id === wid)?.player_name ?? "Unknown"
            );
            setShowWinner({ names: winnerNames, hand: h.winning_hand ?? "", pot: h.pot ?? 0 });
            import("@/lib/sounds").then(({ playWinChime }) => playWinChime());
            setTimeout(() => { setShowWinner(null); setLastActions({}); }, 5000);
          });
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(roomSub);
    };
  }, [sessionId, navigate, user?.id, setSession, setCurrentHand, queryClient]);

  // Redirect to summary if session ends
  useEffect(() => {
    if (session?.status === 'completed') {
      navigate(`/session/${sessionId}/summary`);
    }
  }, [session?.status, navigate, sessionId]);

  // ─── Presence (online/offline detection) ──────────────────────────────────

  useEffect(() => {
    if (!sessionId || !user) return;

    const ch = supabase.channel("presence_" + sessionId, {
      config: { presence: { key: user.id } },
    });
    presenceChannelRef.current = ch;

    ch.on("presence", { event: "sync" }, () => {
      const state = ch.presenceState();
      setOnlinePlayerIds(new Set(Object.keys(state)));
    }).subscribe(async status => {
      if (status === "SUBSCRIBED") {
        await ch.track({ userId: user.id, name: profile?.username ?? "Player" });
      }
    });

    return () => { supabase.removeChannel(ch); };
  }, [sessionId, user?.id, profile?.username]);

  // ─── Derived state ─────────────────────────────────────────────────────────

  const MY_ID = user?.id ?? "";
  const myPlayer = players.find(p => p.player_id === MY_ID);
  const myActive = myPlayer ? toActive(myPlayer) : null;
  const isHost = session?.hostId === MY_ID;

  const bettingState: HandBettingState = useMemo(() => currentHand?.betting_state ?? {
    street: currentHand?.street ?? "preflop",
    maxBet: currentHand?.big_blind ?? 20,
    lastRaiserSeat: -1,
    actedSeats: [],
  }, [currentHand]);

  const maxBet = bettingState.maxBet ?? 0;
  const callAmount = Math.max(0, maxBet - (myActive?.currentBet ?? 0));
  const isMyTurn = currentHand?.status === "active"
    && currentHand?.current_player_seat === myActive?.seatIndex;
  const canCheck = isMyTurn && callAmount === 0;
  const canCall = isMyTurn && callAmount > 0;
  const minRaise = currentHand?.big_blind ?? 20;
  const minRaiseTotal = maxBet + minRaise;
  const myChips = myActive?.chips ?? 0;
  const canRaise = isMyTurn && myChips > callAmount;
  const canAllIn = isMyTurn && myChips > 0;
  const isAllInRunout = !!currentHand?.betting_state?.allInRunout;

  // Check if current active player is disconnected
  const activePlayerObj = players.find(p => p.seat_index === currentHand?.current_player_seat);
  const activePlayerIsOnline = !activePlayerObj || onlinePlayerIds.size === 0
    || onlinePlayerIds.has(activePlayerObj.player_id);

  // ─── Turn timer ────────────────────────────────────────────────────────────

  useEffect(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    setShowTimeBankWarning(false);

    if (!isMyTurn || !currentHand || isAllInRunout) {
      setTimeLeft(null);
      return;
    }

    const turnTimer = session?.config?.turnTimer ?? 30;
    setTimeLeft(turnTimer);

    timerRef.current = setInterval(() => {
      setTimeLeft(prev => {
        if (prev === null || prev <= 1) {
          clearInterval(timerRef.current!);
          handleAction("fold");
          return null;
        }
        if (prev === 11) setShowTimeBankWarning(true); // warn at 10s left
        return prev - 1;
      });
    }, 1000);

    return () => { if (timerRef.current) clearInterval(timerRef.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMyTurn, currentHand?.current_player_seat]);

  // ─── Host auto-fold disconnected player ────────────────────────────────────

  useEffect(() => {
    if (!isHost || !currentHand || !activePlayerObj || activePlayerIsOnline || isAllInRunout) return;
    if (currentHand.status !== "active") return;

    // Active player is offline — auto-fold after 10s grace period
    const grace = setTimeout(async () => {
      const disconnectedActive = toActive(activePlayerObj);
      const allActivePlayers = players.map(toActive);
      try {
        await applyPlayerAction(
          sessionId!, currentHand.id, disconnectedActive, "fold", 0, allActivePlayers, bettingState, currentHand.big_blind
        );
        toast(`Auto-folded ${activePlayerObj.player_name} (disconnected)`);
      } catch (_) { /* ignore */ }
    }, 10_000);

    return () => clearTimeout(grace);
  }, [activePlayerObj?.player_id, activePlayerObj?.player_name, activePlayerIsOnline, currentHand?.current_player_seat, sessionId, currentHand?.id, currentHand?.big_blind, players, bettingState]);

  // ─── Default raise amount ──────────────────────────────────────────────────

  useEffect(() => {
    if (currentHand) {
      const defaultRaise = Math.min(minRaiseTotal, (myActive?.chips ?? 0) + (myActive?.currentBet ?? 0));
      setRaiseAmount(defaultRaise);
    }
  }, [currentHand?.id, currentHand?.current_player_seat, minRaiseTotal, myActive?.chips, myActive?.currentBet]);

  // ─── Actions ──────────────────────────────────────────────────────────────

  const handleAction = useCallback(async (action: "fold" | "check" | "call" | "raise" | "all_in") => {
    if (!currentHand || !myActive || !sessionId) return;
    if (!isMyTurn) return;

    if (timerRef.current) clearInterval(timerRef.current);
    setTimeLeft(null);
    setShowTimeBankWarning(false);

    const allActivePlayers = players.map(toActive);
    try {
      await applyPlayerAction(
        sessionId, currentHand.id, myActive, action,
        action === "raise" ? raiseAmount - (myActive.currentBet) : 0,
        allActivePlayers, bettingState, currentHand.big_blind,
      );
    } catch (e: unknown) {
      toast.error("Action failed: " + (e as Error).message);
    }
  }, [currentHand, myActive, sessionId, players, raiseAmount, bettingState, isMyTurn]);

  // ─── Time Bank ────────────────────────────────────────────────────────────

  const handleUseTimeBank = async () => {
    if (!myPlayer || myTimeBankChips <= 0 || !isMyTurn) return;
    const newCount = myTimeBankChips - 1;
    setMyTimeBankChips(newCount);
    setTimeLeft(prev => (prev ?? 0) + 25);
    setShowTimeBankWarning(false);

    // Update in DB (column may not exist yet — handled gracefully)
    await supabase.from("session_players")
      .update({ time_bank_chips: newCount } as Record<string, unknown>)
      .eq("id", myPlayer.id);

    toast.success("⏱ Time Bank used! +25 seconds");
  };

  // ─── Start hand (with blind increase) ────────────────────────────────────

  const handleStartHand = async () => {
    if (!session || !sessionId) return;
    setIsDealing(true);
    try {
      let sb = session.config.smallBlind;
      let bb = session.config.bigBlind;

      // Blind increase check
      const everyN = increaseEveryN(session.config);
      if (everyN > 0 && handNumber > 1 && (handNumber - 1) % everyN === 0) {
        const next = getNextBlinds(sb, bb);
        sb = next.sb;
        bb = next.bb;
        await updateSessionBlinds(sessionId, session.config, sb, bb);
        setSession(prev => prev ? { ...prev, config: { ...prev.config, smallBlind: sb, bigBlind: bb } } : prev);
        toast.success(`📈 Blinds increased → ${sb}/${bb}!`, { duration: 4000 });
      }

      const activePlayers = players
        .filter(p => p.status !== "eliminated" && (p.chips ?? 0) > 0)
        .map(toActive);
      const dealerSeat = session.current_dealer_seat ?? -1;
      await startHand(sessionId, activePlayers, dealerSeat, sb, bb, handNumber);
      setHandNumber(n => n + 1);
    } catch (e: unknown) {
      toast.error("Failed to deal: " + (e as Error).message);
    } finally {
      setIsDealing(false);
    }
  };

  // ─── Start game (waiting lobby) ───────────────────────────────────────────

  const handleStartGame = async () => {
    if (!sessionId) return;
    const seated = await getSessionPlayers(sessionId);
    const updates = seated.map((p, i) =>
      supabase.from("session_players").update({
        seat_index: i,
        chips: session?.config.startingChips ?? 1000,
        time_bank_chips: 10,
      } as Record<string, unknown>).eq("id", p.id)
    );
    await Promise.all(updates);
    await updateSessionStatus(sessionId, "active");
  };

  // ─── Host Transfer & End Session ──────────────────────────────────────────

  const handleTransferHost = async (newHostId: string) => {
    if (!sessionId || !isHost) return;
    try {
      await transferHost(sessionId, newHostId);
      toast.success("Host role transferred!");
      setHostTransferTarget(null);
    } catch (e: unknown) {
      toast.error("Transfer failed: " + (e as Error).message);
    }
  };

  const handleEndSession = async () => {
    if (!sessionId || !session || !players) return;
    const confirm = window.confirm("Are you sure you want to end this session? This will finalize profits and close the table.");
    if (!confirm) return;
    try {
      await endSession(sessionId, players, session.config.startingChips || 1000);
      toast.success("Session ended. Redirecting to summary...");
    } catch (e: unknown) {
      toast.error("Failed to end session: " + (e as Error).message);
    }
  };

  const handleCopyCode = () => {
    if (!session) return;
    navigator.clipboard.writeText(session.inviteCode);
    setCopied(true);
    toast.success("Code copied!");
    setTimeout(() => setCopied(false), 2000);
  };

  // ─── Loading ──────────────────────────────────────────────────────────────

  if (isInitialLoading) {
    return (
      <div className="flex flex-col h-screen items-center justify-center" style={{ background: 'linear-gradient(160deg, hsl(230 35% 7%) 0%, hsl(228 32% 8%) 100%)' }}>
        <div className="w-12 h-12 rounded-full border-2 border-amber-500/30 border-t-amber-500 animate-spin mb-4" />
        <p className="text-muted-foreground text-sm font-heading">Loading table...</p>
      </div>
    );
  }

  if (!session) return null;

  // ─── Waiting Lobby ────────────────────────────────────────────────────────

  if (session.status === "waiting") {
    return (
      <div className="flex flex-col h-screen overflow-hidden relative" style={{ background: 'linear-gradient(160deg, hsl(230 38% 6%) 0%, hsl(228 32% 9%) 100%)' }}>
        <header className="flex items-center justify-between px-6 py-4 border-b border-amber-500/10 relative z-10 backdrop-blur-md" style={{ background: 'hsl(230 38% 6% / 0.8)' }}>
          <div className="flex items-center gap-4">
            <button onClick={() => navigate("/dashboard")} className="w-9 h-9 rounded-xl bg-muted/40 hover:bg-muted/60 flex items-center justify-center transition-colors">
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h2 className="text-lg font-heading font-bold" style={{ color: 'hsl(45 95% 78%)' }}>{session.config.tableName || "Poker Table"}</h2>
              <p className="text-xs text-muted-foreground flex items-center gap-2">
                <Users className="w-3 h-3" /> {players.length} / {session.config.playerLimit} Players Joined
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 px-4 py-2 rounded-xl border border-amber-500/20" style={{ background: 'hsl(38 85% 55% / 0.05)' }}>
            <span className="text-[10px] font-semibold text-amber-400/60 uppercase tracking-widest">Invite Code</span>
            <span className="font-mono font-bold text-amber-300 tracking-widest">{session.inviteCode}</span>
            <button className="ml-2 hover:text-amber-400 transition-colors" onClick={handleCopyCode}>
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-muted-foreground" />}
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-6 md:p-12 relative z-10 max-w-5xl mx-auto w-full flex flex-col items-center">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
            className="w-24 h-24 rounded-full flex items-center justify-center mb-8 border border-amber-500/20"
            style={{ background: 'radial-gradient(circle, hsl(38 85% 55% / 0.1), hsl(38 85% 55% / 0.04))', animation: 'goldPulse 3s ease-in-out infinite' }}
          >
            <Users className="w-10 h-10" style={{ color: 'hsl(38 85% 55%)' }} />
          </motion.div>
          <h1 className="text-2xl font-bold font-heading mb-2" style={{ color: 'hsl(45 95% 78%)' }}>Waiting for Players...</h1>
          <p className="text-muted-foreground text-center max-w-md mb-12">
            Share the invite code with your friends. The host can start when everyone joins.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 w-full">
            <AnimatePresence>
              {players.map((player, idx) => (
                <motion.div
                  key={player.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.1 }}
                  className={`premium-card flex flex-col items-center p-4 ${
                    player.player_id === MY_ID ? "border-amber-500/40" :
                    player.player_id === session.hostId ? "border-purple-500/30" : "border-border/30"
                  }`}
                >
                  <div className="w-12 h-12 rounded-full flex items-center justify-center mb-3 text-xl font-bold font-heading"
                    style={{ background: player.player_id === MY_ID ? 'linear-gradient(135deg, hsl(38 85% 50%), hsl(28 90% 40%))' : 'hsl(228 28% 18%)', color: player.player_id === MY_ID ? 'hsl(228 35% 7%)' : 'hsl(45 60% 70%)' }}>
                    {player.player_name.charAt(0).toUpperCase()}
                  </div>
                  <span className="font-semibold text-sm truncate w-full text-center" style={{ color: player.player_id === MY_ID ? 'hsl(45 95% 75%)' : undefined }}>{player.player_name}</span>
                  <span className="text-[10px] mt-1 uppercase tracking-wider"
                    style={{ color: player.player_id === session.hostId ? 'hsl(270 70% 70%)' : player.player_id === MY_ID ? 'hsl(38 85% 55%)' : 'hsl(var(--muted-foreground))' }}>
                    {player.player_id === session.hostId ? "♛ Host" : player.player_id === MY_ID ? "● You" : "● Ready"}
                  </span>
                  {/* Host transfer button */}
                  {isHost && player.player_id !== MY_ID && (
                    <Button
                      variant="ghost" size="sm"
                      className="mt-2 h-6 text-[10px] text-muted-foreground hover:text-accent gap-1"
                      onClick={() => setHostTransferTarget(player)}
                    >
                      <ArrowRightLeft className="w-3 h-3" /> Make Host
                    </Button>
                  )}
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

          {isHost && players.length >= 2 && (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mt-16 w-full max-w-sm">
              <button className="w-full h-14 gold-button rounded-2xl text-amber-950 font-bold font-heading text-base flex items-center justify-center gap-2" onClick={handleStartGame}>
                <Play className="w-5 h-5" /> Start Game ({players.length} players)
              </button>
            </motion.div>
          )}
          {isHost && players.length < 2 && (
            <p className="mt-12 text-sm text-muted-foreground italic opacity-60">Need at least 2 players to start.</p>
          )}
          {!isHost && (
            <p className="mt-12 text-sm text-muted-foreground italic">Waiting for host to start the game...</p>
          )}
        </div>

        {/* Host Transfer Confirmation */}
        <AnimatePresence>
          {hostTransferTarget && (
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 bg-background/80 backdrop-blur-sm flex items-center justify-center z-50"
              onClick={() => setHostTransferTarget(null)}
            >
              <motion.div
                initial={{ scale: 0.9 }} animate={{ scale: 1 }} exit={{ scale: 0.9 }}
                className="glass-card p-6 max-w-sm w-full mx-4 text-center"
                onClick={e => e.stopPropagation()}
              >
                <ArrowRightLeft className="w-10 h-10 text-accent mx-auto mb-4" />
                <h3 className="text-lg font-heading font-bold mb-2">Transfer Host</h3>
                <p className="text-muted-foreground text-sm mb-6">
                  Make <strong>{hostTransferTarget.player_name}</strong> the new host?
                  You will lose host controls.
                </p>
                <div className="flex gap-3">
                  <Button variant="outline" className="flex-1" onClick={() => setHostTransferTarget(null)}>Cancel</Button>
                  <Button variant="glow" className="flex-1" onClick={() => handleTransferHost(hostTransferTarget.player_id)}>
                    Confirm
                  </Button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  // ─── Active Game ──────────────────────────────────────────────────────────

  const communityCards = currentHand?.community_cards ?? [];
  const pot = currentHand?.pot ?? 0;
  const myCards = (myActive?.holeCards ?? []) as Card[];
  const activePlayerName = players.find(p => p.seat_index === currentHand?.current_player_seat)?.player_name ?? "";

  const seatPlayers: PlayerData[] = players
    .filter(p => p.seat_index != null)
    .sort((a, b) => (a.seat_index ?? 0) - (b.seat_index ?? 0))
    .map(sp => ({
      id: sp.seat_index ?? 0,
      name: sp.player_name + (sp.player_id === MY_ID ? " (You)" : ""),
      chips: sp.chips ?? 0,
      isMe: sp.player_id === MY_ID,
      cards: sp.player_id === MY_ID
        ? myCards.map(c => ({ suit: c.suit, rank: c.rank }))
        : sp.status === "folded"
          ? []
          : [{ suit: "clubs" as const, rank: "?" as const }, { suit: "clubs" as const, rank: "?" as const }],
      isActive: currentHand?.current_player_seat === sp.seat_index && currentHand?.status === "active",
      isFolded: sp.status === "folded",
      isDealer: sp.is_dealer ?? false,
      isAllIn: sp.status === "all_in",
      bet: sp.current_bet ?? 0,
      lastAction: lastActions[sp.player_id]?.action,
      isDisconnected: onlinePlayerIds.size > 0 && !onlinePlayerIds.has(sp.player_id) && sp.status !== "folded" && sp.status !== "eliminated",
    }));

  const isAnyAllIn = seatPlayers.some(p => p.isAllIn);

  const streetLabel: Record<string, string> = {
    preflop: "Pre-Flop", flop: "Flop", turn: "Turn", river: "River", showdown: "Showdown",
  };

  return (
    <div className="flex flex-col h-screen overflow-hidden" style={{ background: 'linear-gradient(160deg, hsl(230 38% 6%) 0%, hsl(228 32% 9%) 100%)' }}>
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-2.5 border-b border-amber-500/10 backdrop-blur-md z-10 shrink-0" style={{ background: 'hsl(230 38% 6% / 0.9)' }}>
        <div className="flex items-center gap-3">
          <button onClick={() => navigate("/dashboard")} className="w-8 h-8 rounded-lg bg-muted/40 hover:bg-muted/60 flex items-center justify-center transition-colors">
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h2 className="text-sm font-heading font-semibold" style={{ color: 'hsl(45 95% 78%)' }}>{session.config.tableName || "Poker Table"}</h2>
            <p className="text-[10px] text-muted-foreground">
              Hand {handNumber} · {streetLabel[currentHand?.street ?? ""] ?? "Waiting"} · Blinds {session.config.smallBlind}/{session.config.bigBlind}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {/* Host End Session button */}
          {isHost && (
            <Button variant="outline" size="sm" className="h-7 text-[10px] gap-1 text-destructive border-destructive/30 hover:bg-destructive/10" onClick={handleEndSession}>
              End Session
            </Button>
          )}
          {/* Host Transfer button (in game) */}
          {isHost && (
            <Button variant="ghost" size="sm" className="h-7 text-[10px] gap-1 text-muted-foreground"
              onClick={() => {
                const others = players.filter(p => p.player_id !== MY_ID && p.status !== "eliminated");
                if (others.length === 1) setHostTransferTarget(others[0]);
                else toast("Click a player to transfer host");
              }}>
              <ArrowRightLeft className="w-3 h-3" />
            </Button>
          )}
          <div className="flex items-center gap-2 bg-muted/30 px-3 py-1 rounded-full border border-border/30">
            <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Code</span>
            <span className="font-mono font-bold text-xs tracking-widest">{session.inviteCode}</span>
            <Button variant="ghost" size="icon" className="h-5 w-5" onClick={handleCopyCode}>
              {copied ? <Check className="w-2.5 h-2.5 text-green-500" /> : <Copy className="w-2.5 h-2.5" />}
            </Button>
          </div>
          <Button variant="ghost" size="icon" onClick={() => { setShowStats(!showStats); setShowChat(false); }}>
            <BarChart className="w-4 h-4" />
          </Button>
          <div className="relative">
            <Button variant="ghost" size="icon" onClick={() => { setShowChat(!showChat); setShowStats(false); setUnreadChatCount(0); }}>
              <MessageCircle className="w-4 h-4" />
            </Button>
            {unreadChatCount > 0 && !showChat && (
              <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-[9px] font-bold text-destructive-foreground">
                {unreadChatCount > 9 ? '9+' : unreadChatCount}
              </span>
            )}
          </div>
        </div>
      </header>

      {/* Game Table */}
      <div className="flex-1 relative flex items-center justify-center p-2 md:p-4 overflow-hidden">

        {/* Winner Banner (Celebratory Animation) */}
        <AnimatePresence>
          {showWinner && (
            <motion.div
              initial={{ opacity: 0, scale: 0.5, y: -40 }}
              animate={{ opacity: 1, scale: 1.2, y: 0 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ type: "spring", bounce: 0.5, duration: 0.8 }}
              className="absolute top-[20%] left-1/2 -translate-x-1/2 z-50 premium-card px-10 py-6 border-amber-500/50 text-center"
              style={{ boxShadow: '0 0 80px hsl(38 85% 55% / 0.35), inset 0 1px 0 hsl(45 100% 80% / 0.15)' }}
            >
              <motion.div
                animate={{ rotate: [0, -10, 10, -10, 10, 0] }}
                transition={{ duration: 1, repeat: Infinity, repeatDelay: 1 }}
              >
                <p className="text-4xl pb-2">🏆</p>
              </motion.div>
              <p className="text-xs text-yellow-400 uppercase tracking-widest mb-1 font-bold">Winner</p>
              <p className="text-3xl font-heading font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-300 to-yellow-600 drop-shadow-sm flex items-center justify-center">
                {showWinner.names.join(" & ")}
              </p>
              <p className="text-lg text-yellow-500/90 mt-2 font-medium">{showWinner.hand} <span className="text-white/50">·</span> +{showWinner.pot} chips</p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* All-in Runout indicator */}
        <AnimatePresence>
          {isAllInRunout && currentHand?.status === "active" && (
            <motion.div
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              className="absolute top-16 left-1/2 -translate-x-1/2 z-40 bg-yellow-400/20 border border-yellow-400/40 text-yellow-300 text-xs px-4 py-1.5 rounded-full font-semibold"
            >
              ⚡ All-In — Revealing cards...
            </motion.div>
          )}
        </AnimatePresence>

        <div className="relative w-full max-w-4xl" style={{ aspectRatio: "16/10" }}>
          {/* All-In Dramatic Vignette */}
          <AnimatePresence>
            {isAnyAllIn && currentHand?.status === "active" && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.8 }}
                className="absolute inset-0 z-10 pointer-events-none rounded-[50%]"
                style={{
                  background: "radial-gradient(circle, transparent 30%, rgba(0,0,0,0.85) 100%)",
                  boxShadow: "inset 0 0 100px rgba(255, 50, 50, 0.2)"
                }}
              />
            )}
          </AnimatePresence>

          {/* Outer rail (oak wood look) */}
          <div className="absolute inset-[3%] rounded-[50%] table-rail"
            style={{ boxShadow: '0 8px 40px hsl(var(--background) / 0.7), inset 0 3px 8px hsl(28 40% 40% / 0.3), inset 0 -3px 8px hsl(var(--background) / 0.5)' }} />
          {/* Inner rail border */}
          <div className="absolute inset-[6%] rounded-[50%] border-[3px] border-amber-900/30" />
          {/* Felt surface */}
          <div className="absolute inset-[7%] rounded-[50%] felt-surface"
            style={{ boxShadow: 'inset 0 0 80px hsl(var(--background) / 0.6), inset 0 0 30px hsl(152 40% 10% / 0.8)' }} />

          {/* Center: Pot + Street */}
          <div className="absolute left-1/2 top-[36%] -translate-x-1/2 -translate-y-1/2 text-center pointer-events-none">
            <p className="text-[9px] text-muted-foreground uppercase tracking-widest mb-0.5">
              {streetLabel[currentHand?.street ?? ""] ?? ""}
            </p>
            <p className="text-[9px] text-muted-foreground/60 uppercase tracking-wider mb-1">Pot</p>
            <ChipStack amount={pot} />
          </div>

          {/* Community Cards */}
          <div className="absolute left-1/2 top-[54%] -translate-x-1/2 -translate-y-1/2 flex gap-1.5">
            {Array.from({ length: 5 }).map((_, i) => (
              <motion.div key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 * i }}>
                {communityCards[i] ? (
                  <PlayingCard suit={communityCards[i].suit} rank={communityCards[i].rank} delay={0.1 * i} />
                ) : (
                  <div className="w-12 h-16 md:w-14 md:h-20 rounded-lg border border-border/20 bg-muted/10" />
                )}
              </motion.div>
            ))}
          </div>

          {/* Player Seats */}
          {seatPlayers.map((player, i) => (
            <PlayerSeat
              key={player.id}
              player={player}
              position={SEAT_POSITIONS[i % SEAT_POSITIONS.length]}
              index={i}
            />
          ))}

          {/* Host Deal Controls */}
          {isHost && (
            <div className="absolute left-1/2 bottom-[11%] -translate-x-1/2 flex gap-2 z-20">
              {(!currentHand || currentHand.status === "completed") && (
                <Button variant="glow" size="sm" onClick={handleStartHand} disabled={isDealing}>
                  {isDealing ? "Dealing..." : "🃏 Deal Hand"}
                </Button>
              )}
            </div>
          )}

          {/* Chat Panel Component */}
          <AnimatePresence>
            {showChat && sessionId && myActive && (
              <ChatPanel
                sessionId={sessionId}
                myPlayerId={myActive.playerId}
                myPlayerName={myActive.playerName}
                onClose={() => setShowChat(false)}
                onMessageReceived={() => {
                  if (!showChat) setUnreadChatCount(c => c + 1);
                }}
              />
            )}
          </AnimatePresence>

          {/* Stats Panel Component */}
          <AnimatePresence>
            {showStats && sessionId && myActive && (
              <LiveStatsPanel
                sessionId={sessionId}
                myPlayerId={myActive.playerId}
                players={players}
                onClose={() => setShowStats(false)}
              />
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Action Bar */}
      <motion.div
        className="border-t border-amber-500/10 px-4 py-3 backdrop-blur-md shrink-0"
        style={{ background: 'hsl(230 38% 6% / 0.95)' }}
        initial={{ y: 50, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.4 }}
      >
        <div className="max-w-2xl mx-auto">
          {isMyTurn ? (
            <div className="flex flex-col gap-2">
              {/* Timer + Time Bank warning */}
              <AnimatePresence>
                {showTimeBankWarning && myTimeBankChips > 0 && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
                    className="flex items-center justify-between bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-1.5"
                  >
                    <span className="text-xs text-amber-400 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      Running out of time! Use Time Bank?
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-6 text-[10px] border-amber-500/30 text-amber-400 hover:bg-amber-500/20 gap-1"
                      onClick={handleUseTimeBank}
                    >
                      <Zap className="w-3 h-3" />
                      +25s ({myTimeBankChips} left)
                    </Button>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="flex items-center gap-2">
                {/* Timer ring */}
                <div className="flex flex-col items-center gap-0.5 shrink-0">
                  <div className="relative w-10 h-10">
                    <svg className="w-10 h-10 -rotate-90" viewBox="0 0 36 36">
                      <circle cx="18" cy="18" r="15" fill="none" strokeWidth="2" stroke="hsl(var(--muted))" />
                      <circle cx="18" cy="18" r="15" fill="none" strokeWidth="2.5"
                        stroke={(timeLeft ?? 0) <= 10 ? "hsl(var(--destructive))" : "hsl(var(--primary))"}
                        strokeDasharray={`${((timeLeft ?? 0) / (session.config.turnTimer ?? 30)) * 94} 94`}
                        strokeLinecap="round"
                        className={`transition-all duration-1000 ${(timeLeft ?? 0) <= 10 ? "drop-shadow-[0_0_4px_hsl(var(--destructive))]" : ""}`}
                      />
                    </svg>
                    <span className={`absolute inset-0 flex items-center justify-center text-xs font-heading font-bold ${(timeLeft ?? 0) <= 10 ? "text-destructive" : ""}`}>
                      {timeLeft ?? "-"}
                    </span>
                  </div>
                  <span className="text-[8px] text-muted-foreground flex items-center gap-0.5">
                    <Timer className="w-2 h-2" /> Turn
                  </span>
                </div>

                {/* Time Bank chips indicator */}
                {myTimeBankChips > 0 && (
                  <div className="flex flex-col items-center gap-0.5 shrink-0">
                    <button
                      onClick={handleUseTimeBank}
                      className="text-[9px] bg-amber-500/20 text-amber-400 px-1.5 py-1 rounded font-bold hover:bg-amber-500/30 transition-colors"
                      title={`Use Time Bank (+25s)`}
                    >
                      ⏱ ×{myTimeBankChips}
                    </button>
                  </div>
                )}

                {/* Action buttons */}
                <Button
                  variant="outline" size="sm"
                  className="flex-1 border-destructive/40 text-destructive hover:bg-destructive/10"
                  onClick={() => handleAction("fold")}
                >
                  Fold
                </Button>

                {canCheck && (
                  <Button variant="outline" size="sm" className="flex-1" onClick={() => handleAction("check")}>
                    Check
                  </Button>
                )}

                {canCall && (
                  <Button variant="outline" size="sm" className="flex-1" onClick={() => handleAction("call")}>
                    Call {callAmount}
                  </Button>
                )}

                {canRaise && (
                  <div className="flex-[2.5] flex items-center gap-2">
                    <div className="flex-1">
                      <Slider
                        value={[raiseAmount]}
                        onValueChange={([v]) => setRaiseAmount(v)}
                        min={minRaiseTotal}
                        max={(myActive?.chips ?? 0) + (myActive?.currentBet ?? 0)}
                        step={currentHand?.big_blind ?? 20}
                      />
                      <div className="flex justify-between mt-0.5">
                        <span className="text-[8px] text-muted-foreground">Min {minRaiseTotal}</span>
                        <span className="text-[8px] text-muted-foreground">All-in {(myActive?.chips ?? 0) + (myActive?.currentBet ?? 0)}</span>
                      </div>
                    </div>
                    <Button variant="glow" size="sm" className="min-w-[90px] shrink-0" onClick={() => handleAction("raise")}>
                      <ChevronsUp className="w-3.5 h-3.5 mr-1" /> {raiseAmount}
                    </Button>
                  </div>
                )}

                {canAllIn && !canRaise && (
                  <Button variant="glow" size="sm" className="flex-1" onClick={() => handleAction("all_in")}>
                    All-In {myChips}
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between">
              <div className="text-sm text-muted-foreground">
                {isAllInRunout ? (
                  <span className="text-yellow-400 flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5" /> All-In Runout — revealing cards automatically...
                  </span>
                ) : currentHand?.status === "active" && activePlayerName ? (
                  <span>
                    ⏳ Waiting for <strong>{activePlayerName}</strong>
                    {!activePlayerIsOnline && <span className="text-red-400 ml-1">(disconnected)</span>}
                    {" "}to act...
                  </span>
                ) : !currentHand && isHost ? (
                  <span className="text-xs">Click <strong>Deal Hand</strong> above to start the next hand.</span>
                ) : !currentHand ? (
                  <span className="text-xs">Waiting for host to deal...</span>
                ) : null}
              </div>
              <div className="text-xs text-muted-foreground">
                Your chips: <span className="font-bold text-primary">{myActive?.chips ?? 0}</span>
                {myTimeBankChips > 0 && <span className="ml-2 text-amber-400">⏱ ×{myTimeBankChips}</span>}
              </div>
            </div>
          )}
        </div>
      </motion.div>

      {/* Host Transfer Confirmation (in-game) */}
      <AnimatePresence>
        {hostTransferTarget && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-background/80 backdrop-blur-sm flex items-center justify-center z-50"
            onClick={() => setHostTransferTarget(null)}
          >
            <motion.div
              initial={{ scale: 0.9 }} animate={{ scale: 1 }} exit={{ scale: 0.9 }}
              className="glass-card p-6 max-w-sm w-full mx-4 text-center"
              onClick={e => e.stopPropagation()}
            >
              <ArrowRightLeft className="w-10 h-10 text-accent mx-auto mb-4" />
              <h3 className="text-lg font-heading font-bold mb-2">Transfer Host</h3>
              <p className="text-muted-foreground text-sm mb-6">
                Make <strong>{hostTransferTarget.player_name}</strong> the new host?
              </p>
              <div className="flex gap-3">
                <Button variant="outline" className="flex-1" onClick={() => setHostTransferTarget(null)}>Cancel</Button>
                <Button variant="glow" className="flex-1" onClick={() => handleTransferHost(hostTransferTarget.player_id)}>
                  Confirm
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default GamePage;
