import { useState, useRef, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Upload, X, Loader2, ImagePlus } from "lucide-react";
import { toast } from "sonner";
import { getCustomEmojis, uploadCustomEmoji, type CustomEmoji } from "@/services/chatService";
import { useAuth } from "@/contexts/AuthContext";

export const EmojiManagerDialog = ({ open, onOpenChange }: { open: boolean, onOpenChange: (open: boolean) => void }) => {
    const { user } = useAuth();
    const [emojis, setEmojis] = useState<CustomEmoji[]>([]);
    const [loading, setLoading] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [emojiName, setEmojiName] = useState("");
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);

    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (open) {
            loadEmojis();
        }
    }, [open]);

    const loadEmojis = async () => {
        setLoading(true);
        try {
            const data = await getCustomEmojis();
            setEmojis(data);
        } catch (e) {
            console.error(e);
            toast.error("Failed to load emojis");
        } finally {
            setLoading(false);
        }
    };

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // Restrict size to ~150KB for Base64 storage
        if (file.size > 150 * 1024) {
            toast.error("Image too large. Please use an image smaller than 150KB.");
            return;
        }

        const reader = new FileReader();
        reader.onload = (event) => {
            setPreviewUrl(event.target?.result as string);
        };
        reader.readAsDataURL(file);
    };

    const handleUpload = async () => {
        if (!user) return;
        if (!previewUrl) {
            toast.error("Please select an image first.");
            return;
        }
        if (!emojiName.trim() || emojiName.includes(" ")) {
            toast.error("Please provide a valid short name without spaces (e.g. pepe_laugh).");
            return;
        }

        setUploading(true);
        try {
            await uploadCustomEmoji(user.id, emojiName.trim().toLowerCase(), previewUrl);
            toast.success("Emoji uploaded!");
            setEmojiName("");
            setPreviewUrl(null);
            await loadEmojis(); // refresh list
        } catch (e: unknown) {
            toast.error("Upload failed: " + (e instanceof Error ? e.message : "Unknown error"));
        } finally {
            setUploading(false);
        }
    };

    const clearSelection = () => {
        setPreviewUrl(null);
        setEmojiName("");
        if (fileInputRef.current) fileInputRef.current.value = "";
    };

    const myEmojis = emojis.filter(e => e.creator_id === user?.id);

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md glass-panel border-primary/20 backdrop-blur-xl">
                <DialogHeader>
                    <DialogTitle className="font-heading text-xl text-glow flex items-center gap-2">
                        <ImagePlus className="w-5 h-5" /> Manage Custom Emojis
                    </DialogTitle>
                </DialogHeader>

                <div className="space-y-6 mt-4">

                    {/* Uploader Section */}
                    <div className="p-4 glass-card rounded-xl space-y-4">
                        <h3 className="text-sm font-semibold">Upload New Emoji</h3>

                        <div className="grid gap-4 md:grid-cols-[1fr,150px]">
                            <div className="space-y-3">
                                <div className="space-y-1">
                                    <Label className="text-xs">Short Name</Label>
                                    <Input
                                        value={emojiName}
                                        onChange={e => setEmojiName(e.target.value.replace(/[^a-z0-9_-]/g, ''))}
                                        placeholder="e.g. cool_dog"
                                        className="h-8 text-xs bg-muted/50"
                                    />
                                    <p className="text-[10px] text-muted-foreground mt-1">Only lowercase letters, numbers, _, -</p>
                                </div>

                                <div className="space-y-1">
                                    <Label className="text-xs">Image File (&lt; 150KB)</Label>
                                    <Input
                                        type="file"
                                        accept="image/png, image/jpeg, image/gif, image/webp"
                                        onChange={handleFileSelect}
                                        ref={fileInputRef}
                                        className="h-8 text-xs bg-muted/50 file:text-xs file:bg-primary/20 file:text-primary file:border-0 file:mr-2 file:rounded hover:file:bg-primary/30"
                                    />
                                </div>
                            </div>

                            <div className="flex flex-col items-center justify-center border-2 border-dashed border-border/50 rounded-lg p-2 bg-muted/20 relative">
                                {previewUrl ? (
                                    <>
                                        <img src={previewUrl} alt="Preview" className="w-16 h-16 object-contain" />
                                        <Button variant="ghost" size="icon" className="absolute top-0 right-0 h-5 w-5 rounded-full bg-background" onClick={clearSelection}>
                                            <X className="w-3 h-3 text-destructive" />
                                        </Button>
                                    </>
                                ) : (
                                    <div className="text-center text-muted-foreground">
                                        <Upload className="w-6 h-6 mx-auto mb-1 opacity-50" />
                                        <span className="text-[10px]">Preview</span>
                                    </div>
                                )}
                            </div>
                        </div>

                        <Button
                            className="w-full text-sm h-8"
                            variant="glow"
                            disabled={!previewUrl || !emojiName || uploading}
                            onClick={handleUpload}
                        >
                            {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Upload Emoji"}
                        </Button>
                    </div>

                    {/* Current Emojis Gallery */}
                    <div>
                        <h3 className="text-sm font-semibold mb-3 flex items-center justify-between">
                            <span>Your Emojis</span>
                            <span className="text-xs text-muted-foreground">{myEmojis.length} uploaded</span>
                        </h3>

                        <div className="glass-card p-3 min-h-[100px] max-h-[200px] overflow-y-auto">
                            {loading ? (
                                <div className="flex items-center justify-center p-4">
                                    <Loader2 className="w-5 h-5 animate-spin text-primary" />
                                </div>
                            ) : myEmojis.length === 0 ? (
                                <div className="text-xs text-center text-muted-foreground p-4 italic">
                                    You haven't uploaded any custom emojis yet.
                                </div>
                            ) : (
                                <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-6 gap-2">
                                    {myEmojis.map(emoji => (
                                        <div key={emoji.id} className="flex flex-col items-center p-1 border border-border/20 rounded bg-muted/10 hover:bg-muted/30 transition-colors" title={emoji.name}>
                                            <img src={emoji.image_url} alt={emoji.name} className="w-8 h-8 object-contain mb-1" />
                                            <span className="text-[9px] truncate w-full text-center text-muted-foreground">{emoji.name}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                        {emojis.length > myEmojis.length && (
                            <p className="text-[10px] text-muted-foreground mt-2 text-right">
                                + {emojis.length - myEmojis.length} emojis from other players available in chat
                            </p>
                        )}
                    </div>

                </div>
            </DialogContent>
        </Dialog>
    );
};
