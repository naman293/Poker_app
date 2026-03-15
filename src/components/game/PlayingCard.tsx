import { motion, AnimatePresence } from "framer-motion";
import { useEffect } from "react";
import { playCardWhoosh } from "@/lib/sounds";

interface PlayingCardProps {
  suit?: string;
  rank?: string;
  faceDown?: boolean;
  delay?: number;
  className?: string;
}

const suitSymbols: Record<string, { symbol: string; color: string }> = {
  hearts: { symbol: "♥", color: "text-destructive" },
  diamonds: { symbol: "♦", color: "text-destructive" },
  clubs: { symbol: "♣", color: "text-foreground" },
  spades: { symbol: "♠", color: "text-foreground" },
};

const PlayingCard = ({ suit = "spades", rank = "A", faceDown = false, delay = 0, className = "" }: PlayingCardProps) => {
  const suitInfo = suitSymbols[suit] || suitSymbols.spades;

  // Create a consistent pseudo-random rotation per card to give them personality
  const rotateZ = faceDown ? 0 : (Math.random() * 6 - 3); // between -3 and +3 degrees

  useEffect(() => {
    const timer = setTimeout(() => {
      playCardWhoosh();
    }, delay * 1000);
    return () => clearTimeout(timer);
  }, [delay]);

  return (
    <motion.div
      className={`relative w-14 h-20 rounded-lg shadow-lg cursor-pointer select-none ${className}`}
      initial={{ rotateY: 180, scale: 0.5, opacity: 0, rotateZ: (Math.random() * 20 - 10) }}
      animate={{ rotateY: faceDown ? 180 : 0, scale: 1, opacity: 1, rotateZ: rotateZ }}
      transition={{ delay, duration: 0.6, type: "spring", stiffness: 220, damping: 14 }}
      whileHover={{ y: -8, scale: 1.1, rotateZ: 0, zIndex: 10 }}
      style={{ perspective: 800, transformStyle: "preserve-3d" }}
    >
      {/* Front */}
      <div
        className="absolute inset-0 rounded-lg border border-border/30 flex flex-col items-center justify-center"
        style={{
          backfaceVisibility: "hidden",
          background: "linear-gradient(135deg, hsl(var(--card)), hsl(var(--muted)))",
        }}
      >
        <span className={`text-xs font-bold font-heading ${suitInfo.color}`}>{rank}</span>
        <span className={`text-lg ${suitInfo.color}`}>{suitInfo.symbol}</span>
      </div>
      {/* Back */}
      <div
        className="absolute inset-0 rounded-lg border border-primary/30"
        style={{
          backfaceVisibility: "hidden",
          transform: "rotateY(180deg)",
          background: "repeating-linear-gradient(45deg, hsl(var(--primary) / 0.15), hsl(var(--primary) / 0.15) 4px, hsl(var(--primary) / 0.08) 4px, hsl(var(--primary) / 0.08) 8px)",
        }}
      >
        <div className="absolute inset-1 rounded-md border border-primary/20" />
      </div>
    </motion.div>
  );
};

export default PlayingCard;
