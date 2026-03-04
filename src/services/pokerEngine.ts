/**
 * Pure TypeScript Poker Engine
 * No Supabase dependencies — can be tested/used standalone.
 * Implements standard Texas Hold'em rules.
 */

// ─── Types ────────────────────────────────────────────────────────────────────

export type Suit = 'spades' | 'hearts' | 'diamonds' | 'clubs';
export type Rank = '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K' | 'A';

export interface Card {
    suit: Suit;
    rank: Rank;
}

export type HandRankName =
    | 'High Card'
    | 'One Pair'
    | 'Two Pair'
    | 'Three of a Kind'
    | 'Straight'
    | 'Flush'
    | 'Full House'
    | 'Four of a Kind'
    | 'Straight Flush'
    | 'Royal Flush';

export interface HandResult {
    rankName: HandRankName;
    rankValue: number;  // 0–9, higher is better
    tiebreaker: number[]; // for comparing hands of the same rank
    bestFive: Card[];
}

export interface PlayerHandResult {
    playerId: string;
    cards: Card[]; // hole cards + community
    result: HandResult;
}

export interface SidePot {
    amount: number;
    eligiblePlayerIds: string[];
}

// ─── Deck ─────────────────────────────────────────────────────────────────────

const SUITS: Suit[] = ['spades', 'hearts', 'diamonds', 'clubs'];
const RANKS: Rank[] = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];

export function createDeck(): Card[] {
    const deck: Card[] = [];
    for (const suit of SUITS) {
        for (const rank of RANKS) {
            deck.push({ suit, rank });
        }
    }
    return deck;
}

export function shuffleDeck(deck: Card[]): Card[] {
    const d = [...deck];
    for (let i = d.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [d[i], d[j]] = [d[j], d[i]];
    }
    return d;
}

/** Deal 2 hole cards to each player, returns { playerCards, remainingDeck } */
export function dealHoleCards(
    deck: Card[],
    playerIds: string[]
): { playerCards: Record<string, [Card, Card]>; remainingDeck: Card[] } {
    const d = [...deck];
    const playerCards: Record<string, [Card, Card]> = {};
    for (const id of playerIds) {
        playerCards[id] = [d.shift()!, d.shift()!];
    }
    return { playerCards, remainingDeck: d };
}

/** Burn 1 card, then reveal n community cards */
export function dealCommunityCards(
    deck: Card[],
    count: number
): { newCards: Card[]; remainingDeck: Card[] } {
    const d = [...deck];
    d.shift(); // burn card
    const newCards = d.splice(0, count);
    return { newCards, remainingDeck: d };
}

// ─── Hand Evaluation ──────────────────────────────────────────────────────────

const RANK_VALUES: Record<Rank, number> = {
    '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9,
    '10': 10, 'J': 11, 'Q': 12, 'K': 13, 'A': 14
};

function rankVal(r: Rank) { return RANK_VALUES[r]; }

function getCombinations<T>(arr: T[], k: number): T[][] {
    if (k === 0) return [[]];
    if (arr.length === 0) return [];
    const [first, ...rest] = arr;
    const withFirst = getCombinations(rest, k - 1).map(c => [first, ...c]);
    const withoutFirst = getCombinations(rest, k);
    return [...withFirst, ...withoutFirst];
}

function evaluateFiveCards(cards: Card[]): HandResult {
    const sorted = [...cards].sort((a, b) => rankVal(b.rank) - rankVal(a.rank));
    const values = sorted.map(c => rankVal(c.rank));
    const suits = sorted.map(c => c.suit);

    const isFlush = suits.every(s => s === suits[0]);
    const isStraight = (() => {
        // Normal straight
        const s = values.every((v, i) => i === 0 || values[i - 1] - v === 1);
        // Ace-low straight (A-2-3-4-5)
        const aceLow = values[0] === 14 && values[1] === 5 && values[2] === 4 && values[3] === 3 && values[4] === 2;
        return s || aceLow;
    })();

    const counts: Record<number, number> = {};
    for (const v of values) counts[v] = (counts[v] || 0) + 1;
    const groups = Object.entries(counts)
        .map(([v, c]) => ({ val: +v, count: c }))
        .sort((a, b) => b.count - a.count || b.val - a.val);

    const tb = groups.map(g => g.val); // tiebreaker

    if (isFlush && isStraight && values[0] === 14) return { rankName: 'Royal Flush', rankValue: 9, tiebreaker: values, bestFive: sorted };
    if (isFlush && isStraight) return { rankName: 'Straight Flush', rankValue: 8, tiebreaker: values, bestFive: sorted };
    if (groups[0].count === 4) return { rankName: 'Four of a Kind', rankValue: 7, tiebreaker: tb, bestFive: sorted };
    if (groups[0].count === 3 && groups[1].count === 2) return { rankName: 'Full House', rankValue: 6, tiebreaker: tb, bestFive: sorted };
    if (isFlush) return { rankName: 'Flush', rankValue: 5, tiebreaker: values, bestFive: sorted };
    if (isStraight) return { rankName: 'Straight', rankValue: 4, tiebreaker: values, bestFive: sorted };
    if (groups[0].count === 3) return { rankName: 'Three of a Kind', rankValue: 3, tiebreaker: tb, bestFive: sorted };
    if (groups[0].count === 2 && groups[1].count === 2) return { rankName: 'Two Pair', rankValue: 2, tiebreaker: tb, bestFive: sorted };
    if (groups[0].count === 2) return { rankName: 'One Pair', rankValue: 1, tiebreaker: tb, bestFive: sorted };
    return { rankName: 'High Card', rankValue: 0, tiebreaker: values, bestFive: sorted };
}

