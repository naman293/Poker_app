import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LogIn, Loader2, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { getSessionByCode, joinSession } from "@/services/sessionService";

interface JoinTableDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    defaultCode?: string;
}

const JoinTableDialog = ({ open, onOpenChange, defaultCode = "" }: JoinTableDialogProps) => {
    const navigate = useNavigate();
    const [inviteCode, setInviteCode] = useState(defaultCode);
    const [playerName, setPlayerName] = useState("");
    const [isJoining, setIsJoining] = useState(false);
    const [errorStatus, setErrorStatus] = useState<string | null>(null);

    const handleJoin = async () => {
        if (!inviteCode || !playerName) {
            setErrorStatus("Please enter both an invite code and your name.");
            return;
        }

        setIsJoining(true);
        setErrorStatus(null);
        try {
            const codeToUse = inviteCode.trim().toUpperCase();
            const session = await getSessionByCode(codeToUse);

            if (!session) {
                setErrorStatus("Invalid invite code or session does not exist.");
                return;
            }

            if (session.status !== 'waiting') {
                setErrorStatus("This session has already started or ended.");
                return;
            }

            await joinSession(session.id, playerName);

            toast.success("Successfully joined the table!");
            onOpenChange(false);
            navigate(`/game?session=${session.id}`);

        } catch (error: any) {
            setErrorStatus(error.message || "An error occurred while joining the table.");
        } finally {
            setIsJoining(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={(val) => {
            onOpenChange(val);
            if (!val) setErrorStatus(null);
        }}>
            <DialogContent className="glass-card border-border/50 sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="font-heading text-xl flex items-center gap-2">
                        <LogIn className="w-5 h-5 text-accent" /> Join Table
                    </DialogTitle>
                    <DialogDescription>Enter the invite code to join your friends.</DialogDescription>
                </DialogHeader>

                <div className="space-y-4 py-4">
                    <div className="space-y-2">
                        <Label className="text-xs text-muted-foreground">Invite Code or URL</Label>
                        <Input
                            placeholder="e.g. TT-XYZ123"
                            value={inviteCode}
                            onChange={(e) => {
                                let code = e.target.value;
                                // Auto-extract code if they paste a full URL
                                if (code.includes('/join/')) {
                                    code = code.split('/join/')[1].split('/')[0];
                                }
                                setInviteCode(code.toUpperCase());
                                setErrorStatus(null);
                            }}
                            className="bg-muted/50 border-border/50 uppercase font-mono tracking-wider"
                            maxLength={15}
                        />
                    </div>

                    <div className="space-y-2">
                        <Label className="text-xs text-muted-foreground">Display Name</Label>
                        <Input
                            placeholder="Your Name"
                            value={playerName}
                            onChange={(e) => {
                                setPlayerName(e.target.value);
                                setErrorStatus(null);
                            }}
                            className="bg-muted/50 border-border/50"
                            maxLength={15}
                        />
                    </div>

                    <AnimatePresence>
                        {errorStatus && (
                            <motion.div
                                initial={{ opacity: 0, y: -10, height: 0 }}
                                animate={{ opacity: 1, y: 0, height: "auto" }}
                                exit={{ opacity: 0, y: -10, height: 0 }}
                                className="text-xs text-destructive flex items-center gap-2 bg-destructive/10 p-2 rounded-md"
                            >
                                <AlertTriangle className="w-4 h-4" />
                                {errorStatus}
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>

                <DialogFooter>
                    <Button variant="outline" size="sm" onClick={() => onOpenChange(false)} disabled={isJoining}>
                        Cancel
                    </Button>
                    <Button variant="glow" size="sm" onClick={handleJoin} disabled={isJoining || !inviteCode || !playerName}>
                        {isJoining ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
                        {isJoining ? "Joining..." : "Join Table"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};

export default JoinTableDialog;
