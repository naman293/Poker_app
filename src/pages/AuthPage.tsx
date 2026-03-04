import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { Navigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { LogIn, Loader2, Mail } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const AuthPage = () => {
    const { user, loading } = useAuth();
    const [searchParams] = useSearchParams();
    const returnTo = searchParams.get("returnTo") || "/";

    const [isLogin, setIsLogin] = useState(true);
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [username, setUsername] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);

    // If already logged in, redirect away
    if (user && !loading) {
        return <Navigate to={returnTo} replace />;
    }

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!email || !password || (!isLogin && !username)) {
            toast.error("Please fill in all fields.");
            return;
        }

        setIsSubmitting(true);
        let error = null;

        if (isLogin) {
            const resp = await supabase.auth.signInWithPassword({
                email,
                password,
            });
            error = resp.error;
        } else {
            const resp = await supabase.auth.signUp({
                email,
                password,
                options: {
                    data: {
                        username,
                    },
                },
            });
            error = resp.error;
        }

        setIsSubmitting(false);

        if (error) {
            toast.error(error.message);
        } else if (!isLogin) {
            toast.success("Registration successful! You can now log in.");
            setIsLogin(true);
        } else {
            toast.success("Welcome back!");
        }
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
            <div className="absolute inset-0 bg-secondary/20 pointer-events-none" />

            <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.4, type: "spring" }}
                className="w-full max-w-md relative z-10 glass-card p-8 border-primary/20 shadow-2xl"
            >
                <div className="mb-8 text-center">
                    <h1 className="text-3xl font-heading font-bold glow-text">TableTales</h1>
                    <p className="text-muted-foreground mt-2 text-sm">
                        {isLogin ? "Sign in to join the game" : "Create an account to start playing"}
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <AnimatePresence mode="popLayout">
                        {!isLogin && (
                            <motion.div
                                initial={{ opacity: 0, height: 0, y: -10 }}
                                animate={{ opacity: 1, height: "auto", y: 0 }}
                                exit={{ opacity: 0, height: 0, y: -10 }}
                                className="space-y-2"
                            >
                                <Label htmlFor="username">Username</Label>
                                <Input
                                    id="username"
                                    placeholder="CoolPlayer99"
                                    value={username}
                                    onChange={(e) => setUsername(e.target.value)}
                                    className="bg-muted/50 border-border/50"
                                    disabled={isSubmitting}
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
                        />
                    </div>

                    <Button type="submit" variant="glow" className="w-full h-11 mt-6" disabled={isSubmitting}>
                        {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <LogIn className="w-5 h-5 mr-2" />}
                        {isSubmitting ? "Processing..." : isLogin ? "Sign In" : "Sign Up"}
                    </Button>
                </form>

                <div className="mt-6 text-center text-sm text-muted-foreground">
                    {isLogin ? "Don't have an account?" : "Already have an account?"}{" "}
                    <button
                        onClick={() => setIsLogin(!isLogin)}
                        className="text-primary hover:underline font-semibold"
                        disabled={isSubmitting}
                    >
                        {isLogin ? "Sign up" : "Sign in"}
                    </button>
                </div>
            </motion.div>
        </div>
    );
};

export default AuthPage;
