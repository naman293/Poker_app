import React, { createContext, useContext, useEffect, useState } from "react";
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

    useEffect(() => {
        // 1. Get initial session
        supabase.auth.getSession().then(({ data: { session } }) => {
            setSession(session);
            setUser(session?.user ?? null);
            if (session?.user) {
                fetchProfile(session.user.id, session.user);
            } else {
                setLoading(false);
            }
        });

        // 2. Listen for auth changes
        const {
            data: { subscription },
        } = supabase.auth.onAuthStateChange(async (_event, session) => {
            setSession(session);
            setUser(session?.user ?? null);
            if (session?.user) {
                await fetchProfile(session.user.id, session.user);
            } else {
                setProfile(null);
                setLoading(false);
            }
        });

        return () => {
            subscription.unsubscribe();
        };
    }, []);

    const fetchProfile = async (userId: string, authUser?: User) => {
        try {
            const { data, error } = await supabase
                .from("profiles")
                .select("*")
                .eq("id", userId)
                .single();

            if (error) {
                if (error.code === "PGRST116") {
                    console.warn("Profile not found in DB. Auto-creating profile...");

                    const username = authUser?.user_metadata?.username
                        || authUser?.user_metadata?.full_name
                        || authUser?.email?.split('@')[0]
                        || "Player";

                    const { data: newProfile, error: insertError } = await supabase
                        .from("profiles")
                        .insert([
                            {
                                id: userId,
                                username: username,
                                avatar_url: authUser?.user_metadata?.avatar_url || null,
                            }
                        ])
                        .select()
                        .single();

                    if (insertError) {
                        console.error("Failed to auto-create profile:", insertError);
                        // Only force logout if we completely fail to create profile
                        await supabase.auth.signOut();
                    } else if (newProfile) {
                        setProfile(newProfile as Profile);
                    }
                } else {
                    console.error("Error fetching profile:", error);
                }
            } else if (data) {
                setProfile(data as Profile);
            }
        } catch (e) {
            console.error(e);
        } finally {
            setLoading(false);
        }
    };

    const signOut = async () => {
        await supabase.auth.signOut();
    };

    const value = {
        session,
        user,
        profile,
        loading,
        signOut,
    };

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error("useAuth must be used within an AuthProvider");
    }
    return context;
};