/** Evaluate best 5-card hand from up to 7 cards */
export function evaluateBestHand(cards: Card[]): HandResult {
    if (cards.length <= 5) return evaluateFiveCards(cards);
    const combos = getCombinations(cards, 5);
    let best: HandResult | null = null;
    for (const combo of combos) {
        const result = evaluateFiveCards(combo);
        if (!best || compareHands(result, best) > 0) best = result;
    }
    return best!;
}

/** Returns positive if a > b, negative if a < b, 0 for tie */
export function compareHands(a: HandResult, b: HandResult): number {
    if (a.rankValue !== b.rankValue) return a.rankValue - b.rankValue;
    for (let i = 0; i < Math.min(a.tiebreaker.length, b.tiebreaker.length); i++) {
        if (a.tiebreaker[i] !== b.tiebreaker[i]) return a.tiebreaker[i] - b.tiebreaker[i];
    }
    return 0;
}

// ─── Winner Determination ─────────────────────────────────────────────────────

export interface PlayerForEval {
    playerId: string;
    holeCards: Card[];
}

export function determineWinners(
    players: PlayerForEval[],
    communityCards: Card[]
): { winners: string[]; handResults: PlayerHandResult[] } {
    const handResults: PlayerHandResult[] = players.map(p => ({
        playerId: p.playerId,
        cards: [...p.holeCards, ...communityCards],
        result: evaluateBestHand([...p.holeCards, ...communityCards]),
    }));

    let best = handResults[0].result;
    for (const r of handResults) {
        if (compareHands(r.result, best) > 0) best = r.result;
    }

    const winners = handResults
        .filter(r => compareHands(r.result, best) === 0)
        .map(r => r.playerId);

    return { winners, handResults };
}

// ─── Pot Calculation ──────────────────────────────────────────────────────────

export interface PlayerBet {
    playerId: string;
    totalBet: number;  // total chips put in by this player this hand
    isAllIn: boolean;
}

export function calculatePots(playerBets: PlayerBet[]): SidePot[] {
    const sorted = [...playerBets].sort((a, b) => a.totalBet - b.totalBet);
    const pots: SidePot[] = [];
    let remaining = sorted.map(p => ({ ...p }));

    while (remaining.some(p => p.totalBet > 0)) {
        const min = remaining.filter(p => p.totalBet > 0).reduce((m, p) => Math.min(m, p.totalBet), Infinity);
        const amount = min * remaining.filter(p => p.totalBet > 0).length;
        const eligible = remaining.filter(p => p.totalBet > 0).map(p => p.playerId);
        pots.push({ amount, eligiblePlayerIds: eligible });
        remaining = remaining.map(p => ({ ...p, totalBet: Math.max(0, p.totalBet - min) }));
    }

    return pots;
}

// ─── Blinds ───────────────────────────────────────────────────────────────────

/** Returns the seat indices for dealer, small blind, big blind given player count */
export function assignBlinds(dealerSeat: number, activeSeatCount: number): {
    dealerSeat: number;
    smallBlindSeat: number;
    bigBlindSeat: number;
    firstToActPreflop: number;
} {
    const next = (seat: number) => (seat + 1) % activeSeatCount;
    const smallBlindSeat = next(dealerSeat);
    const bigBlindSeat = next(smallBlindSeat);
    const firstToActPreflop = next(bigBlindSeat);
    return { dealerSeat, smallBlindSeat, bigBlindSeat, firstToActPreflop };
}
