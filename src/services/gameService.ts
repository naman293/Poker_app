/**
 * Game Service — Supabase-aware game orchestration.
 * Full Texas Hold'em rules:
 *  - Tracks current round's max bet so call/raise amounts are accurate
 *  - Automatically advances streets when all active players have acted
 *  - Automatically resolves the pot at showdown
 *  - Side pot calculation for all-in situations
 */

import { supabase } from '@/lib/supabase';
import {
    createDeck, shuffleDeck, dealHoleCards, dealCommunityCards,
    assignBlinds, determineWinners, calculatePots,
    type Card,
} from './pokerEngine';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface ActivePlayer {
    id: string;           // session_players.id (UUID)
    playerId: string;     // auth user id
    playerName: string;
    seatIndex: number;
    chips: number;
    holeCards: Card[];
    status: string;       // 'active' | 'folded' | 'all_in' | 'eliminated' | 'sitting_out'
    currentBet: number;   // amount bet THIS street
    totalBet: number;     // amount bet over the whole hand (for side-pot calc)
    isDealer: boolean;
    isSmallBlind: boolean;
    isBigBlind: boolean;
    lastAction?: string;
}

export interface BettingState {
    maxBet: number;          // highest bet on the table this street
    lastRaiserSeat: number;  // seat that last raised (action goes around to them)
    actedThisStreet: Set<number>; // seats that have put in at least one action
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Seat ordering: starting from a given seat, cycle through all */
function seatsFrom(startSeat: number, seats: number[]): number[] {
    const asc = [...seats].sort((a, b) => a - b);
    const i = asc.indexOf(startSeat);
    if (i === -1) return asc;
    return [...asc.slice(i), ...asc.slice(0, i)];
}

/** Returns the next active seat after `currentSeat` */
function nextActiveSeat(currentSeat: number, activePlayers: ActivePlayer[]): number {
    const seats = activePlayers
        .filter(p => p.status === 'active')
        .map(p => p.seatIndex)
        .sort((a, b) => a - b);
    if (seats.length === 0) return currentSeat;
    const idx = seats.indexOf(currentSeat);
    return seats[(idx + 1) % seats.length];
}

/** Returns true when all active (non-folded, non-all-in) players have:
 *  • Matched the current max bet
 *  • And have had a chance to act (cannot skip BB's option) */
function isBettingRoundOver(
    players: ActivePlayer[],
    maxBet: number,
    lastRaiserSeat: number,
    currentSeat: number
): boolean {
    const active = players.filter(p => p.status === 'active');
    if (active.length === 0) return true;
    // Everyone left must have their currentBet === maxBet AND have acted
    return active.every(p => p.currentBet === maxBet && p.lastAction !== undefined);
}

// ─── recordAction ─────────────────────────────────────────────────────────────

export async function recordAction(
    handId: string,
    sessionId: string,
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

// ─── startHand ────────────────────────────────────────────────────────────────

export async function startHand(
    sessionId: string,
    players: ActivePlayer[],
    dealerSeat: number,
    smallBlind: number,
    bigBlind: number,
    handNumber: number
): Promise<{ handId: string; nextDealerSeat: number }> {
    const eligible = players.filter(p => p.status !== 'sitting_out' && p.status !== 'eliminated' && p.chips > 0);
    if (eligible.length < 2) throw new Error('Need at least 2 players with chips');

    // Rotate dealer to next remaining seat
    const eligibleSeats = eligible.map(p => p.seatIndex).sort((a, b) => a - b);
    const dealerIdx = eligibleSeats.findIndex(s => s > dealerSeat);
    const resolvedDealerSeat = eligibleSeats[dealerIdx === -1 ? 0 : dealerIdx];
    const blinds = assignBlinds(
        eligibleSeats.indexOf(resolvedDealerSeat),
        eligibleSeats.length
    );
    const sbSeat = eligibleSeats[blinds.smallBlindSeat];
    const bbSeat = eligibleSeats[blinds.bigBlindSeat];
    const firstSeat = eligibleSeats[blinds.firstToActPreflop];

    const sbPlayer = eligible.find(p => p.seatIndex === sbSeat);
    const bbPlayer = eligible.find(p => p.seatIndex === bbSeat);
    const sbAmount = Math.min(smallBlind, sbPlayer?.chips ?? smallBlind);
    const bbAmount = Math.min(bigBlind, bbPlayer?.chips ?? bigBlind);

    // Shuffle & deal
    const deck = shuffleDeck(createDeck());
    const { playerCards, remainingDeck } = dealHoleCards(deck, eligible.map(p => p.playerId));

    // Create hand row
    const { data: hand, error: handError } = await supabase
        .from('hands')
        .insert([{
            session_id: sessionId,
            hand_number: handNumber,
            deck: remainingDeck,
            pot: sbAmount + bbAmount,
            street: 'preflop',
            current_player_seat: firstSeat,
            small_blind: smallBlind,
            big_blind: bigBlind,
            community_cards: [],
            status: 'active',
            // Store betting state in JSONB
            betting_state: {
                maxBet: bbAmount,
                lastRaiserSeat: bbSeat,
                actedSeats: [],      // seats that have acted this street
            },
        }])
        .select()
        .single();

    if (handError || !hand) throw new Error(handError?.message ?? 'Failed to create hand');

    // Update session
    await supabase
        .from('sessions')
        .update({ current_hand_id: hand.id, current_dealer_seat: resolvedDealerSeat })
        .eq('id', sessionId);

    // Update each player's state
    const updates = eligible.map(p => {
        const isSB = p.seatIndex === sbSeat;
        const isBB = p.seatIndex === bbSeat;
        const isD = p.seatIndex === resolvedDealerSeat;
        const bet = isSB ? sbAmount : isBB ? bbAmount : 0;
        return supabase.from('session_players').update({
            hole_cards: playerCards[p.playerId] ?? [],
            is_dealer: isD,
            is_small_blind: isSB,
            is_big_blind: isBB,
            current_bet: bet,
            total_bet: bet,
            chips: p.chips - bet,
            status: 'active',
            last_action: null,
        }).eq('id', p.id);
    });
    await Promise.all(updates);

    // Record blind actions
    if (sbPlayer) await recordAction(hand.id, sessionId, sbPlayer.playerId, sbPlayer.playerName, sbSeat, 'preflop', 'small_blind', sbAmount);
    if (bbPlayer) await recordAction(hand.id, sessionId, bbPlayer.playerId, bbPlayer.playerName, bbSeat, 'preflop', 'big_blind', bbAmount);

    const nextDealerSeat = eligibleSeats[(eligibleSeats.indexOf(resolvedDealerSeat) + 1) % eligibleSeats.length];
    return { handId: hand.id, nextDealerSeat };
}

// ─── applyPlayerAction ────────────────────────────────────────────────────────

/**
 * Applies a player's betting action. Automatically:
 *  • Updates the player's chips and bet in DB
 *  • Updates the hand pot and betting state
 *  • Advances to the next player OR advances the street when the round is done
 *  • Triggers showdown resolution at the end of river
 */
export async function applyPlayerAction(
    sessionId: string,
    handId: string,
    player: ActivePlayer,
    action: 'fold' | 'check' | 'call' | 'raise' | 'all_in',
    raiseToAmount: number,   // total amount player bets this street (for raise)
    allPlayers: ActivePlayer[],
    currentBettingState: HandBettingState,
    bigBlind: number
): Promise<void> {
    const { maxBet } = currentBettingState;

    let chipDelta = 0;
    let newBet = player.currentBet;
    let newStatus = player.status;
    let newMaxBet = maxBet;
    let newLastRaiserSeat = currentBettingState.lastRaiserSeat;
    const newLastAction = action;

    switch (action) {
        case 'fold':
            newStatus = 'folded';
            break;
        case 'check':
            // check is only valid when no one has bet (maxBet === player.currentBet)
            break;
        case 'call': {
            const owe = Math.max(0, maxBet - player.currentBet);
            const actualCall = Math.min(owe, player.chips);
            chipDelta = -actualCall;
            newBet = player.currentBet + actualCall;
            if (player.chips - actualCall <= 0) {
                newStatus = 'all_in';
            }
            break;
        }
        case 'raise': {
            // raiseToAmount is the TOTAL a player puts in this street
            const totalOwed = Math.min(raiseToAmount, player.chips);
            chipDelta = -totalOwed;
            newBet = player.currentBet + totalOwed;
            newMaxBet = newBet;
            newLastRaiserSeat = player.seatIndex;
            if (player.chips - totalOwed <= 0) {
                newStatus = 'all_in';
            }
            break;
        }
        case 'all_in': {
            chipDelta = -player.chips;
            newBet = player.currentBet + player.chips;
            if (newBet > newMaxBet) {
                newMaxBet = newBet;
                newLastRaiserSeat = player.seatIndex;
            }
            newStatus = 'all_in';
            break;
        }
    }

    const potAdd = Math.abs(chipDelta);
    const newChips = player.chips + chipDelta;

    // Update acting player
    await supabase.from('session_players').update({
        chips: newChips,
        current_bet: newBet,
        total_bet: (player.totalBet || player.currentBet) + Math.abs(chipDelta),
        status: newStatus,
        last_action: newLastAction,
    }).eq('id', player.id);

    await recordAction(handId, sessionId, player.playerId, player.playerName, player.seatIndex, currentBettingState.street, action, potAdd);

    // Build updated player set
    const updatedPlayers = allPlayers.map(p =>
        p.id === player.id
            ? { ...p, chips: newChips, currentBet: newBet, status: newStatus, lastAction: newLastAction }
            : p
    );

    // Fetch fresh hand to get latest pot / deck
    const { data: freshHand } = await supabase.from('hands').select('*').eq('id', handId).single();
    if (!freshHand) return;

    const newPot = (freshHand.pot || 0) + potAdd;

    // Check if the hand is over (only 1 player not folded)
    const notFolded = updatedPlayers.filter(p => p.status !== 'folded' && p.status !== 'eliminated');
    if (notFolded.length === 1) {
        // Everyone else folded — immediate win
        await supabase.from('hands').update({ pot: newPot, current_player_seat: null }).eq('id', handId);
        await _resolveHand(handId, sessionId, updatedPlayers, freshHand.community_cards ?? [], newPot);
        return;
    }

    // Check if betting round is done
    const active = updatedPlayers.filter(p => p.status === 'active');
    const allActed = active.every(p => p.lastAction !== undefined && p.currentBet >= newMaxBet);

    // If only 0 or 1 active players remain and everyone else is all-in, no further action is possible.
    const activeCount = active.length;
    const isAllInRunout = activeCount <= 1 && notFolded.every(p => p.status === 'all_in' || p.status === 'active');

    if (allActed || isAllInRunout) {
        // Street is done — advance
        await supabase.from('hands').update({ pot: newPot, current_player_seat: null }).eq('id', handId);
        await _advanceStreet(handId, sessionId, freshHand.street, freshHand.deck, updatedPlayers, newPot, bigBlind, isAllInRunout);
    } else {
        // Continue to next player
        const nextSeat = nextActiveSeatInHand(player.seatIndex, updatedPlayers);
        const newBettingState = {
            ...currentBettingState,
            maxBet: newMaxBet,
            lastRaiserSeat: newLastRaiserSeat,
            actedSeats: [...(currentBettingState.actedSeats || []), player.seatIndex],
        };
        await supabase.from('hands').update({
            pot: newPot,
            current_player_seat: nextSeat,
            betting_state: newBettingState,
        }).eq('id', handId);
    }
}

// ─── Street Advancement ───────────────────────────────────────────────────────

function nextActiveSeatInHand(currentSeat: number, players: ActivePlayer[]): number {
    const seats = players
        .filter(p => p.status === 'active')
        .map(p => p.seatIndex)
        .sort((a, b) => a - b);
    if (seats.length === 0) return -1;
    const idx = seats.indexOf(currentSeat);
    return seats[(idx + 1) % seats.length];
}

// Helper: pause for all-in runout animation
function delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function _advanceStreet(
    handId: string,
    sessionId: string,
    currentStreet: string,
    currentDeck: Card[],
    players: ActivePlayer[],
    pot: number,
    bigBlind: number,
    allInRunout: boolean = false   // true when all remaining players are already all-in
) {
    const streetOrder = ['preflop', 'flop', 'turn', 'river', 'showdown'];
    const currentIdx = streetOrder.indexOf(currentStreet);
    const nextStreet = streetOrder[currentIdx + 1] ?? 'showdown';
    const cardsNeeded = { preflop: 3, flop: 1, turn: 1, river: 0 }[currentStreet] ?? 0;

    let newCommCards: Card[] = [];
    let remainingDeck = currentDeck;

    if (cardsNeeded > 0) {
        const result = dealCommunityCards(currentDeck, cardsNeeded);
        newCommCards = result.newCards;
        remainingDeck = result.remainingDeck;
    }

    // Fetch existing community cards from DB
    const { data: hand } = await supabase.from('hands').select('community_cards').eq('id', handId).single();
    const allComm = [...(hand?.community_cards ?? []), ...newCommCards];

    if (nextStreet === 'showdown') {
        // All cards dealt — go directly to showdown
        await supabase.from('hands').update({
            street: 'showdown',
            community_cards: allComm,
            deck: remainingDeck,
            current_player_seat: null,
        }).eq('id', handId);
        await _resolveHand(handId, sessionId, players, allComm, pot);
        return;
    }

    // All players are all-in (or at most 1 is active) — no player action needed on this or future streets.
    // Update the DB to show the new cards and signal no player is to act.
    const notFolded = players.filter(p => p.status !== 'folded' && p.status !== 'eliminated');
    const activeCount = notFolded.filter(p => p.status === 'active').length;
    const stillAllIn = activeCount <= 1 && notFolded.every(p => p.status === 'all_in' || p.status === 'active');

    if (allInRunout || stillAllIn) {
        // Deal the street, set no active player, then auto-chain to the next street
        await supabase.from('hands').update({
            street: nextStreet,
            community_cards: allComm,
            deck: remainingDeck,
            current_player_seat: null,   // no one to act
            betting_state: {
                street: nextStreet,
                maxBet: 0,
                lastRaiserSeat: -1,
                actedSeats: [],
                allInRunout: true,   // flag for UI to skip timer
            },
        }).eq('id', handId);

        // Auto-advance to next street after a short pause (visual effect)
        await delay(1800);
        await _advanceStreet(handId, sessionId, nextStreet, remainingDeck, players, pot, bigBlind, true);
        return;
    }

    // Normal street — at least one player can act
    // Reset per-street bets for active (not all-in) players
    const resetUpdates = players.filter(p => p.status === 'active').map(p =>
        supabase.from('session_players').update({ current_bet: 0, last_action: null }).eq('id', p.id)
    );
    await Promise.all(resetUpdates);

    const firstSeat = players
        .filter(p => p.status === 'active')
        .map(p => p.seatIndex)
        .sort((a, b) => a - b)[0] ?? null;

    await supabase.from('hands').update({
        street: nextStreet,
        community_cards: allComm,
        deck: remainingDeck,
        current_player_seat: firstSeat,
        betting_state: {
            street: nextStreet,
            maxBet: 0,
            lastRaiserSeat: -1,
            actedSeats: [],
            allInRunout: false,
        },
    }).eq('id', handId);
}

// ─── resolveHand ──────────────────────────────────────────────────────────────

export async function resolveHand(
    handId: string,
    sessionId: string,
    players: ActivePlayer[],
    communityCards: Card[],
    pot: number
): Promise<{ winnerIds: string[]; winnerName: string }> {
    return _resolveHand(handId, sessionId, players, communityCards, pot);
}

async function _resolveHand(
    handId: string,
    sessionId: string,
    players: ActivePlayer[],
    communityCards: Card[],
    pot: number
): Promise<{ winnerIds: string[]; winnerName: string }> {
    const notFolded = players.filter(p => p.status !== 'folded' && p.status !== 'eliminated');
    let winnerIds: string[];
    let winnerName: string;

    if (notFolded.length === 1) {
        winnerIds = [notFolded[0].playerId];
        winnerName = 'Last Player Standing';
    } else {
        // Use side pots for all-in situations
        const playerBets = players.map(p => ({
            playerId: p.playerId,
            totalBet: p.totalBet || p.currentBet,
            isAllIn: p.status === 'all_in',
        }));
        const sidePots = calculatePots(playerBets);

        // Award each side pot
        const totalAwarded: Record<string, number> = {};
        for (const pot of sidePots) {
            const eligible = notFolded.filter(p => pot.eligiblePlayerIds.includes(p.playerId));
            if (eligible.length === 0) continue;
            const { winners } = determineWinners(
                eligible.map(p => ({ playerId: p.playerId, holeCards: p.holeCards })),
                communityCards
            );
            const share = Math.floor(pot.amount / winners.length);
            for (const wid of winners) {
                totalAwarded[wid] = (totalAwarded[wid] || 0) + share;
            }
        }

        // If no side pots (all bet same), just split main pot
        if (Object.keys(totalAwarded).length === 0) {
            const { winners } = determineWinners(
                notFolded.map(p => ({ playerId: p.playerId, holeCards: p.holeCards })),
                communityCards
            );
            const share = Math.floor(pot / winners.length);
            for (const wid of winners) { totalAwarded[wid] = (totalAwarded[wid] || 0) + share; }
        }

        winnerIds = Object.keys(totalAwarded);
        const bestResult = determineWinners(
            notFolded.map(p => ({ playerId: p.playerId, holeCards: p.holeCards })),
            communityCards
        ).handResults.find(r => winnerIds.includes(r.playerId));
        winnerName = bestResult?.result.rankName ?? 'Best Hand';

        // Update winner chip counts
        await Promise.all(winnerIds.map(wid => {
            const p = players.find(pp => pp.playerId === wid);
            if (!p) return;
            return supabase.from('session_players')
                .update({ chips: (p.chips) + (totalAwarded[wid] ?? 0) })
                .eq('id', p.id);
        }));
    }

    if (notFolded.length === 1) {
        const w = notFolded[0];
        await supabase.from('session_players')
            .update({ chips: w.chips + pot })
            .eq('id', w.id);
    }

    // Eliminate broke players
    await Promise.all(
        players
            .filter(p => {
                const finalChips = p.chips + (winnerIds.includes(p.playerId) ? pot / winnerIds.length : 0);
                return finalChips <= 0;
            })
            .map(p => supabase.from('session_players').update({ status: 'eliminated' }).eq('id', p.id))
    );

    await supabase.from('hands').update({
        status: 'completed',
        winner_player_ids: winnerIds,
        winning_hand: winnerName,
        completed_at: new Date().toISOString(),
        current_player_seat: null,
    }).eq('id', handId);

    return { winnerIds, winnerName };
}

// ─── advanceStreet (public manual fallback, used by host) ─────────────────────

export async function advanceStreet(
    handId: string,
    sessionId: string,
    currentStreet: 'preflop' | 'flop' | 'turn' | 'river',
    currentDeck: Card[],
    players: ActivePlayer[],
    pot: number,
    bigBlind: number
): Promise<void> {
    await _advanceStreet(handId, sessionId, currentStreet, currentDeck, players, pot, bigBlind);
}

// Hand betting state type (for GamePage to pass in)
export interface HandBettingState {
    street: string;
    maxBet: number;
    lastRaiserSeat: number;
    actedSeats: number[];
}
