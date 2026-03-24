import { motion } from "framer-motion";
import { Plus, LogIn, Sparkles } from "lucide-react";
import CreateTableDialog from "@/components/game/CreateTableDialog";
import JoinTableDialog from "@/components/game/JoinTableDialog";
import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";

const GameActions = ({ defaultJoinCode }: { defaultJoinCode?: string }) => {
  const [createOpen, setCreateOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (defaultJoinCode) {
      if (user) {
        setJoinOpen(true);
      } else {
        navigate(`/auth?returnTo=/join/${defaultJoinCode}`);
      }
    }
  }, [defaultJoinCode, user]);

  const handleCreate = () => {
    if (!user) navigate("/auth?returnTo=/dashboard");
    else setCreateOpen(true);
  };

  const handleJoin = () => {
    if (!user) navigate("/auth?returnTo=/dashboard");
    else setJoinOpen(true);
  };

  return (
    <div id="quick-play-section">
      <h2 className="text-base font-heading font-semibold mb-4 flex items-center gap-2">
        <Sparkles className="w-4 h-4 text-amber-400" />
        Quick Play
      </h2>
      <div className="grid grid-cols-2 gap-3">
        {/* Create Table */}
        <motion.div
          className="relative overflow-hidden rounded-2xl border border-amber-500/20 cursor-pointer group"
          style={{
            background: "linear-gradient(135deg, hsl(38 85% 55% / 0.1) 0%, hsl(228 32% 11%) 100%)",
          }}
          whileHover={{ scale: 1.02, y: -2 }}
          whileTap={{ scale: 0.98 }}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          onClick={handleCreate}
        >
          {/* Shimmer overlay */}
          <div
            className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500"
            style={{
              background: "linear-gradient(135deg, transparent 30%, hsl(38 85% 55% / 0.06) 50%, transparent 70%)",
            }}
          />
          {/* Decorative card icon */}
          <div className="absolute right-2 top-2 text-5xl opacity-[0.07] select-none font-heading">♠</div>
          <div className="relative z-10 p-5">
            <div className="w-9 h-9 rounded-xl gold-gradient flex items-center justify-center mb-3 shadow-md shadow-amber-900/30">
              <Plus className="w-5 h-5 text-amber-950" />
            </div>
            <h3 className="font-heading font-semibold text-sm mb-1" style={{ color: 'hsl(45 95% 72%)' }}>
              Create Table
            </h3>
            <p className="text-muted-foreground text-[11px]">Set up blinds & invite friends</p>
          </div>
        </motion.div>

        {/* Join Table */}
        <motion.div
          className="relative overflow-hidden rounded-2xl border border-emerald-500/20 cursor-pointer group"
          style={{
            background: "linear-gradient(135deg, hsl(152 55% 48% / 0.08) 0%, hsl(228 32% 11%) 100%)",
          }}
          whileHover={{ scale: 1.02, y: -2 }}
          whileTap={{ scale: 0.98 }}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.18 }}
          onClick={handleJoin}
        >
          <div
            className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500"
            style={{
              background: "linear-gradient(135deg, transparent 30%, hsl(152 55% 48% / 0.05) 50%, transparent 70%)",
            }}
          />
          <div className="absolute right-2 top-2 text-5xl opacity-[0.07] select-none font-heading">♥</div>
          <div className="relative z-10 p-5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 flex items-center justify-center mb-3">
              <LogIn className="w-5 h-5 text-emerald-400" />
            </div>
            <h3 className="font-heading font-semibold text-sm mb-1 text-emerald-300">Join Table</h3>
            <p className="text-muted-foreground text-[11px]">Enter invite code or link</p>
          </div>
        </motion.div>
      </div>

      <CreateTableDialog open={createOpen} onOpenChange={setCreateOpen} />
      <JoinTableDialog open={joinOpen} onOpenChange={setJoinOpen} defaultCode={defaultJoinCode} />
    </div>
  );
};

export default GameActions;
