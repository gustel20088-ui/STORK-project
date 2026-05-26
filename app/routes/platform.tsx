// app/routes/platform.tsx
import { useState, useEffect, useRef } from "react";
import { getSession, getCompetition, getAthletes, type Athlete, type Session, type Competition } from "../api";
import Barbell from "../components/Barbell";
import { Timer } from "../components/Timer";

type ViewMode = "menu" | "podium" | "timer";

export default function Platform() {
  const [viewMode, setViewMode] = useState<ViewMode>("menu");
  const [session, setSession] = useState<Session | null>(null);
  const [currentAthlete, setCurrentAthlete] = useState<Athlete | null>(null);
  const [competition, setCompetition] = useState<Competition | null>(null);
  
  const hasDownBuzzed = useRef(false);
  const hasEndBuzzed = useRef(false);

  useEffect(() => {
    if (viewMode === "menu") return;

    const syncData = async () => {
      try {
        const [s, c, athletes] = await Promise.all([
          getSession(),
          getCompetition(),
          getAthletes()
        ]);

        setSession(s || null);
        setCompetition(c || null);

        if (c?.currentAthleteId && athletes) {
          const athlete = athletes.find(a => String(a.id) === String(c.currentAthleteId));
          setCurrentAthlete(athlete || null);
        } else {
          setCurrentAthlete(null);
        }

        const anyVote = s && (s.judgeLight1 !== null || s.judgeLight2 !== null || s.judgeLight3 !== null);
        
        if (anyVote && !hasDownBuzzed.current) {
          const audio = new Audio("/sounds/down-signal.mp3");
          audio.play().catch(e => console.log("Audio blocked:", e));
          hasDownBuzzed.current = true;
        }

        if (s && s.judgeLight1 === null && s.judgeLight2 === null && s.judgeLight3 === null) {
          hasDownBuzzed.current = false;
        }

        if (s?.timerRunning && s?.timerEndsAt) {
          const now = Date.now();
          const ends = new Date(s.timerEndsAt).getTime();
          const diff = Math.max(0, Math.ceil((ends - now) / 1000));
          
          if (diff === 0 && !hasEndBuzzed.current) {
            const audio = new Audio("/sounds/buzzer.mp3");
            audio.play().catch(e => console.log("Audio blocked:", e));
            hasEndBuzzed.current = true;
          }
        } else {
          hasEndBuzzed.current = false;
        }

      } catch (err) {
        console.error("Sync error:", err);
      }
    };

    const interval = setInterval(syncData, viewMode === "timer" ? 250 : 300);
    return () => clearInterval(interval);
  }, [viewMode]);

  if (viewMode === "menu") {
    return (
      <div className="h-screen w-full bg-zinc-950 text-white flex flex-col items-center justify-center font-sans uppercase italic p-8">
        <h1 className="text-[5vh] font-[1000] tracking-tighter mb-[6vh] text-zinc-400">
          Wybierz tryb ekranu pomostu
        </h1>
        <div className="flex gap-[4vw] w-full max-w-5xl h-[40vh]">
          <button 
            onClick={() => setViewMode("podium")}
            className="flex-1 bg-zinc-900 border-2 border-zinc-800 hover:border-cyan-500 rounded-[2vw] flex flex-col items-center justify-center gap-4 transition-all group p-6 text-center"
          >
            <span className="text-[8vh] group-hover:scale-110 transition-transform">📊</span>
            <div>
              <h2 className="text-[3.5vh] font-[1000] tracking-tight leading-none text-white">PODIUM</h2>
              <p className="text-[1.8vh] font-light text-zinc-500 lowercase not-italic tracking-normal mt-2">
                Pełny podgląd dla kibiców: zawodnik, ciężar, gryf, zegar i werdykt.
              </p>
            </div>
          </button>
          <button 
            onClick={() => setViewMode("timer")}
            className="flex-1 bg-zinc-900 border-2 border-zinc-800 hover:border-amber-500 rounded-[2vw] flex flex-col items-center justify-center gap-4 transition-all group p-6 text-center"
          >
            <span className="text-[8vh] group-hover:scale-110 transition-transform">⏱️</span>
            <div>
              <h2 className="text-[3.5vh] font-[1000] tracking-tight leading-none text-white">ZEGAR POMOSTU</h2>
              <p className="text-[1.8vh] font-light text-zinc-500 lowercase not-italic tracking-normal mt-2">
                Minimalistyczny tryb dla zawodnika: wielki czas, sygnał DOWN oraz werdykt.
              </p>
            </div>
          </button>
        </div>
      </div>
    );
  }

  if (!session || !competition) return <div className="bg-black h-screen" />;

  const votes = [session?.judgeLight1 ?? null, session?.judgeLight2 ?? null, session?.judgeLight3 ?? null];
  const allVoted = votes.every((v) => v === "white" || v === "red");
  const whiteVotes = votes.filter((v) => v === "white").length;
  const isGoodLift = whiteVotes >= 2;
  const showDownSignal = !allVoted && votes.some(v => v !== null);

  const getCurrentWeight = (): number => {
    if (!currentAthlete || !competition) return 0;
    const phase = competition.currentAttempt;
    const num = Number(competition.currentAttemptNumber);
    let weight;
    if (phase === "snatch") {
      weight = num === 1 ? currentAthlete.snatch1 : num === 2 ? currentAthlete.snatch2 : currentAthlete.snatch3;
    } else {
      weight = num === 1 ? currentAthlete.cj1 : num === 2 ? currentAthlete.cj2 : currentAthlete.cj3;
    }
    return Math.abs(Number(weight)) || 0;
  };

  const currentWeight = getCurrentWeight();
  const barKg = ((currentAthlete as any)?.gender === "women" || (competition as any)?.groupName?.toLowerCase().includes("kobiet")) ? 15 : 20;

  const renderGreenDownSignal = (iconSizeClass: string, textSizeClass: string) => (
    <div className="flex flex-col items-center justify-center text-green-500 font-sans uppercase italic">
      <div className="text-green-500 mb-2">
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={3.5} stroke="currentColor" className={iconSizeClass}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 13.5 12 21m0 0-7.5-7.5M12 21V3" />
        </svg>
      </div>
      <h1 className={`${textSizeClass} font-[1000] tracking-tight text-center leading-none`}>OPUŚĆ / DOWN</h1>
    </div>
  );

  if (viewMode === "timer") {
    if (allVoted) {
      return (
        <div className="h-screen w-full bg-zinc-950 text-white flex flex-col items-center justify-center font-sans italic uppercase p-12">
          <div className={`w-full max-w-7xl py-[4vh] text-center rounded-2xl font-[1000] tracking-tighter text-[16vh] leading-none mb-[8vh] shadow-2xl ${isGoodLift ? "bg-green-600 text-white shadow-green-900/40 border border-green-500" : "bg-red-600 text-white shadow-red-900/40 border border-red-500"}`}>
            {isGoodLift ? "ZALICZONE" : "SPALONE"}
          </div>
          <div className="flex gap-[6vw]">
            {votes.map((v, i) => (
              <div key={i} className={`w-[18vh] h-[18vh] rounded-full border-[0.6vh] border-zinc-900 shadow-[0_0_50px_rgba(0,0,0,0.8)] transition-all duration-300 ${v === "white" ? "bg-white shadow-[0_0_40px_rgba(255,255,255,0.7)]" : "bg-red-600 shadow-[0_0_40px_rgba(220,38,38,0.7)]"}`} />
            ))}
          </div>
        </div>
      );
    }
    if (showDownSignal) {
      return <div className="h-screen w-full bg-black flex items-center justify-center">{renderGreenDownSignal("w-[40vh] h-[40vh]", "text-[12vh]")}</div>;
    }
    return (
      <div className="h-screen w-full bg-black flex items-center justify-center font-sans font-[1000] overflow-hidden select-none">
        <div className="text-[55vh] font-mono leading-none tracking-tighter text-yellow-400">
          <Timer timerEndsAt={session.timerEndsAt} timerSeconds={session.timerSeconds} isRunning={session.timerRunning} />
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-full bg-black text-white flex font-sans italic overflow-hidden uppercase">
      <div className="w-[38%] h-full relative flex flex-col border-r-4 border-zinc-900 bg-zinc-950">
        {currentAthlete?.imageUrl && (
          <div className="absolute inset-0 z-0">
            <img src={currentAthlete.imageUrl} className="w-full h-full object-cover opacity-45 grayscale" alt="" />
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent" />
          </div>
        )}
        <div className="relative mt-auto p-[6%] z-10 w-full">
          {currentAthlete ? (
            <div className="w-full flex flex-col gap-[1vh]">
              <div className="flex items-center justify-between mb-[2vh]">
                <span className="bg-red-600 px-[1.5vw] py-[0.5vh] text-[2.5vw] font-[1000] not-italic tracking-tighter shadow-2xl">{currentAthlete.lotNumber || "—"}</span>
                <span className="text-[1.8vw] font-mono text-white/40 font-black italic">BW: {currentAthlete.bodyweight || "—"}KG / GRYF: {barKg}KG</span>
              </div>
              <h2 className="font-[1000] tracking-tighter leading-[0.8] uppercase drop-shadow-2xl text-white" style={{ fontSize: 'clamp(3rem, 7.5vw, 15rem)' }}>
                {currentAthlete.name?.split(' ').slice(-1)[0] || "---"}
              </h2>
              <p className="font-light opacity-80 tracking-tight drop-shadow-lg" style={{ fontSize: 'clamp(1.5rem, 3.2vw, 6rem)' }}>
                {currentAthlete.name?.split(' ').slice(0, -1).join(' ') || "---"}
              </p>
              <div className="mt-[3vh] border-l-[0.5vw] border-blue-600 pl-[1.5vw]">
                <p className="font-black text-blue-500 tracking-[0.2em] uppercase truncate" style={{ fontSize: 'clamp(0.8rem, 1.1vw, 2rem)' }}>
                  {currentAthlete.club || "BRAK KLUBU"}
                </p>
              </div>
            </div>
          ) : (
            <div className="opacity-10 text-[5vw] font-black italic">CZEKANIE...</div>
          )}
        </div>
      </div>

      <div className="w-[62%] h-full flex flex-col bg-zinc-950/50">
        {!allVoted ? (
          <div className="h-full flex flex-col">
            <div className="h-[20%] border-b border-white/5 flex items-center justify-between px-16 bg-black/20">
              <span className="text-[1.2vw] font-black text-white/10 tracking-[0.3em]">PODEJŚCIE</span>
              <span className="text-[7vh] font-[1000] tracking-tighter">{competition.currentAttempt === "snatch" ? "RWANIE" : "PODRZUT"} #{competition.currentAttemptNumber}</span>
            </div>
            <div className="h-[35%] border-b border-white/5 flex items-center justify-between px-16">
              <span className="text-[1.2vw] font-black text-white/10 tracking-[0.3em]">CIĘŻAR</span>
              <div className="flex items-baseline gap-[1vw] text-cyan-400">
                <span className="text-[22vh] font-[1000] leading-none drop-shadow-[0_0_50px_rgba(34,211,238,0.3)]">{currentWeight || "0"}</span>
                <span className="text-[5vh] font-black opacity-30 text-white">KG</span>
              </div>
            </div>
            <div className="h-[20%] border-b border-white/5 flex items-center px-8 bg-black/30">
              <div className="w-full">
                {/* --- KLUCZOWE: Dodanie key={`...`} wymusza całkowite przerysowanie komponentu przy zmianie danych --- */}
                <Barbell key={`${currentWeight}-${barKg}`} weightKg={currentWeight} barKg={barKg} />
              </div>
            </div>
            <div className="h-[25%] flex items-center justify-between px-16 bg-black/20">
              <span className="text-[1.2vw] font-black text-white/10 tracking-[0.3em]">{showDownSignal ? "STATUS" : "ZEGAR"}</span>
              <div className="flex items-center justify-center min-w-[200px]">
                {showDownSignal ? renderGreenDownSignal("w-[10vh] h-[10vh]", "text-[4.5vh]") : (
                  <div className="text-[13vh] font-[1000] leading-none tracking-tighter text-yellow-400">
                    <Timer timerEndsAt={session.timerEndsAt} timerSeconds={session.timerSeconds} isRunning={session.timerRunning} />
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="h-full w-full bg-zinc-950 flex flex-col p-12 transition-all duration-300">
            <div className="flex-[2.5] flex items-center justify-center gap-[5vw] px-[3vw]">
              {votes.map((v, i) => (
                <div key={i} className={`flex-1 aspect-square max-h-[28vh] rounded-full border-[0.8vh] border-black/40 shadow-[0_15px_40px_rgba(0,0,0,0.6)] transition-all duration-500 ${v === 'white' ? 'bg-white shadow-[0_0_50px_rgba(255,255,255,0.6)]' : 'bg-red-600 shadow-[0_0_50px_rgba(220,38,38,0.6)]'}`} />
              ))}
            </div>
            <div className={`flex-1 flex items-center justify-center rounded-2xl font-[1000] text-[10vh] tracking-tight uppercase shadow-2xl border ${isGoodLift ? 'bg-green-600 text-white shadow-green-900/30 border-green-500' : 'bg-red-600 text-white shadow-red-900/30 border-red-500'}`}>
              {isGoodLift ? "PODEJŚCIE ZALICZONE" : "PODEJŚCIE SPALONE"}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}