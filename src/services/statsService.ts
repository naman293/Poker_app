import { supabase } from "@/lib/supabase";
import type { SessionPlayer } from "./sessionService";

export interface PlayerStats {
    playerId: string;
    playerName: string;
    handsPlayed: number;
    vpip: number;      // %
    pfr: number;       // %
    cbetFlop: number;  // %
    profit: number;    // chips
    currentChips: number;
}

export const fetchSessionStats = async (
    sessionId: string,
    players: SessionPlayer[],
    buyInAmount = 1000
): Promise<PlayerStats[]> => {
    // Fetch all completed hands for this session
    const { data: handsData, error: handsError } = await supabase
        .from('hands')
        .select('id, hand_number, status')
        .eq('session_id', sessionId)
        .eq('status', 'completed');

    if (handsError) throw handsError;
    const hands = handsData || [];

    // Fetch all actions for this session
    const { data: actionsData, error: actionsError } = await supabase
        .from('hand_actions')
        .select('*')
        .eq('session_id', sessionId)
        .order('created_at', { ascending: true });

    if (actionsError) throw actionsError;
    const actions = actionsData || [];

    const statsMap = new Map<string, PlayerStats>();

    // Initialize
    for (const p of players) {
        statsMap.set(p.player_id, {
            playerId: p.player_id,
            playerName: p.player_name,
            handsPlayed: 0,
            vpip: 0,
            pfr: 0,
            cbetFlop: 0,
            profit: (p.chips ?? 0) - buyInAmount,
            currentChips: p.chips ?? 0,
        });
    }

    // Intermediate tracking for percentages
    // VPIP/PFR
    const handsPlayedMap = new Map<string, Set<string>>(); // playerId -> Set of handIds
    const vpipHandsMap = new Map<string, Set<string>>();
    const pfrHandsMap = new Map<string, Set<string>>();

    // C-Bet Tracking
    const cbetOpps = new Map<string, number>();
    const cbetFires = new Map<string, number>();

    for (const h of hands) {
        const handActions = actions.filter(a => a.hand_id === h.id);

        // Who played this hand? (Anyone who posted a blind, folded, or took an action)
        const playersInHand = new Set(handActions.map(a => a.player_id));
        playersInHand.forEach(pid => {
            if (!handsPlayedMap.has(pid)) handsPlayedMap.set(pid, new Set());
            handsPlayedMap.get(pid)!.add(h.id);
        });

        // VPIP and PFR (Preflop analysis)
        const preflopActions = handActions.filter(a => a.street === 'preflop');
        preflopActions.forEach(a => {
            const p = a.player_id;
            // VPIP: Voluntarily put money in pot. Calling, raising, or all-in preflop.
            // E.g., not just 'small_blind' / 'big_blind'
            if (['call', 'raise', 'all_in'].includes(a.action)) {
                if (!vpipHandsMap.has(p)) vpipHandsMap.set(p, new Set());
                vpipHandsMap.get(p)!.add(h.id);
            }

            // PFR: Preflop raise
            if (['raise', 'all_in'].includes(a.action)) {
                if (!pfrHandsMap.has(p)) pfrHandsMap.set(p, new Set());
                pfrHandsMap.get(p)!.add(h.id);
            }
        });

        // C-Bet Flop Detection
        // 1. Find the last preflop aggressor (last person to raise preflop)
        const preflopRaises = preflopActions.filter(a => ['raise', 'all_in'].includes(a.action));
        const preflopAggressor = preflopRaises.length > 0
            ? preflopRaises[preflopRaises.length - 1].player_id
            : null;

        if (preflopAggressor) {
            // 2. See if they had an opportunity to C-Bet on the flop
            const flopActions = handActions.filter(a => a.street === 'flop');

            // Did they act on the flop? (If they folded preflop or someone shoved preflop and they folded, they don't count)
            const aggressorFlopActions = flopActions.filter(a => a.player_id === preflopAggressor);

            // We count it as an opportunity if they made *any* action on the flop (check, bet, fold to a donk bet)
            // or if they were the first to put money in (bet/raise)
            if (aggressorFlopActions.length > 0) {
                cbetOpps.set(preflopAggressor, (cbetOpps.get(preflopAggressor) || 0) + 1);

                // Did they fire the c-bet? (We log 'raise' for the first bet in this engine right now)
                if (aggressorFlopActions.some(a => ['raise', 'all_in'].includes(a.action))) {
                    cbetFires.set(preflopAggressor, (cbetFires.get(preflopAggressor) || 0) + 1);
                }
            }
        }
    }

    // Compile final percentages
    return Array.from(statsMap.values()).map(stat => {
        const pid = stat.playerId;
        const hp = handsPlayedMap.get(pid)?.size || 0;
        const vpipH = vpipHandsMap.get(pid)?.size || 0;
        const pfrH = pfrHandsMap.get(pid)?.size || 0;
        const opps = cbetOpps.get(pid) || 0;
        const fires = cbetFires.get(pid) || 0;

        return {
            ...stat,
            handsPlayed: hp,
            vpip: hp > 0 ? Math.round((vpipH / hp) * 100) : 0,
            pfr: hp > 0 ? Math.round((pfrH / hp) * 100) : 0,
            cbetFlop: opps > 0 ? Math.round((fires / opps) * 100) : 0,
        };
    }).sort((a, b) => b.profit - a.profit); // Sort by highest profit
};
