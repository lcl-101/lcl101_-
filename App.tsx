import React, { useState, useEffect, useCallback, useRef } from 'react';
import { 
  Player, Card as CardType, GameState, GameStage, PlayerType, 
  ActionType, AIActionSchema 
} from './types';
import { 
  INITIAL_CHIPS, SMALL_BLIND_AMOUNT, BIG_BLIND_AMOUNT, 
  BOT_PERSONALITIES, AVATARS, TRANSLATIONS, HAND_TRANS 
} from './constants';
import { createDeck, shuffleDeck, evaluateHand } from './utils/pokerEngine';
import { getBotDecision } from './services/geminiService';
import Card from './components/Card';
import GameLog from './components/GameLog';

// --- Helper Components ---

const ChipStack: React.FC<{ amount: number, className?: string }> = ({ amount, className }) => (
  <div className={`flex items-center space-x-1 bg-black/40 px-2 py-0.5 rounded-full border border-yellow-600/30 ${className}`}>
    <div className="w-4 h-4 rounded-full bg-yellow-500 border-2 border-yellow-300 shadow-sm"></div>
    <span className="text-yellow-400 font-mono text-xs md:text-sm font-bold">${amount}</span>
  </div>
);

const DealerButton: React.FC = () => (
  <div className="w-6 h-6 rounded-full bg-white border-2 border-gray-300 text-black font-bold text-xs flex items-center justify-center shadow-lg z-10">
    D
  </div>
);

// --- Main Component ---

