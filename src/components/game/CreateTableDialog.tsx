import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { createSession, joinSession } from "@/services/sessionService";
import { motion, AnimatePresence } from "framer-motion";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Users, Timer, Coins, Layers, Zap, Copy, Share2, Check, Loader2, PartyPopper } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";

interface CreateTableDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const CreateTableDialog = ({ open, onOpenChange }: CreateTableDialogProps) => {
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const [config, setConfig] = useState({
    tableName: "",
    smallBlind: 10,
    bigBlind: 20,
    playerLimit: 6,
    totalRounds: 69,
    startingChips: 1000,
    turnTimer: 30,
    blindIncrease: "none",
  });

  const [isCreating, setIsCreating] = useState(false);
  const [createdSession, setCreatedSession] = useState<{ inviteCode: string; id: string, hostId: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const handleCreate = async () => {
    if (!user) {
      toast.error("You must be logged in to create a table");
      return;
    }
    setIsCreating(true);
    try {
      // Pre-flight check: ensure the auth session is actually valid across tabs / after clear
      const { data: { session: authSession }, error: authError } = await supabase.auth.getSession();
      if (authError || !authSession) {
        toast.error("Your login session appears to be expired. Please sign in again.");
        setIsCreating(false);
        navigate("/auth?returnTo=/dashboard");
        return;
      }

      const session = await createSession(config, user.id);
      setCreatedSession({ inviteCode: session.inviteCode, id: session.id, hostId: session.hostId });
      toast.success("Table created!");
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : "Unknown error";
      console.error("Create table error:", error);
      toast.error(`Failed to create table: ${msg}`);
    } finally {
      setIsCreating(false);
    }
  };

  const handleCopyCode = () => {
    if (!createdSession) return;
    navigator.clipboard.writeText(createdSession.inviteCode);
    setCopied(true);
    toast.success("Code copied to clipboard!");
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShareLink = () => {
    if (!createdSession) return;
    const url = `${window.location.origin}/join/${createdSession.inviteCode}`;
    if (navigator.share) {
      navigator.share({
        title: "TableTales Poker",
        text: `Join my Poker table with code: ${createdSession.inviteCode}`,
        url,
      }).catch(() => {
        navigator.clipboard.writeText(url);
        toast.success("Link copied to clipboard!");
      });
    } else {
      navigator.clipboard.writeText(url);
      toast.success("Link copied to clipboard!");
    }
  };

  const handleEnterTable = async () => {
    if (!createdSession || !user) return;
    try {
      // Host automatically joins their own table
      await joinSession(createdSession.id, profile?.username || "Host", createdSession.hostId);
    } catch (e: unknown) {
      if (e instanceof Error && !e.message.includes("already joined")) {
        console.error(e);
      }
    }
    onOpenChange(false);
    navigate(`/game?session=${createdSession.id}`);
  };

  return (
    <Dialog open={open} onOpenChange={(val) => {
      if (!val && createdSession) {
        // Reset state on close
        setTimeout(() => setCreatedSession(null), 300);
      }
      onOpenChange(val);
    }}>
      <DialogContent className="glass-card border-border/50 sm:max-w-lg max-h-[90vh] overflow-y-auto overflow-x-hidden">
        <AnimatePresence mode="wait">
          {!createdSession ? (
            <motion.div
              key="form"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
            >
              <DialogHeader>
                <DialogTitle className="font-heading text-xl">Create Table</DialogTitle>
                <DialogDescription>Configure your poker session</DialogDescription>
              </DialogHeader>

              <div className="space-y-5 py-2">
                {/* Table Name */}
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Table Name</Label>
                  <Input
                    placeholder="Friday Night Poker"
                    value={config.tableName}
                    onChange={(e) => setConfig({ ...config, tableName: e.target.value })}
                    className="bg-muted/50 border-border/50"
                  />
                </div>

                {/* Blinds */}
                <div className="glass-card p-4 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-heading font-semibold">
                    <Coins className="w-4 h-4 text-primary" />
                    Blinds
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">Small Blind</Label>
                      <Input
                        type="number"
                        value={config.smallBlind}
                        onChange={(e) => setConfig({ ...config, smallBlind: +e.target.value, bigBlind: +e.target.value * 2 })}
                        className="bg-muted/50 border-border/50"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">Big Blind</Label>
                      <Input
                        type="number"
                        value={config.bigBlind}
                        onChange={(e) => setConfig({ ...config, bigBlind: +e.target.value })}
                        className="bg-muted/50 border-border/50"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Blind Increase</Label>
                    <Select value={config.blindIncrease} onValueChange={(v) => setConfig({ ...config, blindIncrease: v })}>
                      <SelectTrigger className="bg-muted/50 border-border/50">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="bg-popover border-border">
                        <SelectItem value="none">No increase</SelectItem>
                        <SelectItem value="slow">Slow (every 15 rounds)</SelectItem>
                        <SelectItem value="medium">Medium (every 10 rounds)</SelectItem>
                        <SelectItem value="fast">Fast (every 5 rounds)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Players & Rounds */}
                <div className="glass-card p-4 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-heading font-semibold">
                    <Users className="w-4 h-4 text-accent" />
                    Players & Rounds
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground">Player Limit</span>
                      <span className="font-semibold">{config.playerLimit}</span>
                    </div>
                    <Slider
                      value={[config.playerLimit]}
                      onValueChange={([v]) => setConfig({ ...config, playerLimit: v })}
                      min={2}
                      max={10}
                      step={1}
                    />
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground">Total Rounds</span>
                      <span className="font-semibold">{config.totalRounds}</span>
                    </div>
                    <Slider
                      value={[config.totalRounds]}
                      onValueChange={([v]) => setConfig({ ...config, totalRounds: v })}
                      min={10}
                      max={100}
                      step={1}
                    />
                  </div>
                </div>

                {/* Chips & Timer */}
                <div className="glass-card p-4 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-heading font-semibold">
                    <Zap className="w-4 h-4 text-warning" />
                    Chips & Timer
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">Starting Chips</Label>
                      <Input
                        type="number"
                        value={config.startingChips}
                        onChange={(e) => setConfig({ ...config, startingChips: +e.target.value })}
                        className="bg-muted/50 border-border/50"
                        step={100}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">Turn Timer (sec)</Label>
                      <Input
                        type="number"
                        value={config.turnTimer}
                        onChange={(e) => setConfig({ ...config, turnTimer: +e.target.value })}
                        className="bg-muted/50 border-border/50"
                      />
                    </div>
                  </div>
                  <p className="text-[10px] text-muted-foreground">Each player gets 10 Time Bank chips (25s each) per session</p>
                </div>
              </div>

              <DialogFooter className="flex gap-2 sm:gap-2 mt-4">
                <Button variant="outline" size="sm" onClick={() => onOpenChange(false)} disabled={isCreating}>
                  Cancel
                </Button>
                <Button variant="glow" size="sm" onClick={handleCreate} disabled={isCreating}>
                  {isCreating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Layers className="w-4 h-4" />}
                  {isCreating ? "Creating..." : "Create Table"}
                </Button>
              </DialogFooter>
            </motion.div>
          ) : (
            <motion.div
              key="success"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.3, type: "spring", stiffness: 300, damping: 25 }}
              className="flex flex-col items-center justify-center space-y-6 py-8"
            >
              <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center text-primary mb-2 shadow-[0_0_30px_rgba(255,255,255,0.1)] shadow-primary/20">
                <PartyPopper className="w-8 h-8" />
              </div>

              <div className="text-center space-y-2">
                <h2 className="text-2xl font-bold font-heading">Table Created!</h2>
                <p className="text-muted-foreground text-sm max-w-[280px]">
                  Share this invite code with your friends so they can join your session.
                </p>
              </div>

              <div className="w-full max-w-xs bg-muted/30 border border-border/50 rounded-xl p-4 flex flex-col items-center space-y-3">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Invite Code</span>
                <div className="text-3xl font-mono font-bold tracking-widest text-foreground">
                  {createdSession.inviteCode}
                </div>
                <div className="flex gap-2 w-full pt-2">
                  <Button variant="secondary" className="flex-1 gap-2" size="sm" onClick={handleCopyCode}>
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? "Copied" : "Copy"}
                  </Button>
                  <Button variant="outline" className="flex-1 gap-2 border-primary/30 hover:bg-primary/10" size="sm" onClick={handleShareLink}>
                    <Share2 className="w-3.5 h-3.5" />
                    Share Link
                  </Button>
                </div>
              </div>

              <div className="pt-4 w-full px-8">
                <Button variant="glow" className="w-full text-md py-6" onClick={handleEnterTable}>
                  Enter Wait Room
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </DialogContent>
    </Dialog>
  );
};

export default CreateTableDialog;
