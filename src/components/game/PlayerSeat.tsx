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
  bet?: number;
  avatar?: string;
}

interface PlayerSeatProps {
  player: PlayerData;
  position: { x: number; y: number };
  index: number;
}

const PlayerSeat = ({ player, position, index }: PlayerSeatProps) => {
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
      {player.cards && !player.isFolded && (
        <div className="flex gap-0.5 mb-2">
          {player.cards.map((card, i) => (
            <PlayingCard
              key={i}
              suit={card.suit}
              rank={card.rank}
              faceDown={player.id !== 0}
              delay={index * 0.1 + i * 0.15}
            />
          ))}
        </div>
      )}

      {/* Avatar & info */}
      <motion.div
        className={`glass-card px-3 py-2 flex items-center gap-2 min-w-[120px] ${
          player.isActive ? "border-primary/60 shadow-lg shadow-glow/20" : ""
        } ${player.isFolded ? "opacity-40" : ""}`}
        animate={player.isActive ? { boxShadow: ["0 0 10px hsl(186 60% 50% / 0.2)", "0 0 20px hsl(186 60% 50% / 0.4)", "0 0 10px hsl(186 60% 50% / 0.2)"] } : {}}
        transition={{ duration: 2, repeat: Infinity }}
      >
        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary/40 to-accent/40 flex items-center justify-center text-xs font-bold font-heading shrink-0">
          {player.name[0]}
        </div>
        <div className="min-w-0">
          <p className="text-xs font-semibold truncate">{player.name}</p>
          <p className="text-[10px] text-muted-foreground font-heading">{player.chips.toLocaleString()}</p>
        </div>
        {player.isDealer && (
          <span className="text-[9px] bg-warning/20 text-warning px-1.5 py-0.5 rounded-full font-bold">D</span>
        )}
      </motion.div>

      {/* Bet */}
      {player.bet && player.bet > 0 && !player.isFolded && (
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
