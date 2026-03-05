import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { X as XIcon, Send, Smile } from "lucide-react";
import { supabase } from "@/lib/supabase";
import {
    getSessionMessages,
    sendMessage,
    getCustomEmojis,
    type ChatMessage,
    type CustomEmoji
} from "@/services/chatService";

interface ChatPanelProps {
    sessionId: string;
    myPlayerId: string;
    myPlayerName: string;
    onClose: () => void;
    onMessageReceived?: () => void;
}

const ChatPanel = ({ sessionId, myPlayerId, myPlayerName, onClose, onMessageReceived }: ChatPanelProps) => {
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [newMessage, setNewMessage] = useState("");
    const [emojis, setEmojis] = useState<CustomEmoji[]>([]);
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    // Auto-scroll
    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    // Initial load
    useEffect(() => {
        getSessionMessages(sessionId).then(setMessages).catch(console.error);
        getCustomEmojis().then(setEmojis).catch(console.error);
    }, [sessionId]);

    // Realtime subscription
    useEffect(() => {
        const channel = supabase
            .channel(`chat_${sessionId}`)
            .on(
                "postgres_changes",
                { event: "INSERT", schema: "public", table: "session_messages", filter: `session_id=eq.${sessionId}` },
                (payload) => {
                    const newMsg = payload.new as ChatMessage;
                    setMessages(prev => [...prev, newMsg]);

                    // Notify parent if the message is from someone else
                    if (newMsg.player_id !== myPlayerId && onMessageReceived) {
                        onMessageReceived();
                    }
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [sessionId, myPlayerId, onMessageReceived]);

    const handleSend = async (e?: React.FormEvent) => {
        e?.preventDefault();
        if (!newMessage.trim()) return;

        const tempMessage = newMessage;
        setNewMessage(""); // Optimistic clear
        try {
            await sendMessage(sessionId, myPlayerId, myPlayerName, tempMessage);
        } catch (err) {
            console.error("Failed to send message", err);
            setNewMessage(tempMessage); // Restore on error
        }
    };

    const insertEmoji = (emojiUrl: string) => {
        // Custom emojis are sent as markdown image syntax so they render inline
        setNewMessage(prev => prev + ` ![emoji](${emojiUrl}) `);
        setShowEmojiPicker(false);
    };

    // Helper to render text with markdown image tags as actual images
    const renderContent = (content: string) => {
        // Basic regex to find ![alt](url)
        const regex = /!\[.*?\]\((.*?)\)/g;
        const parts = [];
        let lastIndex = 0;
        let match;

        while ((match = regex.exec(content)) !== null) {
            if (match.index > lastIndex) {
                parts.push(<span key={lastIndex}>{content.substring(lastIndex, match.index)}</span>);
            }
            parts.push(
                <img
                    key={match.index}
                    src={match[1]}
                    alt="emoji"
                    className="inline-block w-6 h-6 mx-0.5 align-text-bottom"
                />
            );
            lastIndex = regex.lastIndex;
        }

        if (lastIndex < content.length) {
            parts.push(<span key={lastIndex}>{content.substring(lastIndex)}</span>);
        }

        return parts.length > 0 ? parts : content;
    };

    return (
        <motion.div
            className="absolute right-2 top-14 bottom-4 w-72 glass-card flex flex-col overflow-hidden z-40 border-primary/20 shadow-xl"
            initial={{ opacity: 0, x: 50 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 50 }}
        >
            <div className="flex items-center justify-between p-3 border-b border-border/50 bg-muted/20">
                <span className="text-sm font-heading font-semibold flex items-center gap-2">
                    Messages <span className="bg-primary/20 text-primary text-[10px] px-1.5 py-0.5 rounded-full">{messages.length}</span>
                </span>
                <Button variant="ghost" size="icon" className="h-7 w-7 rounded-full hover:bg-destructive/20 hover:text-destructive" onClick={onClose}>
                    <XIcon className="w-3 h-3" />
                </Button>
            </div>

            <div className="flex-1 p-3 overflow-y-auto flex flex-col gap-3 scrollbar-none">
                {messages.length === 0 && (
                    <div className="text-xs text-muted-foreground italic text-center mt-4">
                        No messages yet. Say hi!
                    </div>
                )}

                {messages.map((msg, idx) => {
                    const isMe = msg.player_id === myPlayerId;
                    const showName = idx === 0 || messages[idx - 1].player_id !== msg.player_id;

                    return (
                        <div key={msg.id} className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}>
                            {showName && !isMe && (
                                <span className="text-[10px] text-muted-foreground ml-1 mb-0.5">{msg.player_name}</span>
                            )}
                            <div
                                className={`text-xs px-3 py-2 rounded-2xl max-w-[90%] whitespace-pre-wrap ${isMe
                                        ? "bg-primary text-primary-foreground rounded-tr-sm"
                                        : "bg-muted/50 text-foreground border border-border/50 rounded-tl-sm"
                                    }`}
                            >
                                {renderContent(msg.content)}
                            </div>
                        </div>
                    );
                })}
                <div ref={messagesEndRef} />
            </div>

            <div className="p-2 border-t border-border/50 bg-background/50 relative">
                <AnimatePresence>
                    {showEmojiPicker && (
                        <motion.div
                            initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}
                            className="absolute bottom-full mb-2 right-2 w-48 glass-card p-2 border-border/50 flex flex-wrap gap-2 max-h-40 overflow-y-auto"
                        >
                            {emojis.length > 0 ? emojis.map(emoji => (
                                <button
                                    key={emoji.id}
                                    onClick={() => insertEmoji(emoji.image_url)}
                                    className="p-1 hover:bg-muted rounded transition-colors"
                                    title={emoji.name}
                                >
                                    <img src={emoji.image_url} alt={emoji.name} className="w-6 h-6 object-contain" />
                                </button>
                            )) : (
                                <span className="text-[10px] text-muted-foreground p-1 w-full text-center">No custom emojis yet</span>
                            )}
                        </motion.div>
                    )}
                </AnimatePresence>

                <form onSubmit={handleSend} className="flex gap-1.5 items-center">
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 shrink-0 rounded-full"
                        onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                    >
                        <Smile className="w-4 h-4 text-muted-foreground hover:text-primary" />
                    </Button>

                    <Input
                        placeholder="Type a message..."
                        value={newMessage}
                        onChange={e => setNewMessage(e.target.value)}
                        className="h-9 text-xs bg-muted/30 border-border/50 focus-visible:ring-1 focus-visible:ring-primary"
                        autoComplete="off"
                    />

                    <Button
                        type="submit"
                        variant={newMessage.trim() ? "glow" : "ghost"}
                        size="icon"
                        className={`h-9 w-9 shrink-0 rounded-full transition-all ${!newMessage.trim() && "opacity-50"}`}
                        disabled={!newMessage.trim()}
                    >
                        <Send className="w-4 h-4" />
                    </Button>
                </form>
            </div>
        </motion.div>
    );
};

export default ChatPanel;
