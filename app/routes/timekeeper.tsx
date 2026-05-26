import { useState, useEffect } from "react";
import { Link } from "react-router";

// Definicje typów zsynchronizowane z db.json
type Athlete = { id: string; name: string; club: string; [key: string]: any };
type Session = {
  timerRunning: boolean;
  timerEndsAt: string | null;
  timerSeconds: number;
  [key: string]: any;
};

export default function Timekeeper() {
  const [session, setSession] = useState<Session | null>(null);
  const [athlete, setAthlete] = useState<Athlete | null>(null);
  const [displaySeconds, setDisplaySeconds] = useState(60);

  // Pobieranie danych bezpośrednio z json-server
  const fetchData = async () => {
    try {
      const [resSession, resComp, resAthletes] = await Promise.all([
        fetch("http://localhost:3001/session"),
        fetch("http://localhost:3001/competition"),
        fetch("http://localhost:3001/athletes")
      ]);

      if (!resSession.ok || !resComp.ok || !resAthletes.ok) return;

      const s: Session = await resSession.json();
      const comp = await resComp.json();
      const allAthletes: Athlete[] = await resAthletes.json();

      setSession(prev => {
        if (prev?.timerRunning && s.timerRunning) return prev;
        return s;
      });

      if (comp.currentAthleteId) {
        setAthlete(allAthletes.find(a => a.id === comp.currentAthleteId) || null);
      } else {
        setAthlete(null);
      }
    } catch (e) {
      console.error("Błąd pobierania danych przez Timekeeper:", e);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 2000); // Częstsza synchronizacja stanu
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!session?.timerRunning || !session?.timerEndsAt) {
      setDisplaySeconds(session?.timerSeconds || 60);
      return;
    }

    const timer = setInterval(() => {
      const now = Date.now();
      const ends = new Date(session.timerEndsAt!).getTime();
      const diff = Math.max(0, Math.ceil((ends - now) / 1000));
      setDisplaySeconds(diff);

      if (diff <= 0) {
        clearInterval(timer);
        // Automatyczny stop po upływie czasu
        fetch("http://localhost:3001/session", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ timerRunning: false, timerEndsAt: null, timerSeconds: 0 })
        }).then(() => fetchData());
      }
    }, 100);

    return () => clearInterval(timer);
  }, [session?.timerRunning, session?.timerEndsAt]);

  const handleStart = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (!session) return;
    const endsAt = new Date(Date.now() + displaySeconds * 1000).toISOString();
    try {
      await fetch("http://localhost:3001/session", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ timerRunning: true, timerEndsAt: endsAt })
      });
      await fetchData();
    } catch (err) { console.error(err); }
  };

  const handleStop = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (!session) return;
    try {
      await fetch("http://localhost:3001/session", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ timerRunning: false, timerEndsAt: null, timerSeconds: displaySeconds })
      });
      await fetchData();
    } catch (err) { console.error(err); }
  };

  const setManualTime = async (sec: number, e: React.MouseEvent) => {
    e.preventDefault();
    if (!session) return;
    try {
      await fetch("http://localhost:3001/session", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ timerRunning: false, timerEndsAt: null, timerSeconds: sec })
      });
      setDisplaySeconds(sec);
      await fetchData();
    } catch (err) { console.error(err); }
  };

  const isUrgent = displaySeconds <= 10 && displaySeconds > 0;

  return (
    <div className={`min-h-screen bg-black text-white flex flex-col p-8 italic uppercase font-sans transition-colors duration-500 select-none ${isUrgent ? 'bg-red-950' : ''}`}>
      <div className="flex justify-between items-start mb-12 not-italic">
        <div>
          <h1 className="text-2xl font-[1000] tracking-tighter leading-none italic uppercase text-white">Timekeeper Panel</h1>
          <p className="text-xs font-black text-amber-500 tracking-[0.3em] mt-1 uppercase">Stork System v2</p>
        </div>
        
        {/* POPRAWIONY LINK: Teraz wraca do wyboru ról, zamiast resetować konfigurację */}
        <Link 
          to="/select-role" 
          className="text-white/40 hover:text-white font-black text-xs border border-white/10 px-6 py-3 rounded-xl transition-all hover:bg-white/5 cursor-pointer uppercase tracking-wider"
        >
          &larr; Wyjście
        </Link>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center gap-12">
        <div className="text-center">
          <p className="text-xl font-black text-white/40 mb-2 tracking-widest">{athlete?.club || "OCZEKIWANIE..."}</p>
          <h2 className="text-7xl font-[1000] tracking-tighter leading-none text-white">{athlete?.name || "---"}</h2>
        </div>

        <div className={`text-[25vw] font-[1000] leading-none tabular-nums tracking-tighter transition-colors duration-300 ${isUrgent ? 'text-red-500 animate-pulse' : 'text-amber-400'}`}>
          {Math.floor(displaySeconds / 60)}:{(displaySeconds % 60).toString().padStart(2, '0')}
        </div>

        <div className="w-full max-w-4xl grid grid-cols-12 gap-6 mt-8 not-italic">
          <div className="col-span-8 flex gap-4">
            <button 
              onClick={session?.timerRunning ? handleStop : handleStart} 
              className={`flex-1 rounded-[2rem] text-4xl font-[1000] py-8 shadow-2xl transition-all cursor-pointer active:scale-95 ${
                session?.timerRunning ? 'bg-red-600 hover:bg-red-500 text-white' : 'bg-emerald-600 hover:bg-emerald-500 text-white'
              }`}
            >
              {session?.timerRunning ? "STOP" : "START"}
            </button>
          </div>
          <div className="col-span-4 grid grid-cols-2 gap-4">
             <button onClick={(e) => setManualTime(60, e)} className="bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl font-black text-xl cursor-pointer transition-colors text-white">1:00</button>
             <button onClick={(e) => setManualTime(120, e)} className="bg-white/5 hover:bg-white/10 border border-white/10 rounded-2xl font-black text-xl cursor-pointer transition-colors text-white">2:00</button>
             <button onClick={(e) => setManualTime(displaySeconds + 1, e)} className="bg-zinc-900 hover:bg-zinc-800 border border-white/5 rounded-2xl font-black text-2xl cursor-pointer transition-colors text-amber-500">+</button>
             <button onClick={(e) => setManualTime(Math.max(0, displaySeconds - 1), e)} className="bg-zinc-900 hover:bg-zinc-800 border border-white/5 rounded-2xl font-black text-2xl cursor-pointer transition-colors text-amber-500">-</button>
          </div>
        </div>
      </div>
    </div>
  );
}