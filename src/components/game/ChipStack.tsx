import { motion } from "framer-motion";

interface ChipStackProps {
  amount: number;
  size?: "sm" | "md";
  className?: string;
}

const chipColors = [
  "from-primary to-primary/80",
  "from-accent to-accent/80",
  "from-warning to-warning/80",
];

const ChipStack = ({ amount, size = "md", className = "" }: ChipStackProps) => {
  const chipCount = Math.min(Math.ceil(amount / 200), 5);
  const chipSize = size === "sm" ? "w-6 h-2" : "w-8 h-2.5";

  return (
    <motion.div
      className={`flex flex-col-reverse items-center cursor-pointer ${className}`}
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -4, scale: 1.05 }}
      transition={{ type: "spring", stiffness: 300, damping: 15 }}
    >
      {Array.from({ length: chipCount }).map((_, i) => (
        <motion.div
          key={i}
          className={`${chipSize} rounded-full bg-gradient-to-r ${chipColors[i % chipColors.length]} border border-foreground/10 shadow-sm`}
          style={{ marginTop: i > 0 ? -4 : 0 }}
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: i * 0.08, type: "spring", stiffness: 400, damping: 12 }}
        />
      ))}
      <span className="text-[10px] font-heading font-bold mt-1 text-foreground/80">
        {amount.toLocaleString()}
      </span>
    </motion.div>
  );
};

export default ChipStack;
