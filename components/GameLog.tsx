import React, { useEffect, useRef } from 'react';

interface GameLogProps {
  logs: string[];
}

const GameLog: React.FC<GameLogProps> = ({ logs }) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs]);

  return (
    <div className="absolute bottom-24 left-4 w-64 h-48 bg-black/60 rounded-lg backdrop-blur-sm border border-poker-gold/30 hidden lg:block overflow-hidden z-10">
      <div className="bg-poker-black/80 px-3 py-1 text-xs text-poker-gold font-bold border-b border-poker-gold/30">
        GAME LOG
      </div>
      <div ref={scrollRef} className="h-full p-2 overflow-y-auto text-xs text-gray-300 space-y-1 pb-8">
        {logs.map((log, idx) => (
          <div key={idx} className="border-b border-gray-700/50 pb-1 last:border-0">
            <span className="text-poker-gold opacity-70 mr-1">[{idx + 1}]</span>
            {log}
          </div>
        ))}
      </div>
    </div>
  );
};

export default GameLog;