const App: React.FC = () => {
  const [language, setLanguage] = useState<'zh' | 'en'>('zh');

  // --- Translation Helpers ---
  const t = (key: keyof typeof TRANSLATIONS['en']) => TRANSLATIONS[language][key];
  const trHand = (rankName: string) => HAND_TRANS[rankName]?.[language] || rankName;

  // --- State ---
  const [gameState, setGameState] = useState<GameState>({
    stage: GameStage.GAME_OVER,
    pot: 0,
    currentBet: 0,
    deck: [],
    communityCards: [],
    players: [],
    currentPlayerIndex: -1,
    dealerIndex: -1,
    smallBlind: SMALL_BLIND_AMOUNT,
    bigBlind: BIG_BLIND_AMOUNT,
    winners: [],
    logs: [TRANSLATIONS['zh'].welcome],
    isProcessing: false
  });

  const [userRaiseAmount, setUserRaiseAmount] = useState<number>(0);

  // Use refs for state accessible inside async loops/timeouts to avoid stale closures
  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;
  const langRef = useRef(language);
  langRef.current = language;

  // --- Initialization ---

  const initializeGame = () => {
    const deck = shuffleDeck(createDeck());
    
    // Create Players
    const players: Player[] = [
      {
        id: 'player-1',
        name: t('you'),
        type: PlayerType.HUMAN,
        chips: INITIAL_CHIPS,
        hand: [],
        currentBet: 0,
        isFolded: false,
        isAllIn: false,
        isActive: false,
        avatarUrl: AVATARS[0]
      },
      {
        id: 'bot-1',
        name: 'Gemini Flash',
        type: PlayerType.BOT,
        chips: INITIAL_CHIPS,
        hand: [],
        currentBet: 0,
        isFolded: false,
        isAllIn: false,
        isActive: false,
        avatarUrl: AVATARS[1],
        personality: BOT_PERSONALITIES[0]
      },
      {
        id: 'bot-2',
        name: 'Gemini Pro',
        type: PlayerType.BOT,
        chips: INITIAL_CHIPS,
        hand: [],
        currentBet: 0,
        isFolded: false,
        isAllIn: false,
        isActive: false,
        avatarUrl: AVATARS[2],
        personality: BOT_PERSONALITIES[1]
      },
      {
        id: 'bot-3',
        name: 'Gemini Nano',
        type: PlayerType.BOT,
        chips: INITIAL_CHIPS,
        hand: [],
        currentBet: 0,
        isFolded: false,
        isAllIn: false,
        isActive: false,
        avatarUrl: AVATARS[3],
        personality: BOT_PERSONALITIES[2]
      }
    ];

    const newState: GameState = {
      ...gameState,
      stage: GameStage.PRE_FLOP,
      deck,
      players,
      dealerIndex: 0, // Usually random, fixed for simplicity first hand
      pot: 0,
      communityCards: [],
      currentBet: 0,
      winners: [],
      isProcessing: false,
      logs: [...gameState.logs, t('newGame')]
    };

    setGameState(newState);
    startRound(newState);
  };

  const startRound = (state: GameState) => {
    const { players, dealerIndex, smallBlind, bigBlind } = state;
    let deck = [...state.deck];
    
    if (deck.length < 20) {
      deck = shuffleDeck(createDeck()); // Reshuffle if low
    }

    // Reset round specific player state
    const activePlayers = players.map(p => ({
      ...p,
      hand: [],
      currentBet: 0,
      isFolded: p.chips === 0, // If bust, they sit out
      isAllIn: false,
      isActive: false,
      lastAction: undefined
    }));

    // Deal Hole Cards (2 each)
    activePlayers.forEach(p => {
      if (!p.isFolded) {
        p.hand = [deck.pop()!, deck.pop()!];
        // Hide bot cards
        if (p.type === PlayerType.BOT) {
            p.hand.forEach(c => c.isHidden = true);
        }
      }
    });

    // Blinds
    const sbIndex = (dealerIndex + 1) % activePlayers.length;
    const bbIndex = (dealerIndex + 2) % activePlayers.length;
    
    // Determine first player to act (UTG)
    const utgIndex = (dealerIndex + 3) % activePlayers.length;

    // Apply Blinds
    activePlayers[sbIndex].chips -= smallBlind;
    activePlayers[sbIndex].currentBet = smallBlind;
    activePlayers[sbIndex].lastAction = "SB";

    activePlayers[bbIndex].chips -= bigBlind;
    activePlayers[bbIndex].currentBet = bigBlind;
    activePlayers[bbIndex].lastAction = "BB";

    const pot = smallBlind + bigBlind;
    const currentBet = bigBlind;

    const blindMsg = t('blinds').replace('${sb}', `$${smallBlind}`).replace('${bb}', `$${bigBlind}`);

    const newState = {
      ...state,
      deck,
      players: activePlayers,
      pot,
      currentBet,
      currentPlayerIndex: utgIndex,
      stage: GameStage.PRE_FLOP,
      communityCards: [],
      logs: [...state.logs, blindMsg],
      isProcessing: false
    };

    setGameState(newState);
    processTurn(newState);
  };

  // --- Game Loop Logic ---

  const processTurn = async (currentState: GameState) => {
    const currentPlayer = currentState.players[currentState.currentPlayerIndex];
    
    // Skip if player is folded or all-in
    if (currentPlayer.isFolded || currentPlayer.isAllIn) {
      advanceTurn(currentState);
      return;
    }

    // Update visual active state
    const playersWithActive = currentState.players.map((p, i) => ({
      ...p,
      isActive: i === currentState.currentPlayerIndex
    }));
    setGameState(prev => ({ ...prev, players: playersWithActive }));

    // If Bot, trigger AI
    if (currentPlayer.type === PlayerType.BOT) {
      setGameState(prev => ({ ...prev, isProcessing: true }));
      
      // Small delay for "Thinking"
      setTimeout(async () => {
        const activeCount = currentState.players.filter(p => !p.isFolded).length;
        
        const decision = await getBotDecision(
          currentPlayer,
          currentState.communityCards,
          currentState.stage,
          currentState.pot,
          currentState.currentBet,
          activeCount,
          langRef.current
        );

        handlePlayerAction(currentState, currentPlayer.id, decision.action as ActionType, decision.amount, decision.reasoning);
      }, 1000 + Math.random() * 1000);
    } else {
      // Human turn: Set defaults for UI
      // const amountToCall = currentState.currentBet - currentPlayer.currentBet;
      setUserRaiseAmount(currentState.currentBet + currentState.bigBlind); // Min raise
      setGameState(prev => ({ ...prev, isProcessing: false })); // Enable controls
    }
  };

  const handlePlayerAction = (
    state: GameState, 
    playerId: string, 
    action: ActionType, 
    amount: number = 0,
    reasoning?: string
  ) => {
    let newState = { ...state };
    const playerIndex = newState.players.findIndex(p => p.id === playerId);
    const player = newState.players[playerIndex];
    
    let logMsg = `${player.name}: `;
    const L = TRANSLATIONS[langRef.current]; // Use current language for logging

    // Logic Validation
    const amountToCall = newState.currentBet - player.currentBet;

    switch (action) {
      case ActionType.FOLD:
        player.isFolded = true;
        player.lastAction = L.fold;
        logMsg += L.fold;
        break;

      case ActionType.CHECK:
        if (amountToCall > 0) {
           const cost = Math.min(amountToCall, player.chips);
           player.chips -= cost;
           player.currentBet += cost;
           newState.pot += cost;
           if (player.chips === 0) player.isAllIn = true;
           player.lastAction = L.call;
           logMsg += `${L.call} (Auto)`;
        } else {
           player.lastAction = L.check;
           logMsg += L.check;
        }
        break;

      case ActionType.CALL:
        const callCost = Math.min(amountToCall, player.chips);
        player.chips -= callCost;
        player.currentBet += callCost;
        newState.pot += callCost;
        if (player.chips === 0) player.isAllIn = true;
        player.lastAction = L.call;
        logMsg += `${L.call} $${callCost}`;
        break;

      case ActionType.RAISE:
        // Ensure raise is valid
        const raiseTotal = Math.max(amount, newState.currentBet + newState.bigBlind);
        const actualBet = Math.min(raiseTotal, player.chips + player.currentBet); // Can't bet more than stack + current
        const addedToPot = actualBet - player.currentBet;
        
        player.chips -= addedToPot;
        player.currentBet = actualBet;
        newState.pot += addedToPot;
        newState.currentBet = actualBet; // New high bet
        
        if (player.chips === 0) player.isAllIn = true;
        player.lastAction = `${L.raise} ${actualBet}`;
        logMsg += `${L.raise} $${actualBet}`;
        break;
    }

    if (reasoning && player.type === PlayerType.BOT) {
      // Optionally show reasoning
      // console.log(reasoning);
    }

    newState.logs = [...newState.logs, logMsg];
    newState.players[playerIndex] = player;
    
    setGameState(newState);
    
    // Check if only one player remains
    const activePlayers = newState.players.filter(p => !p.isFolded);
    if (activePlayers.length === 1) {
      endRound(newState, activePlayers);
    } else {
      advanceTurn(newState);
    }
  };

  const advanceTurn = (state: GameState) => {
    // Find next active player
    let nextIndex = (state.currentPlayerIndex + 1) % state.players.length;
    let loopCount = 0;

    const activeNotAllIn = state.players.filter(p => !p.isFolded && !p.isAllIn);
    
    const isSettled = activeNotAllIn.every(p => p.currentBet === state.currentBet) && activeNotAllIn.length > 0;
    
    while ((state.players[nextIndex].isFolded || state.players[nextIndex].isAllIn) && loopCount < state.players.length) {
      nextIndex = (nextIndex + 1) % state.players.length;
      loopCount++;
    }

    const activeMoneyPlayers = state.players.filter(p => !p.isFolded && !p.isAllIn);
    const everyoneMatched = activeMoneyPlayers.every(p => p.currentBet === state.currentBet);
    
    if (everyoneMatched && (state.players[state.currentPlayerIndex].currentBet === state.currentBet || state.players[state.currentPlayerIndex].isFolded)) {
         // Move to next stage
         nextStage(state);
         return;
    }

    // Continue betting round
    const newState = {
        ...state,
        currentPlayerIndex: nextIndex,
        isProcessing: false
    };
    setGameState(newState);
  };

  // Effect to trigger turn processing when index changes
  useEffect(() => {
    if (gameState.stage !== GameStage.GAME_OVER && gameState.stage !== GameStage.SHOWDOWN && !gameState.winners.length) {
        const player = gameState.players[gameState.currentPlayerIndex];
        if (player && player.type === PlayerType.BOT && !player.isFolded && !player.isAllIn && !gameState.isProcessing) {
            processTurn(gameState);
        }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameState.currentPlayerIndex, gameState.stage, gameState.currentBet]);

  const nextStage = (state: GameState) => {
    let nextStage = state.stage;
    let communityCards = [...state.communityCards];
    const deck = [...state.deck];
    let logs = [...state.logs];
    const L = TRANSLATIONS[langRef.current];

    // Reset player bets for new round
    const players = state.players.map(p => ({ ...p, currentBet: 0, lastAction: undefined }));
    
    switch (state.stage) {
      case GameStage.PRE_FLOP:
        nextStage = GameStage.FLOP;
        deck.pop(); // Burn
        communityCards.push(deck.pop()!, deck.pop()!, deck.pop()!);
        logs.push(L.flop);
        break;
      case GameStage.FLOP:
        nextStage = GameStage.TURN;
        deck.pop(); // Burn
        communityCards.push(deck.pop()!);
        logs.push(L.turn);
        break;
      case GameStage.TURN:
        nextStage = GameStage.RIVER;
        deck.pop(); // Burn
        communityCards.push(deck.pop()!);
        logs.push(L.river);
        break;
      case GameStage.RIVER:
        nextStage = GameStage.SHOWDOWN;
        logs.push(L.showdown);
        // Handle Showdown immediately
        setGameState({ ...state, stage: nextStage, players, communityCards, deck, logs, currentBet: 0 });
        setTimeout(() => handleShowdown({ ...state, stage: nextStage, players, communityCards, deck, currentBet: 0 }), 500);
        return;
    }

    // Find first active player left of dealer
    let nextIndex = (state.dealerIndex + 1) % players.length;
    let sanity = 0;
    while (players[nextIndex].isFolded && sanity < players.length) {
        nextIndex = (nextIndex + 1) % players.length;
        sanity++;
    }

    const newState = {
      ...state,
      stage: nextStage,
      deck,
      communityCards,
      players,
      currentPlayerIndex: nextIndex,
      currentBet: 0,
      logs,
      isProcessing: false
    };

    setGameState(newState);
    if (players[nextIndex].type === PlayerType.BOT) {
        // small timeout to allow render
        setTimeout(() => processTurn(newState), 500);
    }
  };

  const handleShowdown = (state: GameState) => {
    const activePlayers = state.players.filter(p => !p.isFolded);
    const L = TRANSLATIONS[langRef.current];
    
    // Reveal cards
    const revealedPlayers = state.players.map(p => {
        if (!p.isFolded) {
            return { 
                ...p, 
                hand: p.hand.map(c => ({ ...c, isHidden: false })) 
            };
        }
        return p;
    });

    const results = activePlayers.map(p => {
        const evaluation = evaluateHand(p.hand, state.communityCards);
        return { playerId: p.id, eval: evaluation, player: p };
    });

    // Sort by score descending
    results.sort((a, b) => b.eval.score - a.eval.score);

    const winnerResult = results[0];
    // Handle ties (simple version: split pot if scores equal)
    const winners = results.filter(r => Math.abs(r.eval.score - winnerResult.eval.score) < 1);
    
    const winAmount = Math.floor(state.pot / winners.length);
    
    const winnerDetails = winners.map(w => ({
        playerId: w.playerId,
        handDescription: w.eval.rankName,
        amount: winAmount
    }));

    // Distribute Chips
    const finalPlayers = revealedPlayers.map(p => {
        const isWinner = winners.find(w => w.playerId === p.id);
        if (isWinner) {
            return { ...p, chips: p.chips + winAmount, isActive: false };
        }
        return { ...p, isActive: false };
    });

    const handName = trHand(winnerResult.eval.rankName);
    const logMsg = winners.length > 1 
        ? `${L.split} ${winners.map(w => w.player.name).join(', ')} ${L.with} ${handName}`
        : `${winnerResult.player.name} ${L.wins} $${state.pot} ${L.with} ${handName}`;

    setGameState({
        ...state,
        players: finalPlayers,
        winners: winnerDetails,
        stage: GameStage.GAME_OVER,
        logs: [...state.logs, logMsg],
        isProcessing: false
    });
  };

  const endRound = (state: GameState, survivors: Player[]) => {
    const L = TRANSLATIONS[langRef.current];
    // Everyone else folded
    const winner = survivors[0];
    const winAmount = state.pot;
    
    const finalPlayers = state.players.map(p => {
        if (p.id === winner.id) {
            return { ...p, chips: p.chips + winAmount, isActive: false };
        }
        return { ...p, isActive: false };
    });

    setGameState({
        ...state,
        players: finalPlayers,
        winners: [{ playerId: winner.id, handDescription: L.oppFolded, amount: winAmount }],
        stage: GameStage.GAME_OVER,
        logs: [...state.logs, `${winner.name} ${L.winsOppFold} $${winAmount}`],
        isProcessing: false
    });
  };

  const nextHand = () => {
      // Rotate dealer
      const nextDealer = (gameState.dealerIndex + 1) % gameState.players.length;
      
      setGameState(prev => ({
          ...prev,
          dealerIndex: nextDealer,
          winners: [],
          communityCards: [],
          pot: 0,
          currentBet: 0,
          stage: GameStage.PRE_FLOP
      }));
      
      const tempState = { ...gameState, dealerIndex: nextDealer };
      startRound(tempState);
  };

  // --- Render Helpers ---

  const currentPlayer = gameState.players.find(p => p.type === PlayerType.HUMAN);
  const isHeroTurn = gameState.players[gameState.currentPlayerIndex]?.id === currentPlayer?.id && !gameState.isProcessing;
  const callAmount = currentPlayer ? gameState.currentBet - currentPlayer.currentBet : 0;

  return (
    <div className="min-h-screen bg-poker-black text-white overflow-hidden font-sans selection:bg-poker-gold selection:text-black">
      {/* Navbar */}
      <nav className="bg-poker-dark border-b border-poker-felt px-6 py-3 flex justify-between items-center shadow-lg z-50 relative">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-poker-gold rounded-full flex items-center justify-center text-black font-bold font-casino text-xl">G</div>
          <h1 className="font-casino text-2xl text-poker-gold tracking-wider">{t('appTitle')}</h1>
        </div>
        <div className="flex items-center gap-4">
            <div className="text-xs text-gray-400 hidden md:block">
                {t('poweredBy')}
            </div>
            <button 
                onClick={() => setLanguage(l => l === 'en' ? 'zh' : 'en')}
                className="px-3 py-1 text-xs font-bold rounded border border-poker-gold/30 hover:bg-white/10 text-poker-gold"
            >
                {language === 'en' ? '中文' : 'English'}
            </button>
        </div>
      </nav>

      {/* Main Game Area */}
      <main className="relative h-[calc(100vh-64px)] flex flex-col items-center justify-center bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-gray-800 via-gray-900 to-black p-4">
        
        {/* Table */}
        <div className="relative w-full max-w-6xl aspect-[16/9] bg-poker-green rounded-[100px] border-[16px] border-[#2a1a10] shadow-[0_0_50px_rgba(0,0,0,0.8)_inset] flex items-center justify-center mb-24 md:mb-0">
           {/* Felt Texture */}
           <div className="absolute inset-0 rounded-[85px] opacity-20 bg-[url('https://www.transparenttextures.com/patterns/felt.png')] pointer-events-none"></div>
           
           {/* Center Logo */}
           <div className="absolute opacity-10 font-casino text-6xl text-black font-bold tracking-widest select-none pointer-events-none">
             TEXAS HOLD'EM
           </div>

           {/* Community Cards */}
           <div className="relative z-10 flex gap-2 md:gap-4 h-24 md:h-32 items-center">
              {gameState.communityCards.map((card, i) => (
                  <div key={i} className="animate-deal" style={{ animationDelay: `${i * 100}ms` }}>
                      <Card card={card} />
                  </div>
              ))}
              {gameState.communityCards.length === 0 && gameState.stage !== GameStage.GAME_OVER && (
                  <div className="text-poker-gold/30 font-bold tracking-widest text-sm">{t('commCards')}</div>
              )}
           </div>

           {/* Pot Display */}
           <div className="absolute top-1/3 flex flex-col items-center">
              <span className="text-poker-gold/80 text-xs font-bold tracking-wider mb-1">{t('pot')}</span>
              <ChipStack amount={gameState.pot} className="scale-125" />
           </div>

           {/* Players */}
           {gameState.players.map((player, idx) => {
             // Position logic (Fixed 4 players for demo)
             // 0: Bottom (Human), 1: Left, 2: Top, 3: Right
             const positions = [
                "bottom-[-40px] left-1/2 transform -translate-x-1/2", // Human
                "left-[-40px] top-1/2 transform -translate-y-1/2",   // Left
                "top-[-40px] left-1/2 transform -translate-x-1/2",    // Top
                "right-[-40px] top-1/2 transform -translate-x-1/2"    // Right
             ];
             
             const isCurrentTurn = gameState.currentPlayerIndex === idx;
             const isWinner = gameState.winners.some(w => w.playerId === player.id);

             return (
               <div key={player.id} className={`absolute ${positions[idx]} flex flex-col items-center transition-all duration-300 ${player.isFolded ? 'opacity-50 grayscale' : ''}`}>
                 
                 {/* Cards (Avatar relative) */}
                 <div className="relative">
                    {/* Dealer Button Position */}
                    {gameState.dealerIndex === idx && (
                        <div className="absolute -top-2 -right-2 z-20">
                            <DealerButton />
                        </div>
                    )}

                    {/* Avatar */}
                    <div className={`
                        w-16 h-16 md:w-20 md:h-20 rounded-full border-4 overflow-hidden shadow-xl bg-gray-800 relative z-10
                        ${isCurrentTurn ? 'border-yellow-400 shadow-[0_0_15px_rgba(250,204,21,0.6)]' : 'border-gray-600'}
                        ${isWinner ? 'ring-4 ring-green-400 ring-offset-2 ring-offset-transparent' : ''}
                    `}>
                        <img src={player.avatarUrl} alt={player.name} className="w-full h-full object-cover" />
                    </div>
                    
                    {/* Hand Cards */}
                    <div className="absolute top-4 -right-12 md:-right-14 flex gap-1 z-0">
                        {player.hand.map((c, i) => (
                             <Card key={i} card={c} small className={`shadow-[-5px_0_10px_rgba(0,0,0,0.3)] ${i===1 ? '-ml-6 md:-ml-8' : ''}`} />
                        ))}
                    </div>

                    {/* Action Bubble */}
                    {player.lastAction && (
                        <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 bg-black/80 text-white text-xs px-2 py-1 rounded whitespace-nowrap z-30 border border-gray-600 animate-bounce">
                            {player.lastAction}
                        </div>
                    )}
                 </div>

                 {/* Info Plate */}
                 <div className="bg-gray-900/90 backdrop-blur border border-gray-600 rounded-lg px-3 py-1 mt-2 text-center min-w-[100px] shadow-lg z-20">
                    <div className="text-xs font-bold text-gray-200 truncate max-w-[80px] mx-auto">{player.name}</div>
                    <div className="flex justify-center mt-1">
                        <ChipStack amount={player.chips} />
                    </div>
                 </div>
               </div>
             );
           })}
        </div>

        {/* Game Log */}
        <GameLog logs={gameState.logs} />

        {/* User Controls */}
        <div className="fixed bottom-0 left-0 w-full bg-gradient-to-t from-black to-transparent pt-12 pb-6 px-4 flex justify-center items-end z-40 pointer-events-none">
            {gameState.stage === GameStage.GAME_OVER ? (
                 <div className="pointer-events-auto text-center animate-fade-in">
                     <div className="text-2xl font-bold text-poker-gold mb-4 drop-shadow-md">
                        {gameState.winners.length > 0 ? gameState.logs[gameState.logs.length-1] : t('gameOver')}
                     </div>
                     <button 
                        onClick={nextHand}
                        className="bg-poker-gold text-black font-bold py-3 px-8 rounded-full hover:bg-yellow-400 hover:scale-105 transition shadow-[0_0_20px_rgba(212,175,55,0.5)]"
                     >
                        {t('nextHand')}
                     </button>
                 </div>
            ) : (
                <div className={`
                    flex gap-3 pointer-events-auto bg-black/80 backdrop-blur-md p-4 rounded-2xl border border-white/10 shadow-2xl transition-all duration-300
                    ${isHeroTurn ? 'opacity-100 translate-y-0' : 'opacity-50 translate-y-10 grayscale'}
                `}>
                    {/* Fold */}
                    <button 
                        disabled={!isHeroTurn}
                        onClick={() => handlePlayerAction(gameState, 'player-1', ActionType.FOLD)}
                        className="bg-red-900/80 hover:bg-red-700 text-red-100 font-bold py-2 px-6 rounded-lg border border-red-600/50 disabled:cursor-not-allowed"
                    >
                        {t('btnFold')}
                    </button>

                    {/* Check/Call */}
                    <button 
                        disabled={!isHeroTurn}
                        onClick={() => handlePlayerAction(gameState, 'player-1', callAmount > 0 ? ActionType.CALL : ActionType.CHECK)}
                        className="bg-blue-900/80 hover:bg-blue-700 text-blue-100 font-bold py-2 px-6 rounded-lg border border-blue-600/50 disabled:cursor-not-allowed min-w-[100px]"
                    >
                        {callAmount > 0 ? `${t('btnCall')} $${callAmount}` : t('btnCheck')}
                    </button>

                    {/* Raise Group */}
                    <div className="flex flex-col gap-1 items-center bg-gray-800/50 p-2 rounded-lg border border-white/5">
                         <input 
                            type="range" 
                            min={gameState.currentBet + gameState.bigBlind} 
                            max={currentPlayer?.chips ? currentPlayer.chips + currentPlayer.currentBet : 0}
                            step={50}
                            value={userRaiseAmount}
                            onChange={(e) => setUserRaiseAmount(parseInt(e.target.value))}
                            disabled={!isHeroTurn}
                            className="w-32 accent-poker-gold cursor-pointer"
                         />
                         <button 
                            disabled={!isHeroTurn}
                            onClick={() => handlePlayerAction(gameState, 'player-1', ActionType.RAISE, userRaiseAmount)}
                            className="bg-poker-gold hover:bg-yellow-400 text-black font-bold py-1 px-6 rounded-md w-full disabled:opacity-50 whitespace-nowrap"
                         >
                            {t('btnRaise')} ${userRaiseAmount}
                         </button>
                    </div>
                </div>
            )}
        </div>

        {/* Loading Indicator */}
        {gameState.isProcessing && gameState.stage !== GameStage.GAME_OVER && (
             <div className="absolute top-24 text-poker-gold font-mono text-xs animate-pulse">
                 {t('thinking')}
             </div>
        )}

        {/* Start Screen Overlay */}
        {gameState.players.length === 0 && (
            <div className="absolute inset-0 bg-black/90 z-50 flex flex-col items-center justify-center text-center p-8">
                <h1 className="text-6xl font-casino text-poker-gold mb-4 animate-pulse-slow">GEMINI POKER</h1>
                <p className="text-gray-300 mb-8 max-w-md">
                    {t('desc')}
                    <br/><br/>
                    <span className="text-sm text-gray-500">{t('note')}</span>
                </p>
                <button 
                    onClick={initializeGame}
                    className="group relative px-8 py-4 bg-poker-gold text-black font-bold text-xl rounded-full overflow-hidden shadow-[0_0_30px_rgba(212,175,55,0.4)] transition-all hover:scale-105 hover:shadow-[0_0_50px_rgba(212,175,55,0.6)]"
                >
                    <span className="relative z-10">{t('sitDown')}</span>
                    <div className="absolute inset-0 bg-white/30 translate-y-full group-hover:translate-y-0 transition-transform duration-300"></div>
                </button>
            </div>
        )}
      </main>
    </div>
  );
};

export default App;