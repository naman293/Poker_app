import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
    throw new Error("Missing Supabase environment variables");
}

// Use a unique storage key so multiple dev-server tabs don't fight over the auth lock.
// Also configure autoRefreshToken and persistSession correctly.
export const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: {
        storageKey: 'tabletales-auth-token',
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
    },
    global: {
        headers: {
            'X-Client-Info': 'tabletales/1.0',
        },
    },
});
