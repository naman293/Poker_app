import { motion } from "framer-motion";
import PlayingCard from "./PlayingCard";
import ChipStack from "./ChipStack";

export interface PlayerData {
  id: number;
  name: string;
  chips: number;
  cards?: { suit: string; rank: string }[];
  isActive?: boolean;
  isDealer?: boolean;
  isFolded?: boolean;
  isAllIn?: boolean;
  isMe?: boolean;           // true for the local user's seat
  bet?: number;
  lastAction?: string;      // fold, check, call, raise, all_in
  avatar?: string;
  isDisconnected?: boolean; // offline players detected via presence
}

interface PlayerSeatProps {
  player: PlayerData;
  position: { x: number; y: number };
  index: number;
}

const actionColors: Record<string, string> = {
  fold: 'text-destructive bg-destructive/20',
  check: 'text-muted-foreground bg-muted/30',
  call: 'text-primary bg-primary/20',
  raise: 'text-accent bg-accent/20',
  all_in: 'text-yellow-400 bg-yellow-400/20',
  small_blind: 'text-blue-400 bg-blue-400/20',
  big_blind: 'text-purple-400 bg-purple-400/20',
};

const PlayerSeat = ({ player, position, index }: PlayerSeatProps) => {
  const showCards = player.cards && player.cards.length > 0 && !player.isFolded;

  return (
    <motion.div
      className="absolute flex flex-col items-center"
      style={{
        left: `${position.x}%`,
        top: `${position.y}%`,
        transform: "translate(-50%, -50%)",
      }}
      initial={{ opacity: 0, scale: 0.5 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: index * 0.1, type: "spring" }}
    >
      {/* Cards */}
      {showCards && (
        <div className="flex gap-0.5 mb-1.5">
          {player.cards!.map((card, i) => (
            <PlayingCard
              key={i}
              suit={card.suit}
              rank={card.rank}
              faceDown={card.rank === '?' || !player.isMe}
              delay={index * 0.1 + i * 0.15}
            />
          ))}
        </div>
      )}

      {/* Player info card */}
      <motion.div
        className={`glass-card px-3 py-2 flex items-center gap-2 min-w-[110px] max-w-[140px] ${player.isActive ? "border-primary/60 shadow-lg" : ""
          } ${player.isFolded ? "opacity-40" : ""} ${player.isAllIn ? "border-yellow-400/40" : ""
          }`}
        animate={player.isActive ? { boxShadow: ["0 0 10px hsl(186 60% 50% / 0.2)", "0 0 22px hsl(186 60% 50% / 0.5)", "0 0 10px hsl(186 60% 50% / 0.2)"] } : {}}
        transition={{ duration: 1.5, repeat: Infinity }}
      >
        <motion.div
          className="w-7 h-7 rounded-full bg-gradient-to-br from-primary/40 to-accent/40 flex items-center justify-center text-xs font-bold font-heading shrink-0 border border-white/10 shadow-sm"
          animate={{
            scale: player.isActive ? [1, 1.08, 1] : [1, 1.03, 1],
            y: player.isActive ? [0, -3, 0] : [0, -1, 0]
          }}
          transition={{
            duration: player.isActive ? 2 : 4,
            repeat: Infinity,
            ease: "easeInOut"
          }}
        >
          {player.name[0]}
        </motion.div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold truncate">{player.name}</p>
          <p className="text-[9px] text-muted-foreground font-heading">{player.chips.toLocaleString()} chips</p>
        </div>
        {player.isDealer && (
          <span className="text-[9px] bg-yellow-400/20 text-yellow-400 px-1.5 py-0.5 rounded-full font-bold shrink-0">D</span>
        )}
        {player.isAllIn && (
          <span className="text-[8px] bg-yellow-400/20 text-yellow-400 px-1 py-0.5 rounded font-bold shrink-0">ALL IN</span>
        )}
        {player.isDisconnected && (
          <span className="text-[8px] bg-red-500/20 text-red-400 px-1 py-0.5 rounded font-bold shrink-0" title="Disconnected">📡✗</span>
        )}
      </motion.div>

      {/* Last Action badge */}
      {player.lastAction && !player.isFolded && (
        <motion.div
          initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}
          className={`mt-1 text-[9px] px-2 py-0.5 rounded-full font-semibold uppercase tracking-wider ${actionColors[player.lastAction] ?? 'text-muted-foreground bg-muted/30'}`}
        >
          {player.lastAction.replace('_', ' ')}
        </motion.div>
      )}

      {/* Bet */}
      {player.bet !== undefined && player.bet > 0 && !player.isFolded && (
        <motion.div
          className="mt-1"
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", stiffness: 400 }}
        >
          <ChipStack amount={player.bet} size="sm" />
        </motion.div>
      )}
    </motion.div>
  );
};

export default PlayerSeat;
