import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Users, Timer, Coins, Layers, Zap, Copy, Share2 } from "lucide-react";
import { toast } from "sonner";

interface CreateTableDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const CreateTableDialog = ({ open, onOpenChange }: CreateTableDialogProps) => {
  const navigate = useNavigate();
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

  const tableCode = "TT-" + Math.random().toString(36).substring(2, 8).toUpperCase();

  const handleCreate = () => {
    toast.success("Table created!", { description: `Code: ${tableCode}` });
    onOpenChange(false);
    navigate("/game");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="glass-card border-border/50 sm:max-w-lg max-h-[90vh] overflow-y-auto">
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

        <DialogFooter className="flex gap-2 sm:gap-2">
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="glow" size="sm" onClick={handleCreate}>
            <Layers className="w-4 h-4" />
            Create Table
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default CreateTableDialog;
