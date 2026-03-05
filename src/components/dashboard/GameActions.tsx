import { motion } from "framer-motion";
import { Plus, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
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
    if (!user) {
      navigate("/auth?returnTo=/");
    } else {
      setCreateOpen(true);
    }
  };

  const handleJoin = () => {
    if (!user) {
      navigate("/auth?returnTo=/");
    } else {
      setJoinOpen(true);
    }
  };

  return (
    <div>
      <h2 className="text-lg font-heading font-semibold mb-4">Quick Play</h2>
      <div className="grid grid-cols-2 gap-4">
        {/* Create Table */}
        <motion.div
          className="glass-card-hover p-5 cursor-pointer group relative overflow-hidden"
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.98 }}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          onClick={handleCreate}
        >
          <div className="absolute -right-4 -bottom-4 opacity-20 group-hover:opacity-30 transition-opacity">
            <img src="/placeholder.svg" alt="" className="w-28 h-28" />
          </div>
          <div className="relative z-10">
            <div className="w-10 h-10 rounded-xl bg-primary/15 flex items-center justify-center mb-3">
              <Plus className="w-5 h-5 text-primary" />
            </div>
            <h3 className="font-heading font-semibold mb-1">Create Table</h3>
            <p className="text-muted-foreground text-xs mb-3">Set up blinds, limits & invite friends</p>
            <Button variant="glow" size="sm">
              {user ? "Create" : "Sign In to Create"}
            </Button>
          </div>
        </motion.div>

        {/* Join Table */}
        <motion.div
          className="glass-card-hover p-5 cursor-pointer group relative overflow-hidden"
          whileHover={{ scale: 1.01 }}
          whileTap={{ scale: 0.98 }}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          onClick={handleJoin}
        >
          <div className="absolute -right-4 -bottom-4 opacity-20 group-hover:opacity-30 transition-opacity">
            <img src="/placeholder.svg" alt="" className="w-28 h-28" />
          </div>
          <div className="relative z-10">
            <div className="w-10 h-10 rounded-xl bg-accent/15 flex items-center justify-center mb-3">
              <LogIn className="w-5 h-5 text-accent" />
            </div>
            <h3 className="font-heading font-semibold mb-1">Join Table</h3>
            <p className="text-muted-foreground text-xs mb-3">Enter code or use invite link</p>
            <Button variant="outline" size="sm">
              {user ? "Join" : "Sign In to Join"}
            </Button>
          </div>
        </motion.div>
      </div>

      <CreateTableDialog open={createOpen} onOpenChange={setCreateOpen} />
      <JoinTableDialog open={joinOpen} onOpenChange={setJoinOpen} defaultCode={defaultJoinCode} />
    </div>
  );
};

export default GameActions;
