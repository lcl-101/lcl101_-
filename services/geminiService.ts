import { GoogleGenAI, Type } from "@google/genai";
import { AIActionSchema, Card, GameStage, Player } from "../types";

// NOTE: In a real app, we should error handle if API_KEY is missing nicely in UI.
// Assuming process.env.API_KEY is available per instructions.

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const getBotDecision = async (
  bot: Player,
  communityCards: Card[],
  stage: GameStage,
  currentPot: number,
  callAmount: number, // Amount needed to call (total bet of current leader)
  activePlayersCount: number,
  language: 'en' | 'zh' = 'en'
): Promise<{ action: string; amount: number; reasoning: string }> => {
  
  // If the game logic forces a check (bet == 0), bot should generally check or raise.
  // If bet > 0, bot must fold, call, or raise.
  
  const botHandStr = bot.hand.map(c => `${c.rank}${c.suit}`).join(', ');
  const commCardsStr = communityCards.map(c => `${c.rank}${c.suit}`).join(', ');
  const amountToCall = callAmount - bot.currentBet;

  const langInstruction = language === 'zh' 
    ? "IMPORTANT: The 'reasoning' field MUST be in Simplified Chinese."
    : "IMPORTANT: The 'reasoning' field MUST be in English.";

  const prompt = `
    You are playing Texas Hold'em Poker.
    Your Personality: ${bot.personality || "Standard Player"}
    
    Game State:
    - Your Hand: [${botHandStr}]
    - Community Cards: [${commCardsStr}] (Stage: ${stage})
    - Pot Size: ${currentPot}
    - Your Chip Stack: ${bot.chips}
    - Amount needed to call: ${amountToCall} (If 0, you can Check)
    - Active Opponents: ${activePlayersCount}
    
    Decision Rules:
    1. If 'Amount needed to call' is 0, do NOT Fold. Check or Raise.
    2. If you have a very strong hand, consider Raising.
    3. If you have a weak hand and betting is high, Fold.
    4. Be unpredictable but logical based on your personality.
    5. If you RAISE, the 'amount' must be at least the current bet + big blind.
    
    Return a JSON object with your decision.
    ${langInstruction}
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: AIActionSchema,
        temperature: 0.7, // Slightly creative
      }
    });

    const text = response.text;
    if (!text) {
      throw new Error("Empty response from Gemini");
    }

    const decision = JSON.parse(text);
    
    // Safety fallback logic
    if (decision.action === 'FOLD' && amountToCall === 0) {
        decision.action = 'CHECK'; // Never fold for free
    }
    
    // Normalize amount
    if (decision.action === 'RAISE' && (!decision.amount || decision.amount < callAmount)) {
        decision.amount = callAmount + 50; // Min raise fallback
    }
    
    return decision;

  } catch (error) {
    console.error("Gemini API Error:", error);
    // Fallback to passive play if API fails
    return {
      action: amountToCall > 0 ? 'CALL' : 'CHECK',
      amount: 0,
      reasoning: language === 'zh' ? "网络波动，保守打法。" : "Connection jitter, playing safe."
    };
  }
};