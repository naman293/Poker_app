import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

export interface Profile {
    id: string;
    username: string;
    avatar_url: string | null;
    bio: string | null;
    total_sessions: number;
    total_winnings: number;
    created_at: string;
}

interface AuthContextType {
    session: Session | null;
    user: User | null;
    profile: Profile | null;
    loading: boolean;
    signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [session, setSession] = useState<Session | null>(null);
    const [user, setUser] = useState<User | null>(null);
    const [profile, setProfile] = useState<Profile | null>(null);
    const [loading, setLoading] = useState(true);

    const fetchProfile = useCallback(async (authUser: User) => {
        try {
            // Try to fetch existing profile
            const { data, error } = await supabase
                .from("profiles")
                .select("*")
                .eq("id", authUser.id)
                .maybeSingle();  // Returns null (not error) when not found

            if (error) {
                // Log the error but DO NOT sign the user out — it may be transient
                console.error("Error fetching profile:", error.message, error.code);
                setLoading(false);
                return;
            }

            if (data) {
                setProfile(data as Profile);
                setLoading(false);
                return;
            }

            // Profile doesn't exist — auto-create it (should be rare after the DB trigger is in place)
            console.warn("Profile not found — auto-creating...");
            const username =
                authUser.user_metadata?.username ||
                authUser.user_metadata?.full_name ||
                authUser.email?.split("@")[0] ||
                "Player";

            const { data: newProfile, error: insertError } = await supabase
                .from("profiles")
                .insert([
                    {
                        id: authUser.id,
                        username,
                        avatar_url: authUser.user_metadata?.avatar_url || null,
                    },
                ])
                .select()
                .maybeSingle();

            if (insertError) {
                // Profile insert failed — but don't sign out. The user can still
                // use the app with a null profile (table creation only needs user.id).
                console.error("Failed to auto-create profile:", insertError.message, insertError.code);
                // Try once more with upsert in case there was a race condition
                const { data: upserted } = await supabase
                    .from("profiles")
                    .upsert(
                        [{ id: authUser.id, username, avatar_url: authUser.user_metadata?.avatar_url || null }],
                        { onConflict: "id" }
                    )
                    .select()
                    .maybeSingle();
                if (upserted) setProfile(upserted as Profile);
            } else if (newProfile) {
                setProfile(newProfile as Profile);
            }
        } catch (e) {
            console.error("Unexpected error in fetchProfile:", e);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        let initialized = false;

        // 1. Get the current session once on mount
        supabase.auth.getSession().then(({ data: { session }, error }) => {
            if (error) {
                console.error("getSession error:", error.message);
                setLoading(false);
                return;
            }
            initialized = true;
            setSession(session);
            setUser(session?.user ?? null);
            if (session?.user) {
                fetchProfile(session.user);
            } else {
                setLoading(false);
            }
        });

        // 2. Listen for subsequent auth state changes
        const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
            setSession(session);
            setUser(session?.user ?? null);

            if (session?.user) {
                // Avoid double-fetching on the first INITIAL_SESSION event
                if (!initialized && _event === "INITIAL_SESSION") return;
                await fetchProfile(session.user);
            } else {
                setProfile(null);
                setLoading(false);
            }
        });

        return () => {
            subscription.unsubscribe();
        };
    }, [fetchProfile]);

    const signOut = async () => {
        await supabase.auth.signOut();
        setProfile(null);
    };

    return (
        <AuthContext.Provider value={{ session, user, profile, loading, signOut }}>
            {children}
        </AuthContext.Provider>
    );
}

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error("useAuth must be used within an AuthProvider");
    }
    return context;
};
