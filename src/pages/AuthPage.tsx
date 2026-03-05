import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { Navigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { LogIn, Loader2, MailCheck } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const AuthPage = () => {
    const { user, loading } = useAuth();
    const [searchParams] = useSearchParams();
    const returnTo = searchParams.get("returnTo") || "/";
    const mode = searchParams.get("mode");

    const [isLogin, setIsLogin] = useState(mode !== "signup");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [username, setUsername] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [signupDone, setSignupDone] = useState(false); // show "check your email" after signUp

    // If already logged in, redirect away immediately
    if (user && !loading) {
        return <Navigate to={returnTo} replace />;
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!email || !password) {
            toast.error("Please fill in all fields.");
            return;
        }
        if (!isLogin && !username) {
            toast.error("Please enter a username.");
            return;
        }

        setIsSubmitting(true);

        if (isLogin) {
            const { error } = await supabase.auth.signInWithPassword({ email, password });
            setIsSubmitting(false);
            if (error) {
                toast.error(error.message);
            } else {
                toast.success("Welcome back!");
                // Auth context will update and redirect via the Navigate above
            }
        } else {
            const { data, error } = await supabase.auth.signUp({
                email,
                password,
                options: { data: { username } },
            });
            setIsSubmitting(false);

            if (error) {
                toast.error(error.message);
            } else if (data.session) {
                // Auto-confirmed (email confirmation off in Supabase) — just log them in
                toast.success("Account created! Welcome!");
            } else {
                // Email confirmation required — show the check-email screen
                setSignupDone(true);
            }
        }
    };

    const handleGoogleSignIn = async () => {
        setIsSubmitting(true);
        const { error } = await supabase.auth.signInWithOAuth({
            provider: "google",
            options: {
                redirectTo: `${window.location.origin}${returnTo}`,
            },
        });
        if (error) {
            toast.error(error.message);
            setIsSubmitting(false);
        }
        // If no error, browser will navigate away to Google — no need to reset isSubmitting
    };

    if (loading) {
        return (
            <div className="flex h-screen items-center justify-center bg-background">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        );
    }

    return (
        <div className="flex min-h-screen bg-background relative overflow-hidden items-center justify-center p-4">
            {/* BG */}
            <div className="absolute inset-0 bg-secondary/20 pointer-events-none" />
            <div
                className="absolute inset-0 opacity-5"
                style={{
                    backgroundImage: "radial-gradient(circle at 50% 50%, hsl(186 60% 50%), transparent 70%)",
                }}
            />

            <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.4, type: "spring" }}
                className="w-full max-w-md relative z-10 glass-card p-8 border-primary/20 shadow-2xl"
            >
                {/* Logo */}
                <div className="mb-8 text-center">
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary/30 to-accent/30 border border-primary/20 flex items-center justify-center mx-auto mb-4 text-2xl">
                        🃏
                    </div>
                    <h1 className="text-3xl font-heading font-bold glow-text">TableTales</h1>
                    <p className="text-muted-foreground mt-2 text-sm">
                        {signupDone
                            ? "Almost there!"
                            : isLogin
                                ? "Sign in to join the game"
                                : "Create an account to start playing"}
                    </p>
                </div>

                <AnimatePresence mode="wait">
                    {/* ── Check-Email screen ── */}
                    {signupDone ? (
                        <motion.div
                            key="check-email"
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -10 }}
                            className="flex flex-col items-center gap-4 py-4"
                        >
                            <div className="w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center text-primary">
                                <MailCheck className="w-8 h-8" />
                            </div>
                            <div className="text-center">
                                <h2 className="font-heading font-bold text-lg">Check your email!</h2>
                                <p className="text-muted-foreground text-sm mt-1">
                                    We sent a confirmation link to <strong>{email}</strong>.
                                    <br />Click it to activate your account, then come back and sign in.
                                </p>
                            </div>
                            <Button
                                variant="outline"
                                className="w-full mt-2"
                                onClick={() => {
                                    setSignupDone(false);
                                    setIsLogin(true);
                                    setPassword("");
                                }}
                            >
                                Back to Sign In
                            </Button>
                        </motion.div>
                    ) : (
                        /* ── Login / Signup form ── */
                        <motion.div key="form" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
                            <form onSubmit={handleSubmit} className="space-y-4">
                                <AnimatePresence mode="popLayout">
                                    {!isLogin && (
                                        <motion.div
                                            key="username"
                                            initial={{ opacity: 0, height: 0, y: -10 }}
                                            animate={{ opacity: 1, height: "auto", y: 0 }}
                                            exit={{ opacity: 0, height: 0, y: -10 }}
                                            className="space-y-2 overflow-hidden"
                                        >
                                            <Label htmlFor="username">Username</Label>
                                            <Input
                                                id="username"
                                                placeholder="CoolPlayer99"
                                                value={username}
                                                onChange={(e) => setUsername(e.target.value)}
                                                className="bg-muted/50 border-border/50"
                                                disabled={isSubmitting}
                                                autoComplete="nickname"
                                            />
                                        </motion.div>
                                    )}
                                </AnimatePresence>

                                <div className="space-y-2">
                                    <Label htmlFor="email">Email</Label>
                                    <Input
                                        id="email"
                                        type="email"
                                        placeholder="you@example.com"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        className="bg-muted/50 border-border/50"
                                        disabled={isSubmitting}
                                        autoComplete="email"
                                    />
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="password">Password</Label>
                                    <Input
                                        id="password"
                                        type="password"
                                        placeholder="••••••••"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        className="bg-muted/50 border-border/50"
                                        disabled={isSubmitting}
                                        autoComplete={isLogin ? "current-password" : "new-password"}
                                    />
                                </div>

                                <Button type="submit" variant="glow" className="w-full h-11 mt-2" disabled={isSubmitting}>
                                    {isSubmitting ? (
                                        <Loader2 className="w-5 h-5 animate-spin" />
                                    ) : (
                                        <LogIn className="w-5 h-5 mr-2" />
                                    )}
                                    {isSubmitting ? "Processing..." : isLogin ? "Sign In" : "Create Account"}
                                </Button>
                            </form>

                            {/* Divider */}
                            <div className="relative my-6">
                                <div className="absolute inset-0 flex items-center">
                                    <span className="w-full border-t border-border/50" />
                                </div>
                                <div className="relative flex justify-center text-xs uppercase">
                                    <span className="bg-card px-3 text-muted-foreground tracking-wider">Or continue with</span>
                                </div>
                            </div>

                            {/* Google */}
                            <Button
                                type="button"
                                variant="outline"
                                className="w-full h-11 bg-muted/20 border-border/50 hover:bg-muted/40 font-semibold"
                                onClick={handleGoogleSignIn}
                                disabled={isSubmitting}
                            >
                                <svg className="w-5 h-5 mr-2 shrink-0" viewBox="0 0 24 24">
                                    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                                    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                                    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                                    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                                </svg>
                                Continue with Google
                            </Button>

                            {/* Toggle */}
                            <div className="mt-6 text-center text-sm text-muted-foreground">
                                {isLogin ? "Don't have an account?" : "Already have an account?"}{" "}
                                <button
                                    type="button"
                                    onClick={() => { setIsLogin(!isLogin); setSignupDone(false); }}
                                    className="text-primary hover:underline font-semibold"
                                    disabled={isSubmitting}
                                >
                                    {isLogin ? "Sign up" : "Sign in"}
                                </button>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </motion.div>
        </div>
    );
};

export default AuthPage;
