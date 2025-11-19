import { Card, Rank, Suit, HandRank } from '../types';
import { RANKS_LIST, SUITS_LIST } from '../constants';

// ---- Deck Management ----

const getRankValue = (rank: Rank): number => {
  switch (rank) {
    case Rank.TWO: return 2;
    case Rank.THREE: return 3;
    case Rank.FOUR: return 4;
    case Rank.FIVE: return 5;
    case Rank.SIX: return 6;
    case Rank.SEVEN: return 7;
    case Rank.EIGHT: return 8;
    case Rank.NINE: return 9;
    case Rank.TEN: return 10;
    case Rank.JACK: return 11;
    case Rank.QUEEN: return 12;
    case Rank.KING: return 13;
    case Rank.ACE: return 14;
    default: return 0;
  }
};

export const createDeck = (): Card[] => {
  const deck: Card[] = [];
  SUITS_LIST.forEach(suit => {
    RANKS_LIST.forEach(rank => {
      deck.push({
        suit,
        rank,
        value: getRankValue(rank),
        isHidden: false
      });
    });
  });
  return deck;
};

export const shuffleDeck = (deck: Card[]): Card[] => {
  const newDeck = [...deck];
  for (let i = newDeck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [newDeck[i], newDeck[j]] = [newDeck[j], newDeck[i]];
  }
  return newDeck;
};

// ---- Hand Evaluation Logic (Simplified Best 5 of 7) ----

// Categories
const HIGH_CARD = 0;
const PAIR = 1;
const TWO_PAIR = 2;
const THREE_OF_A_KIND = 3;
const STRAIGHT = 4;
const FLUSH = 5;
const FULL_HOUSE = 6;
const FOUR_OF_A_KIND = 7;
const STRAIGHT_FLUSH = 8;
const ROYAL_FLUSH = 9;

export const evaluateHand = (pocket: Card[], community: Card[]): HandRank => {
  const allCards = [...pocket, ...community];
  // Sort descending by value
  allCards.sort((a, b) => b.value - a.value);

  const flushSuit = getFlushSuit(allCards);
  const isFlush = flushSuit !== null;
  
  // Check for Straight
  // Filter unique values for straight check
  const uniqueValues = Array.from(new Set(allCards.map(c => c.value)));
  const straightHigh = getStraightHigh(uniqueValues);
  
  // Check Straight Flush
  if (isFlush && flushSuit) {
    const flushCards = allCards.filter(c => c.suit === flushSuit);
    const flushValues = Array.from(new Set(flushCards.map(c => c.value)));
    const sfHigh = getStraightHigh(flushValues);
    if (sfHigh) {
       if (sfHigh === 14) return { rankValue: ROYAL_FLUSH, rankName: 'Royal Flush', score: 900000 };
       return { rankValue: STRAIGHT_FLUSH, rankName: 'Straight Flush', score: 800000 + sfHigh };
    }
  }

  if (hasFourOfAKind(allCards)) {
    const quadVal = getNOfAKindValue(allCards, 4);
    return { rankValue: FOUR_OF_A_KIND, rankName: 'Four of a Kind', score: 700000 + quadVal * 100 };
  }

  if (hasFullHouse(allCards)) {
     const tripVal = getNOfAKindValue(allCards, 3);
     // Find pair excluding the trip cards
     const remaining = allCards.filter(c => c.value !== tripVal);
     const pairVal = getNOfAKindValue(remaining, 2);
     return { rankValue: FULL_HOUSE, rankName: 'Full House', score: 600000 + tripVal * 100 + pairVal };
  }

  if (isFlush) {
    const flushCards = allCards.filter(c => c.suit === flushSuit);
    // Top 5 cards score
    let score = 500000;
    for(let i=0; i<5 && i<flushCards.length; i++) {
        score += flushCards[i].value * Math.pow(0.1, i); // Fractional tie-break
    }
    return { rankValue: FLUSH, rankName: 'Flush', score: score };
  }

  if (straightHigh) {
    return { rankValue: STRAIGHT, rankName: 'Straight', score: 400000 + straightHigh };
  }

  if (hasThreeOfAKind(allCards)) {
     const val = getNOfAKindValue(allCards, 3);
     return { rankValue: THREE_OF_A_KIND, rankName: 'Three of a Kind', score: 300000 + val * 100 };
  }

  if (hasTwoPair(allCards)) {
      const pairs = getPairs(allCards); // Returns high to low
      return { rankValue: TWO_PAIR, rankName: 'Two Pair', score: 200000 + pairs[0] * 100 + pairs[1] };
  }

  if (hasPair(allCards)) {
      const val = getNOfAKindValue(allCards, 2);
      return { rankValue: PAIR, rankName: 'Pair', score: 100000 + val * 100 };
  }

  // High Card
  let highCardScore = 0;
  for(let i=0; i<5 && i<allCards.length; i++) {
      highCardScore += allCards[i].value * Math.pow(14, 4-i);
  }
  return { rankValue: HIGH_CARD, rankName: 'High Card', score: highCardScore };
};

// --- Helpers ---

function getFlushSuit(cards: Card[]): Suit | null {
  const counts: Record<string, number> = {};
  cards.forEach(c => { counts[c.suit] = (counts[c.suit] || 0) + 1; });
  for (const suit in counts) {
    if (counts[suit] >= 5) return suit as Suit;
  }
  return null;
}

function getStraightHigh(uniqueVals: number[]): number | null {
  // Handle Ace low (A, 2, 3, 4, 5) -> Ace is 14, but treat as 1 here? 
  // Easier: add 1 to list if 14 exists
  const vals = [...uniqueVals].sort((a, b) => a - b);
  if (vals.includes(14)) vals.unshift(1);

  let streak = 1;
  let maxStreak = 1;
  let highCard = vals[0];
  let currentStraightHigh = vals[0];

  for (let i = 1; i < vals.length; i++) {
    if (vals[i] === vals[i-1] + 1) {
      streak++;
      if (streak >= 5) currentStraightHigh = vals[i];
    } else {
      streak = 1;
    }
  }
  return streak >= 5 ? currentStraightHigh : null;
}

function getNOfAKindValue(cards: Card[], n: number): number {
  const counts: Record<number, number> = {};
  cards.forEach(c => { counts[c.value] = (counts[c.value] || 0) + 1; });
  // Return highest value that has count >= n
  let maxVal = 0;
  for (const val in counts) {
     if (counts[val] >= n) maxVal = Math.max(maxVal, parseInt(val));
  }
  return maxVal;
}

function hasFourOfAKind(cards: Card[]) { return getNOfAKindValue(cards, 4) > 0; }
function hasThreeOfAKind(cards: Card[]) { return getNOfAKindValue(cards, 3) > 0; }
function hasPair(cards: Card[]) { return getNOfAKindValue(cards, 2) > 0; }

function getPairs(cards: Card[]): number[] {
    const counts: Record<number, number> = {};
    cards.forEach(c => { counts[c.value] = (counts[c.value] || 0) + 1; });
    const pairs: number[] = [];
    for (const val in counts) {
        if (counts[val] >= 2) pairs.push(parseInt(val));
    }
    return pairs.sort((a, b) => b - a);
}

function hasFullHouse(cards: Card[]) {
    return hasThreeOfAKind(cards) && getPairs(cards).length >= 2; // Basic check, logic handled in main eval
}

function hasTwoPair(cards: Card[]) {
    return getPairs(cards).length >= 2;
}