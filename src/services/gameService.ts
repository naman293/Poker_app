/**
 * Game Service — Supabase-aware game orchestration.
 * Called by the host's client to drive the poker game loop.
 * All writes go to Supabase; all clients receive live updates via Realtime.
 */

import { supabase } from '@/lib/supabase';
import {
    createDeck, shuffleDeck, dealHoleCards, dealCommunityCards,
    assignBlinds, determineWinners,
    type Card,
} from './pokerEngine';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface ActivePlayer {
    id: UUID;            // session_players.id
    playerId: string;
    playerName: string;
    seatIndex: number;
    chips: number;
    holeCards: Card[];
    status: string;
    currentBet: number;
    isDealer: boolean;
    isSmallBlind: boolean;
    isBigBlind: boolean;
}

type UUID = string;

// ─── startHand ────────────────────────────────────────────────────────────────

/**
 * Called by host when starting a new hand.
 * 1. Shuffles deck and deals hole cards
 * 2. Assigns dealer/SB/BB
 * 3. Posts blinds
 * 4. Creates `hands` row in DB
 * 5. Updates each player's hole_cards in session_players
 */
export async function startHand(
    sessionId: UUID,
    players: ActivePlayer[],
    dealerSeat: number,
    smallBlind: number,
    bigBlind: number,
    handNumber: number
): Promise<{ handId: UUID; nextDealerSeat: number }> {
    const activePlayers = players.filter(p => p.status !== 'sitting_out' && p.status !== 'eliminated');
    const blinds = assignBlinds(dealerSeat, activePlayers.length);

    // Shuffle and deal
    const deck = shuffleDeck(createDeck());
    const playerIds = activePlayers.map(p => p.playerId);
    const { playerCards, remainingDeck } = dealHoleCards(deck, playerIds);

    // Deduct blinds from chips
    const sbPlayer = activePlayers.find(p => p.seatIndex === blinds.smallBlindSeat);
    const bbPlayer = activePlayers.find(p => p.seatIndex === blinds.bigBlindSeat);
    const sbAmount = Math.min(smallBlind, sbPlayer?.chips ?? smallBlind);
    const bbAmount = Math.min(bigBlind, bbPlayer?.chips ?? bigBlind);

    // Create the hand row
    const { data: hand, error: handError } = await supabase
        .from('hands')
        .insert([{
            session_id: sessionId,
            hand_number: handNumber,
            deck: remainingDeck,
            pot: sbAmount + bbAmount,
            street: 'preflop',
            current_player_seat: blinds.firstToActPreflop,
            small_blind: smallBlind,
            big_blind: bigBlind,
            community_cards: [],
            status: 'active',
        }])
        .select()
        .single();

    if (handError || !hand) throw new Error(handError?.message ?? 'Failed to create hand');

    // Update session to point to new hand
    await supabase
        .from('sessions')
        .update({ current_hand_id: hand.id, current_dealer_seat: dealerSeat })
        .eq('id', sessionId);

    // Update each player's hole cards and blind assignments
    const playerUpdates = activePlayers.map(p => {
        const isSB = p.seatIndex === blinds.smallBlindSeat;
        const isBB = p.seatIndex === blinds.bigBlindSeat;
        const isDealer = p.seatIndex === blinds.dealerSeat;
        const bet = isSB ? sbAmount : isBB ? bbAmount : 0;
        return supabase
            .from('session_players')
            .update({
                hole_cards: playerCards[p.playerId] ?? [],
                is_dealer: isDealer,
                is_small_blind: isSB,
                is_big_blind: isBB,
                current_bet: bet,
                chips: p.chips - bet,
                status: 'active',
            })
            .eq('id', p.id);
    });
    await Promise.all(playerUpdates);

    // Record blind actions
    if (sbPlayer) {
        await recordAction(hand.id, sessionId, sbPlayer.playerId, sbPlayer.playerName, sbPlayer.seatIndex, 'preflop', 'small_blind', sbAmount);
    }
    if (bbPlayer) {
        await recordAction(hand.id, sessionId, bbPlayer.playerId, bbPlayer.playerName, bbPlayer.seatIndex, 'preflop', 'big_blind', bbAmount);
    }

    const nextDealerSeat = (dealerSeat + 1) % activePlayers.length;
    return { handId: hand.id, nextDealerSeat };
}

// ─── recordAction ─────────────────────────────────────────────────────────────

/**
 * Records a player action (fold/check/call/raise/all_in etc.)
 */
export async function recordAction(
    handId: UUID,
    sessionId: UUID,
    playerId: string,
    playerName: string,
    seatIndex: number,
    street: string,
    action: 'fold' | 'check' | 'call' | 'raise' | 'all_in' | 'small_blind' | 'big_blind',
    amount: number = 0
): Promise<void> {
    await supabase.from('hand_actions').insert([{
        hand_id: handId,
        session_id: sessionId,
        player_id: playerId,
        player_name: playerName,
        seat_index: seatIndex,
        street,
        action,
        amount,
    }]);
}

