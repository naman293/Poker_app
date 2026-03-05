import { supabase } from "@/lib/supabase";

export interface ChatMessage {
    id: string;
    session_id: string;
    player_id: string;
    player_name: string;
    content: string;
    created_at: string;
}

export interface CustomEmoji {
    id: string;
    creator_id: string;
    name: string;
    image_url: string;
}

/** Fetch recent messages for a session */
export const getSessionMessages = async (sessionId: string, limit = 50): Promise<ChatMessage[]> => {
    const { data, error } = await supabase
        .from("session_messages")
        .select("*")
        .eq("session_id", sessionId)
        .order("created_at", { ascending: false })
        .limit(limit);

    if (error) throw new Error(error.message);
    return (data || []).reverse() as ChatMessage[];
};

/** Send a new message to a session */
export const sendMessage = async (
    sessionId: string,
    playerId: string,
    playerName: string,
    content: string
): Promise<void> => {
    if (!content.trim()) return;

    const { error } = await supabase.from("session_messages").insert([
        {
            session_id: sessionId,
            player_id: playerId,
            player_name: playerName,
            content: content.trim(),
        },
    ]);

    if (error) throw new Error(error.message);
};

/** Fetch available custom emojis */
export const getCustomEmojis = async (): Promise<CustomEmoji[]> => {
    const { data, error } = await supabase
        .from("custom_emojis")
        .select("*")
        .order("created_at", { ascending: false });

    if (error) {
        console.error("Failed to load emojis", error);
        return [];
    }
    return data as CustomEmoji[];
};

/** Upload a new custom emoji (base64 string) */
export const uploadCustomEmoji = async (
    creatorId: string,
    name: string,
    base64Url: string
): Promise<CustomEmoji> => {
    const { data, error } = await supabase
        .from("custom_emojis")
        .insert([{ creator_id: creatorId, name, image_url: base64Url }])
        .select()
        .single();

    if (error) throw new Error(error.message);
    return data as CustomEmoji;
};
