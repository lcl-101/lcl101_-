import React from 'react';
import { Card as CardType, Suit } from '../types';

interface CardProps {
  card: CardType;
  className?: string;
  small?: boolean;
}

const Card: React.FC<CardProps> = ({ card, className = "", small = false }) => {
  if (card.isHidden) {
    return (
      <div 
        className={`
          relative bg-blue-900 border-2 border-white rounded-lg shadow-md 
          flex items-center justify-center overflow-hidden
          ${small ? 'w-10 h-14' : 'w-16 h-24 md:w-20 md:h-28'}
          ${className}
        `}
      >
        <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/diagmonds-light.png')] opacity-30"></div>
        <div className="w-full h-full bg-gradient-to-br from-blue-800 to-blue-950 pattern-grid-lg"></div>
      </div>
    );
  }

  const isRed = card.suit === Suit.HEARTS || card.suit === Suit.DIAMONDS;
  const textColor = isRed ? 'text-red-600' : 'text-black';

  return (
    <div 
      className={`
        bg-white rounded-lg shadow-xl border border-gray-300 flex flex-col items-center justify-between p-1
        transition-transform hover:-translate-y-1
        ${small ? 'w-10 h-14 text-xs' : 'w-16 h-24 md:w-20 md:h-28 text-lg md:text-xl'} 
        ${className}
      `}
    >
      {/* Top Left */}
      <div className={`self-start leading-none pl-1 ${textColor} font-bold`}>
        <div>{card.rank}</div>
        <div className={small ? 'text-xs' : 'text-lg'}>{card.suit}</div>
      </div>
      
      {/* Center */}
      <div className={`absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 ${textColor} ${small ? 'text-xl' : 'text-4xl'}`}>
        {card.suit}
      </div>

      {/* Bottom Right (Inverted) */}
      <div className={`self-end leading-none pr-1 ${textColor} font-bold transform rotate-180`}>
        <div>{card.rank}</div>
        <div className={small ? 'text-xs' : 'text-lg'}>{card.suit}</div>
      </div>
    </div>
  );
};

export default Card;