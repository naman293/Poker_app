import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

// Clear stale Supabase auth locks before the app starts.
// Multiple dev-server instances or stale sessions can leave orphaned IndexedDB/localStorage
// locks that cause all Supabase requests to silently hang.
try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        // Remove all old default Supabase keys (the new one is 'tabletales-auth-token')
        if (key && key.startsWith("sb-") && !key.startsWith("sb-tabletales")) {
            keysToRemove.push(key);
        }
    }
    keysToRemove.forEach((k) => {
        console.info("[init] Removing stale Supabase key:", k);
        localStorage.removeItem(k);
    });
} catch (_) {
    // localStorage not available — ignore
}

createRoot(document.getElementById("root")!).render(<App />);
