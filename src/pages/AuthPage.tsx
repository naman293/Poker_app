import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { Navigate, useSearchParams } from "react-router-dom";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Loader2, MailCheck } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const SUITS = ["♠", "♥", "♦", "♣"];

const AuthPage = () => {
    const { user, loading } = useAuth();
    const [searchParams] = useSearchParams();
    const returnTo = searchParams.get("returnTo") || "/dashboard";
    const mode = searchParams.get("mode");

    const [isLogin, setIsLogin] = useState(mode !== "signup");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [username, setUsername] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [signupDone, setSignupDone] = useState(false);

    if (user && !loading) return <Navigate to={returnTo} replace />;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!email || !password) { toast.error("Please fill in all fields."); return; }
        if (!isLogin && !username) { toast.error("Please enter a username."); return; }
        setIsSubmitting(true);

        if (isLogin) {
            const { error } = await supabase.auth.signInWithPassword({ email, password });
            setIsSubmitting(false);
            if (error) toast.error(error.message);
            else toast.success("Welcome back!");
        } else {
            const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { username } } });
            setIsSubmitting(false);
            if (error) toast.error(error.message);
            else if (data.session) toast.success("Account created! Welcome!");
            else setSignupDone(true);
        }
    };

    const handleGoogleSignIn = async () => {
        setIsSubmitting(true);
        const { error } = await supabase.auth.signInWithOAuth({
            provider: "google",
            options: { redirectTo: `${window.location.origin}${returnTo}` },
        });
        if (error) { toast.error(error.message); setIsSubmitting(false); }
    };

    if (loading) return (
        <div className="flex h-screen items-center justify-center bg-background">
            <Loader2 className="h-8 w-8 animate-spin" style={{ color: 'hsl(38 85% 55%)' }} />
        </div>
    );

    return (
        <div className="flex min-h-screen bg-background overflow-hidden">
            {/* LEFT PANEL — Brand/Decorative */}
            <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden flex-col items-center justify-center"
                style={{
                    background: `
                        radial-gradient(ellipse at 30% 70%, hsl(152 55% 48% / 0.12) 0%, transparent 50%),
                        radial-gradient(ellipse at 80% 20%, hsl(38 85% 55% / 0.15) 0%, transparent 50%),
                        linear-gradient(160deg, hsl(230 38% 6%) 0%, hsl(228 32% 10%) 100%)
                    `,
                }}
            >
                {/* Floating suit symbols */}
                {SUITS.map((suit, i) => (
                    <motion.div
                        key={suit}
                        className="absolute text-7xl select-none pointer-events-none font-heading"
                        style={{
                            color: suit === "♥" || suit === "♦"
                                ? `hsl(0 80% 60% / 0.08)`
                                : `hsl(45 95% 72% / 0.06)`,
                            top: `${[15, 65, 35, 75][i]}%`,
                            left: `${[10, 75, 55, 30][i]}%`,
                        }}
                        animate={{ y: [0, -12, 0], rotate: [0, 5, -5, 0] }}
                        transition={{ duration: 4 + i * 0.8, repeat: Infinity, ease: "easeInOut" }}
                    >
                        {suit}
                    </motion.div>
                ))}

                {/* Large decorative card */}
                <motion.div
                    className="absolute w-52 h-72 rounded-2xl border border-amber-500/20"
                    style={{
                        background: "linear-gradient(135deg, hsl(228 32% 14% / 0.8), hsl(228 35% 10% / 0.8))",
                        backdropFilter: "blur(12px)",
                        top: "50%",
                        left: "50%",
                        transform: "translate(-60%, -50%) rotate(-8deg)",
                    }}
                    animate={{ rotate: [-8, -6, -8], y: [0, -6, 0] }}
                    transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
                >
                    <div className="p-4 text-3xl font-heading" style={{ color: 'hsl(38 85% 60%)' }}>A</div>
                    <div className="flex-1 flex items-center justify-center h-40 text-8xl font-heading opacity-30" style={{ color: 'hsl(38 85% 55%)' }}>♠</div>
                    <div className="p-4 text-3xl font-heading rotate-180 flex justify-end" style={{ color: 'hsl(38 85% 60%)' }}>A</div>
                </motion.div>
                <motion.div
                    className="absolute w-52 h-72 rounded-2xl border border-red-500/20"
                    style={{
                        background: "linear-gradient(135deg, hsl(228 32% 14% / 0.8), hsl(228 35% 10% / 0.8))",
                        backdropFilter: "blur(12px)",
                        top: "50%",
                        left: "50%",
                        transform: "translate(-40%, -50%) rotate(6deg)",
                    }}
                    animate={{ rotate: [6, 8, 6], y: [0, -4, 0] }}
                    transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
                >
                    <div className="p-4 text-3xl font-heading text-red-400">K</div>
                    <div className="flex-1 flex items-center justify-center h-40 text-8xl font-heading opacity-30 text-red-400">♥</div>
                    <div className="p-4 text-3xl font-heading rotate-180 flex justify-end text-red-400">K</div>
                </motion.div>

                {/* Brand text */}
                <div className="relative z-10 text-center mt-64">
                    <h2 className="text-4xl font-heading font-bold mb-2" style={{ color: 'hsl(45 95% 72%)' }}>TableTales</h2>
                    <p className="text-sm text-muted-foreground/70 max-w-[260px] mx-auto">
                        Your private Texas Hold'em league. Play with friends, track every hand.
                    </p>
                    {/* Decorative line */}
                    <div className="mt-6 flex items-center justify-center gap-3">
                        {["♠", "—", "♥", "—", "♦", "—", "♣"].map((s, i) => (
                            <span key={i} className="text-sm" style={{ color: "hsl(38 85% 55% / 0.5)" }}>{s}</span>
                        ))}
                    </div>
                </div>
            </div>

            {/* RIGHT PANEL — Form */}
            <div className="flex-1 flex items-center justify-center p-6 relative"
                style={{
                    background: "linear-gradient(160deg, hsl(230 35% 7%) 0%, hsl(228 30% 9%) 100%)",
                }}>
                {/* Subtle grid pattern */}
                <div className="absolute inset-0 opacity-[0.02]"
                    style={{
                        backgroundImage: "linear-gradient(hsl(38 85% 55%) 1px, transparent 1px), linear-gradient(90deg, hsl(38 85% 55%) 1px, transparent 1px)",
                        backgroundSize: "40px 40px",
                    }}
                />

                <motion.div
                    initial={{ opacity: 0, scale: 0.96, y: 16 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={{ duration: 0.4, type: "spring", stiffness: 120 }}
                    className="w-full max-w-md relative z-10"
                >
                    {/* Logo for mobile */}
                    <div className="lg:hidden mb-8 text-center">
                        <div className="text-4xl mb-2">🂱</div>
                        <h1 className="text-2xl font-heading font-bold" style={{ color: 'hsl(45 95% 72%)' }}>TableTales</h1>
                    </div>

                    <div className="liquid-glass p-8">
                        <div className="mb-7">
                            <h2 className="text-2xl font-heading font-bold mb-1" style={{ color: 'hsl(45 95% 80%)' }}>
                                {signupDone ? "Check your email" : isLogin ? "Welcome back" : "Join the game"}
                            </h2>
                            <p className="text-sm text-muted-foreground">
                                {signupDone ? "Confirm your email to activate" : isLogin ? "Sign in to continue" : "Create your free account"}
                            </p>
                        </div>

                        <AnimatePresence mode="wait">
                            {signupDone ? (
                                <motion.div key="check-email" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex flex-col items-center gap-4 py-4">
                                    <div className="w-16 h-16 rounded-full bg-amber-500/10 border border-amber-500/20 flex items-center justify-center" style={{ color: 'hsl(38 85% 55%)' }}>
                                        <MailCheck className="w-8 h-8" />
                                    </div>
                                    <p className="text-sm text-muted-foreground text-center">
                                        We sent a link to <strong className="text-foreground">{email}</strong>.<br />
                                        Click it to activate your account.
                                    </p>
                                    <button className="w-full mt-2 py-2.5 rounded-xl text-sm border border-border/50 text-foreground hover:bg-muted transition-colors"
                                        onClick={() => { setSignupDone(false); setIsLogin(true); setPassword(""); }}>
                                        Back to Sign In
                                    </button>
                                </motion.div>
                            ) : (
                                <motion.div key="form" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                                    <form onSubmit={handleSubmit} className="space-y-4">
                                        <AnimatePresence mode="popLayout">
                                            {!isLogin && (
                                                <motion.div key="username" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="space-y-1.5 overflow-hidden">
                                                    <Label className="text-xs text-muted-foreground">Username</Label>
                                                    <Input placeholder="CoolPlayer99" value={username} onChange={(e) => setUsername(e.target.value)}
                                                        className="bg-muted/30 border-border/40 focus:border-amber-500/50 focus:ring-amber-500/20" disabled={isSubmitting} />
                                                </motion.div>
                                            )}
                                        </AnimatePresence>
                                        <div className="space-y-1.5">
                                            <Label className="text-xs text-muted-foreground">Email</Label>
                                            <Input type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)}
                                                className="bg-muted/30 border-border/40 focus:border-amber-500/50 focus:ring-amber-500/20" disabled={isSubmitting} />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label className="text-xs text-muted-foreground">Password</Label>
                                            <Input type="password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)}
                                                className="bg-muted/30 border-border/40 focus:border-amber-500/50 focus:ring-amber-500/20" disabled={isSubmitting} />
                                        </div>
                                        <button type="submit" disabled={isSubmitting}
                                            className="w-full h-11 gold-button rounded-xl font-semibold text-amber-950 flex items-center justify-center gap-2 mt-2">
                                            {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : null}
                                            {isSubmitting ? "Processing..." : isLogin ? "Sign In" : "Create Account"}
                                        </button>
                                    </form>

                                    <div className="relative my-5">
                                        <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-border/40" /></div>
                                        <div className="relative flex justify-center text-[10px] uppercase">
                                            <span className="px-3 text-muted-foreground tracking-widest" style={{ background: "hsl(var(--glass))" }}>Or continue with</span>
                                        </div>
                                    </div>

                                    <button type="button" onClick={handleGoogleSignIn} disabled={isSubmitting}
                                        className="w-full h-11 rounded-xl border border-border/40 bg-muted/20 hover:bg-muted/40 font-semibold text-sm transition-colors flex items-center justify-center gap-2">
                                        <svg className="w-4.5 h-4.5 shrink-0" viewBox="0 0 24 24">
                                            <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                                            <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                                            <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                                            <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                                        </svg>
                                        Continue with Google
                                    </button>

                                    <div className="mt-6 text-center text-xs text-muted-foreground">
                                        {isLogin ? "Don't have an account?" : "Already have an account?"}{" "}
                                        <button type="button" onClick={() => { setIsLogin(!isLogin); setSignupDone(false); }}
                                            className="font-semibold hover:underline transition-colors"
                                            style={{ color: 'hsl(38 85% 60%)' }}
                                            disabled={isSubmitting}>
                                            {isLogin ? "Sign up" : "Sign in"}
                                        </button>
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                </motion.div>
            </div>
        </div>
    );
};

export default AuthPage;
