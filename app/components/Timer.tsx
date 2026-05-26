import { useState, useEffect } from "react";

interface TimerProps {
  timerEndsAt: string | null;
  timerSeconds: number;
  isRunning: boolean;
  onFinish?: () => void;
}

export function Timer({ timerEndsAt, timerSeconds, isRunning, onFinish }: TimerProps) {
  const [displaySeconds, setDisplaySeconds] = useState(timerSeconds);

  useEffect(() => {
    if (isRunning && timerEndsAt) {
      const timer = setInterval(() => {
        const now = Date.now();
        const ends = new Date(timerEndsAt).getTime();
        const diff = Math.max(0, Math.ceil((ends - now) / 1000));
        
        setDisplaySeconds(diff);

        if (diff <= 0) {
          clearInterval(timer);
          if (onFinish) onFinish();
        }
      }, 100);
      return () => clearInterval(timer);
    } else {
      setDisplaySeconds(timerSeconds);
    }
  }, [isRunning, timerEndsAt, timerSeconds]);

  const isUrgent = displaySeconds <= 10 && displaySeconds > 0;

  return (
    <div className={`tabular-nums transition-colors ${isUrgent ? 'text-red-500 animate-pulse' : ''}`}>
      {Math.floor(displaySeconds / 60)}:{(displaySeconds % 60).toString().padStart(2, '0')}
    </div>
  );
}