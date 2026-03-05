import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LogIn, Loader2, AlertTriangle, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { joinSession } from "@/services/sessionService";
import { useAuth } from "@/contexts/AuthContext";

interface JoinTableDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    defaultCode?: string;
}

const JoinTableDialog = ({ open, onOpenChange, defaultCode = "" }: JoinTableDialogProps) => {
    const navigate = useNavigate();
    const { user, profile } = useAuth();
    const [inviteCode, setInviteCode] = useState(defaultCode);
    const [isJoining, setIsJoining] = useState(false);
    const [errorStatus, setErrorStatus] = useState<string | null>(null);

    const handleJoin = async () => {
        if (!user) {
            setErrorStatus("You must be logged in to join a table.");
            return;
        }

        const codeToUse = inviteCode.trim().toUpperCase();
        if (!codeToUse) {
            setErrorStatus("Please enter an invite code.");
            return;
        }

        setIsJoining(true);
        setErrorStatus(null);

        try {
            // Pre-flight check: ensure the auth session is valid across tabs/restarts
            const { data: { session: authSession }, error: authError } = await supabase.auth.getSession();
            if (authError || !authSession) {
                setErrorStatus("Your login session appears to be expired. Please sign in again.");
                setIsJoining(false);
                return;
            }

            // Look up the session — query Supabase directly here for clearest error messages
            const { data: sessionData, error: sessionError } = await supabase
                .from("sessions")
                .select("*")
                .eq("inviteCode", codeToUse)
                .maybeSingle();  // maybeSingle: returns null (not error) if not found

            if (sessionError) {
                console.error("Session lookup error:", sessionError);
                setErrorStatus(`Database error: ${sessionError.message}`);
                return;
            }

            if (!sessionData) {
                setErrorStatus(`No table found with code "${codeToUse}". Check the code and try again.`);
                return;
            }

            if (sessionData.status !== "waiting") {
                setErrorStatus(
                    sessionData.status === "active"
                        ? "This game has already started. You can no longer join."
                        : "This session has ended."
                );
                return;
            }

            const playerName = profile?.username
                || user.user_metadata?.full_name
                || user.user_metadata?.username
                || user.email?.split("@")[0]
                || "Player";

            await joinSession(sessionData.id, playerName, user.id);

            toast.success(`Joined "${sessionData.config?.tableName || "the table"}"!`);
            onOpenChange(false);
            navigate(`/game?session=${sessionData.id}`);

        } catch (e: unknown) {
            const msg = e instanceof Error ? e.message : "An unexpected error occurred.";
            if (msg.includes("already joined")) {
                // Already in this session — just navigate there
                const { data: sessionData } = await supabase
                    .from("sessions")
                    .select("id")
                    .eq("inviteCode", inviteCode.trim().toUpperCase())
                    .maybeSingle();
                if (sessionData?.id) {
                    toast("You're already in this table — rejoining!");
                    onOpenChange(false);
                    navigate(`/game?session=${sessionData.id}`);
                    return;
                }
            }
            setErrorStatus(msg);
        } finally {
            setIsJoining(false);
        }
    };

    return (
        <Dialog
            open={open}
            onOpenChange={(val) => {
                if (!isJoining) {
                    onOpenChange(val);
                    if (!val) {
                        setErrorStatus(null);
                        if (!defaultCode) setInviteCode("");
                    }
                }
            }}
        >
            <DialogContent className="glass-card border-border/50 sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="font-heading text-xl flex items-center gap-2">
                        <LogIn className="w-5 h-5 text-accent" /> Join Table
                    </DialogTitle>
                    <DialogDescription>Enter the invite code to join your friends.</DialogDescription>
                </DialogHeader>

                <div className="space-y-4 py-2">
                    <div className="space-y-2">
                        <Label className="text-xs text-muted-foreground uppercase tracking-wider">Invite Code or URL</Label>
                        <Input
                            placeholder="e.g. TT-XYZ123"
                            value={inviteCode}
                            onChange={(e) => {
                                let code = e.target.value;
                                // Auto-extract code if they paste a full URL
                                if (code.includes("/join/")) {
                                    code = code.split("/join/")[1].split(/[/?#]/)[0];
                                }
                                setInviteCode(code.toUpperCase());
                                setErrorStatus(null);
                            }}
                            className="bg-muted/50 border-border/50 uppercase font-mono tracking-widest text-lg h-12 text-center"
                            maxLength={15}
                            disabled={isJoining}
                            onKeyDown={(e) => e.key === "Enter" && !isJoining && inviteCode && handleJoin()}
                        />
                    </div>

                    <AnimatePresence>
                        {errorStatus && (
                            <motion.div
                                initial={{ opacity: 0, y: -6, height: 0 }}
                                animate={{ opacity: 1, y: 0, height: "auto" }}
                                exit={{ opacity: 0, y: -6, height: 0 }}
                                className="text-xs text-destructive flex items-start gap-2 bg-destructive/10 border border-destructive/20 p-3 rounded-lg"
                            >
                                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                                <span>{errorStatus}</span>
                            </motion.div>
                        )}
                    </AnimatePresence>

                    {!user && (
                        <div className="text-xs text-amber-500 flex items-center gap-2 bg-amber-500/10 border border-amber-500/20 p-2 rounded-lg">
                            <AlertTriangle className="w-4 h-4 shrink-0" />
                            You must be signed in to join a table.
                        </div>
                    )}
                </div>

                <DialogFooter className="gap-2 sm:gap-2">
                    <Button variant="outline" size="sm" onClick={() => onOpenChange(false)} disabled={isJoining}>
                        Cancel
                    </Button>
                    <Button
                        variant="glow"
                        size="sm"
                        onClick={handleJoin}
                        disabled={isJoining || !inviteCode.trim() || !user}
                        className="min-w-[110px]"
                    >
                        {isJoining ? (
                            <>
                                <Loader2 className="w-4 h-4 animate-spin mr-1.5" />
                                Joining...
                            </>
                        ) : (
                            <>
                                <CheckCircle2 className="w-4 h-4 mr-1.5" />
                                Join Table
                            </>
                        )}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};

export default JoinTableDialog;
