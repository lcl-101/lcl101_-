import { Type } from "@google/genai";

export enum Suit {
  HEARTS = '♥',
  DIAMONDS = '♦',
  CLUBS = '♣',
  SPADES = '♠'
}

export enum Rank {
  TWO = '2', THREE = '3', FOUR = '4', FIVE = '5', SIX = '6',
  SEVEN = '7', EIGHT = '8', NINE = '9', TEN = '10',
  JACK = 'J', QUEEN = 'Q', KING = 'K', ACE = 'A'
}

export interface Card {
  suit: Suit;
  rank: Rank;
  value: number; // 2-14 for comparison
  isHidden?: boolean;
}

export enum PlayerType {
  HUMAN = 'HUMAN',
  BOT = 'BOT'
}

export enum GameStage {
  PRE_FLOP = 'Pre-Flop',
  FLOP = 'Flop',
  TURN = 'Turn',
  RIVER = 'River',
  SHOWDOWN = 'Showdown',
  GAME_OVER = 'Game Over'
}

export enum ActionType {
  FOLD = 'FOLD',
  CHECK = 'CHECK',
  CALL = 'CALL',
  RAISE = 'RAISE',
  ALL_IN = 'ALL_IN',
  SMALL_BLIND = 'SMALL_BLIND',
  BIG_BLIND = 'BIG_BLIND'
}

export interface PlayerAction {
  type: ActionType;
  amount: number;
}

export interface Player {
  id: string;
  name: string;
  type: PlayerType;
  chips: number;
  hand: Card[];
  currentBet: number; // Amount bet in the current round
  isFolded: boolean;
  isAllIn: boolean;
  isActive: boolean; // Is it their turn?
  avatarUrl: string;
  personality?: string; // For AI context
  lastAction?: string; // "Check", "Raise 500"
}

export interface GameState {
  stage: GameStage;
  pot: number;
  currentBet: number; // The amount to match (call amount)
  deck: Card[];
  communityCards: Card[];
  players: Player[];
  currentPlayerIndex: number;
  dealerIndex: number;
  smallBlind: number;
  bigBlind: number;
  winners: { playerId: string; handDescription: string; amount: number }[];
  logs: string[];
  isProcessing: boolean; // Waiting for AI or animation
}

export interface HandRank {
  rankValue: number; // 0-9 (High card to Royal Flush)
  rankName: string;
  score: number; // Tie-breaker score
}

// AI Response Schema Type
export const AIActionSchema = {
  type: Type.OBJECT,
  properties: {
    action: {
      type: Type.STRING,
      enum: ['FOLD', 'CHECK', 'CALL', 'RAISE'],
      description: 'The action the poker bot decides to take.'
    },
    amount: {
      type: Type.INTEGER,
      description: 'If raising, the TOTAL amount to bet (current bet + raise). If calling/checking/folding, ignored.'
    },
    reasoning: {
      type: Type.STRING,
      description: 'Short thought process explaining the move.'
    }
  },
  required: ['action', 'reasoning']
};