// ─── advanceStreet ────────────────────────────────────────────────────────────

/**
 * Called after a betting round ends.
 * Deals the next community cards and progresses the street.
 */
export async function advanceStreet(
    handId: UUID,
    currentStreet: 'preflop' | 'flop' | 'turn' | 'river',
    currentDeck: Card[],
    firstActiveSeat: number
): Promise<{ newCommunityCards: Card[]; nextStreet: string }> {
    const streetMap = {
        preflop: { next: 'flop', count: 3 },
        flop: { next: 'turn', count: 1 },
        turn: { next: 'river', count: 1 },
        river: { next: 'showdown', count: 0 },
    };
    const { next, count } = streetMap[currentStreet];

    let newCards: Card[] = [];
    let remainingDeck = currentDeck;

    if (count > 0) {
        const result = dealCommunityCards(currentDeck, count);
        newCards = result.newCards;
        remainingDeck = result.remainingDeck;
    }

    // Fetch current community cards
    const { data: hand } = await supabase
        .from('hands')
        .select('community_cards')
        .eq('id', handId)
        .single();

    const allCommunityCards = [...(hand?.community_cards ?? []), ...newCards];

    await supabase
        .from('hands')
        .update({
            street: next,
            community_cards: allCommunityCards,
            deck: remainingDeck,
            current_player_seat: next === 'showdown' ? null : firstActiveSeat,
        })
        .eq('id', handId);

    return { newCommunityCards: allCommunityCards, nextStreet: next };
}

// ─── resolveHand ──────────────────────────────────────────────────────────────

/**
 * Evaluates hands, determines winners, distributes pot, updates chip counts.
 */
export async function resolveHand(
    handId: UUID,
    sessionId: UUID,
    activePlayers: ActivePlayer[],
    communityCards: Card[],
    pot: number
): Promise<{ winnerIds: string[]; handName: string }> {
    const notFolded = activePlayers.filter(p => p.status !== 'folded');

    let winnerIds: string[];
    let handName: string;

    if (notFolded.length === 1) {
        // Everyone else folded
        winnerIds = [notFolded[0].playerId];
        handName = 'Last Player Standing';
    } else {
        const { winners, handResults } = determineWinners(
            notFolded.map(p => ({ playerId: p.playerId, holeCards: p.holeCards })),
            communityCards
        );
        winnerIds = winners;
        const bestResult = handResults.find(r => r.playerId === winners[0]);
        handName = bestResult?.result.rankName ?? 'Unknown';
    }

    const share = Math.floor(pot / winnerIds.length);

    // Update winner chip counts
    await Promise.all(winnerIds.map(winnerId => {
        const player = activePlayers.find(p => p.playerId === winnerId);
        if (!player) return;
        return supabase
            .from('session_players')
            .update({ chips: player.chips + share })
            .eq('id', player.id);
    }));

    // Mark eliminated players (0 chips)
    const allAfter = activePlayers.map(p => ({
        ...p,
        chips: winnerIds.includes(p.playerId) ? p.chips + share : p.chips,
    }));
    await Promise.all(
        allAfter
            .filter(p => p.chips <= 0)
            .map(p =>
                supabase.from('session_players').update({ status: 'eliminated' }).eq('id', p.id)
            )
    );

    // Mark hand as completed
    await supabase.from('hands').update({
        status: 'completed',
        winner_player_ids: winnerIds,
        winning_hand: handName,
        completed_at: new Date().toISOString(),
    }).eq('id', handId);

    return { winnerIds, handName };
}

// ─── setPlayerAction ─────────────────────────────────────────────────────────

/**
 * Apply a player's action to session_players and advance the current_player_seat.
 */
export async function applyPlayerAction(
    sessionId: UUID,
    handId: UUID,
    player: ActivePlayer,
    action: 'fold' | 'check' | 'call' | 'raise' | 'all_in',
    raiseAmount: number,
    nextSeatIndex: number,
    callAmount: number,
    currentStreet: string
): Promise<void> {
    let chipsDelta = 0;
    let newStatus = player.status;
    let bet = player.currentBet;

    switch (action) {
        case 'fold':
            newStatus = 'folded';
            break;
        case 'check':
            chipsDelta = 0;
            break;
        case 'call':
            chipsDelta = -callAmount;
            bet = player.currentBet + callAmount;
            break;
        case 'raise':
            chipsDelta = -raiseAmount;
            bet = player.currentBet + raiseAmount;
            break;
        case 'all_in':
            chipsDelta = -player.chips;
            bet = player.currentBet + player.chips;
            break;
    }

    // Update the acting player
    await supabase.from('session_players').update({
        chips: player.chips + chipsDelta,
        current_bet: bet,
        status: newStatus,
    }).eq('id', player.id);

    // Record the action
    await recordAction(
        handId, sessionId,
        player.playerId, player.playerName, player.seatIndex,
        currentStreet, action,
        Math.abs(chipsDelta)
    );

    // Advance turn
    await supabase.from('hands').update({ current_player_seat: nextSeatIndex }).eq('id', handId);
}
