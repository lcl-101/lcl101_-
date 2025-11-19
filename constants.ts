import { Rank, Suit } from './types';

export const INITIAL_CHIPS = 5000;
export const SMALL_BLIND_AMOUNT = 50;
export const BIG_BLIND_AMOUNT = 100;

export const RANKS_LIST = [
  Rank.TWO, Rank.THREE, Rank.FOUR, Rank.FIVE, Rank.SIX, 
  Rank.SEVEN, Rank.EIGHT, Rank.NINE, Rank.TEN, 
  Rank.JACK, Rank.QUEEN, Rank.KING, Rank.ACE
];

export const SUITS_LIST = [
  Suit.HEARTS, Suit.DIAMONDS, Suit.CLUBS, Suit.SPADES
];

export const AVATARS = [
  "https://picsum.photos/seed/poker1/100/100",
  "https://picsum.photos/seed/poker2/100/100", 
  "https://picsum.photos/seed/poker3/100/100",
  "https://picsum.photos/seed/poker4/100/100"
];

export const BOT_PERSONALITIES = [
  "Aggressive bluffer, likes to raise often.",
  "Conservative tight player, folds unless hand is strong.",
  "Mathematical player, calculates odds strictly.",
  "Unpredictable wild card."
];

export const TRANSLATIONS = {
  en: {
    appTitle: "GEMINI POKER",
    welcome: "Welcome to Gemini Poker Pro.",
    newGame: "New game started!",
    blinds: "Blinds posted: SB ${sb}, BB ${bb}",
    flop: "Flop dealt.",
    turn: "Turn dealt.",
    river: "River dealt.",
    showdown: "Showdown!",
    fold: "Folds",
    check: "Checks",
    call: "Calls",
    raise: "Raises to",
    win: "wins",
    with: "with",
    split: "Split Pot! Winners:",
    thinking: "AI Thinking...",
    sitDown: "SIT DOWN & PLAY",
    nextHand: "Next Hand",
    pot: "TOTAL POT",
    commCards: "COMMUNITY CARDS",
    gameOver: "Game Over",
    btnFold: "Fold",
    btnCheck: "Check",
    btnCall: "Call",
    btnRaise: "Raise to",
    poweredBy: "Powered by Google Gemini 2.5 Flash",
    desc: "Experience high-stakes Texas Hold'em against advanced AI opponents powered by Google's Gemini Flash model.",
    note: "Note: Uses process.env.API_KEY for AI.",
    log: "GAME LOG",
    you: "You",
    oppFolded: "(Opponents folded)",
    winsOppFold: "wins (Opponents folded)"
  },
  zh: {
    appTitle: "Gemini 德州扑克",
    welcome: "欢迎来到 Gemini 德州扑克。",
    newGame: "新游戏开始！",
    blinds: "盲注：小盲 ${sb}，大盲 ${bb}",
    flop: "翻牌发出。",
    turn: "转牌发出。",
    river: "河牌发出。",
    showdown: "摊牌时刻！",
    fold: "弃牌",
    check: "过牌",
    call: "跟注",
    raise: "加注至",
    win: "赢得",
    with: "，牌型：",
    split: "平分底池！赢家：",
    thinking: "AI 正在思考...",
    sitDown: "入座开始游戏",
    nextHand: "下一局",
    pot: "总底池",
    commCards: "公共牌",
    gameOver: "游戏结束",
    btnFold: "弃牌",
    btnCheck: "过牌",
    btnCall: "跟注",
    btnRaise: "加注至",
    poweredBy: "由 Google Gemini 2.5 Flash 提供支持",
    desc: "体验由 Google Gemini Flash 模型驱动的高级 AI 对手带来的德州扑克对战。",
    note: "注意：使用 process.env.API_KEY 进行 AI 对话。",
    log: "游戏日志",
    you: "你",
    oppFolded: "（对手弃牌）",
    winsOppFold: "获胜（对手弃牌）"
  }
};

export const HAND_TRANS: Record<string, { en: string, zh: string }> = {
  'Royal Flush': { en: 'Royal Flush', zh: '皇家同花顺' },
  'Straight Flush': { en: 'Straight Flush', zh: '同花顺' },
  'Four of a Kind': { en: 'Four of a Kind', zh: '四条' },
  'Full House': { en: 'Full House', zh: '葫芦' },
  'Flush': { en: 'Flush', zh: '同花' },
  'Straight': { en: 'Straight', zh: '顺子' },
  'Three of a Kind': { en: 'Three of a Kind', zh: '三条' },
  'Two Pair': { en: 'Two Pair', zh: '两对' },
  'Pair': { en: 'Pair', zh: '对子' },
  'High Card': { en: 'High Card', zh: '高牌' },
};