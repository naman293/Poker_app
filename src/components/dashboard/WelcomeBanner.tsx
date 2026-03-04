import { Button } from "@/components/ui/button";
import { Play } from "lucide-react";
import { motion } from "framer-motion";
import pokerTableBg from "@/assets/poker-table-bg.jpg";

const WelcomeBanner = () => {
  return (
    <motion.div
      className="relative rounded-2xl overflow-hidden h-48"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: `url(${pokerTableBg})` }}
      />
      <div className="absolute inset-0 bg-gradient-to-r from-background/90 via-background/60 to-transparent" />
      <div className="relative z-10 flex flex-col justify-center h-full px-8">
        <motion.h1
          className="text-3xl font-bold font-heading glow-text mb-1"
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.2 }}
        >
          Welcome to TableTales
        </motion.h1>
        <motion.p
          className="text-muted-foreground mb-4 text-sm"
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.3 }}
        >
          Your private poker league awaits
        </motion.p>
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
        >
          <Button variant="glow" size="lg" className="w-fit">
            <Play className="w-4 h-4" />
            Start Playing
          </Button>
        </motion.div>
      </div>
    </motion.div>
  );
};

export default WelcomeBanner;
