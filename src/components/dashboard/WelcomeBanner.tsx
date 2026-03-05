import { Button } from "@/components/ui/button";
import { Play, LogIn } from "lucide-react";
import { motion } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";

const WelcomeBanner = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const username = user?.user_metadata?.full_name
    || user?.user_metadata?.username
    || user?.email?.split("@")[0]
    || null;

  return (
    <motion.div
      className="relative rounded-2xl overflow-hidden h-48"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: `url(/placeholder.svg)` }}
      />
      <div className="absolute inset-0 bg-gradient-to-r from-background/90 via-background/60 to-transparent" />
      <div className="relative z-10 flex flex-col justify-center h-full px-8">
        <motion.h1
          className="text-3xl font-bold font-heading glow-text mb-1"
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.2 }}
        >
          {user && username ? `Welcome back, ${username.split(" ")[0]}!` : "Welcome to TableTales"}
        </motion.h1>
        <motion.p
          className="text-muted-foreground mb-4 text-sm"
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.3 }}
        >
          {user ? "Your private poker league awaits — create or join a table below." : "Sign in to start playing private Texas Hold'em with friends."}
        </motion.p>
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
          className="flex gap-3"
        >
          {user ? (
            <Button variant="glow" size="lg" className="w-fit" onClick={() => {
              document.getElementById("quick-play-section")?.scrollIntoView({ behavior: "smooth" });
            }}>
              <Play className="w-4 h-4" />
              Start Playing
            </Button>
          ) : (
            <>
              <Button variant="glow" size="lg" className="w-fit" onClick={() => navigate("/auth")}>
                <LogIn className="w-4 h-4" />
                Sign In
              </Button>
              <Button variant="outline" size="lg" className="w-fit" onClick={() => navigate("/auth?mode=signup")}>
                Create Account
              </Button>
            </>
          )}
        </motion.div>
      </div>
    </motion.div>
  );
};

export default WelcomeBanner;
