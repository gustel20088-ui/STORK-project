import { useState, useEffect, useRef, useMemo } from "react";
import { 
  getCompetition, 
  getSession, 
  updateCompetition, 
  updateSession, 
  getAthletes, 
  updateAthlete, 
  type Competition, 
  type Session 
} from "../api";

export default function TimerControl() {
  const [session, setSession] = useState<Session>({ 
    id: "session", 
    timerRunning: false, 
    timerSeconds: 60, 
    timerEndsAt: null,
    judgeLight1: null,
    judgeLight2: null,
    judgeLight3: null,
    decision: null,
    juryOverride: null,
    status: "PREPARATION"
  });
  
  const [competition, setCompetition] = useState<Competition>({ 
    id: "competition",
    name: "",
    date: "",
    location: "",
    category: "",
    groups: "A",
    phase: "setup",
    currentAthleteId: null,
    lastAthleteId: null,
    currentAttempt: "snatch",
    currentAttemptNumber: 1,
    groupName: "A"
  });
  
  const [targetTime, setTargetTime] = useState<string>(""); 
  const [connected, setConnected] = useState<boolean>(false);
  const [displaySeconds, setDisplaySeconds] = useState<number>(60);
  
  const isSyncing = useRef(false);

  const groupsList = useMemo(() => {
    return competition?.groups ? competition.groups.split(',').map(g => g.trim()) : ["A"];
  }, [competition?.groups]);

  const namesMapping = useMemo(() => competition?.groupNames || {}, [competition?.groupNames]);

  const fetchData = async () => {
    if (isSyncing.current) return;
    try {
      const [compData, sessData] = await Promise.all([getCompetition(), getSession()]);
      setCompetition(compData);
      setSession(sessData);
      setConnected(true);
      if (compData.groupStartTime && !targetTime) {
        setTargetTime(compData.groupStartTime);
      }
    } catch (err) { 
      console.error("Błąd synchronizacji:", err); 
      setConnected(false); 
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (session.timerRunning && session.timerEndsAt) {
      const timer = setInterval(() => {
        const diff = Math.max(0, Math.ceil((new Date(session.timerEndsAt!).getTime() - Date.now()) / 1000));
        setDisplaySeconds(diff);
      }, 500);
      return () => clearInterval(timer);
    } else {
      setDisplaySeconds(session.timerSeconds);
    }
  }, [session.timerRunning, session.timerEndsAt, session.timerSeconds]);

  const executeDataUpdate = async (sessionFields: Partial<Session>, competitionFields: Partial<Competition>) => {
    isSyncing.current = true;
    
    // Optymistyczna aktualizacja UI
    if (Object.keys(sessionFields).length > 0) setSession((prev: Session) => ({ ...prev, ...sessionFields }));
    if (Object.keys(competitionFields).length > 0) setCompetition((prev: Competition) => ({ ...prev, ...competitionFields }));

    try {
      await Promise.all([
        Object.keys(sessionFields).length > 0 ? updateSession(sessionFields) : null,
        Object.keys(competitionFields).length > 0 ? updateCompetition(competitionFields) : null,
      ]);
    } catch (err) { console.error("Błąd zapisu:", err); } 
    finally {
      setTimeout(() => { isSyncing.current = false; }, 300);
    }
  };

  const toggleTimer = (e: React.MouseEvent) => {
    e.preventDefault();
    const nextRunningState = !session.timerRunning;
    const sessionFields: Partial<Session> = { timerRunning: nextRunningState };
    if (nextRunningState === true) {
      sessionFields.timerEndsAt = new Date(Date.now() + displaySeconds * 1000).toISOString();
      sessionFields.status = "CLOCK_RUNNING";
    } else {
      sessionFields.timerSeconds = displaySeconds;
      sessionFields.timerEndsAt = null;
      sessionFields.status = "PAUSED";
    }
    executeDataUpdate(sessionFields, {});
  };

  const setBreakTime = (minutes: number) => {
    const seconds = minutes * 60;
    const endsAt = new Date(Date.now() + seconds * 1000).toISOString();
    executeDataUpdate(
      { timerSeconds: seconds, timerRunning: true, timerEndsAt: endsAt, status: "CLOCK_RUNNING" }, 
      { isTechnicalBreak: true, breakDurationMinutes: minutes, groupStartTime: null }
    );
  };

  const handlePhaseChange = async (e: React.MouseEvent, targetPhase: "snatch" | "cj" | "finished") => {
    e.preventDefault();
    isSyncing.current = true;
    try {
      const athletesList = await getAthletes();
      for (const ath of athletesList) {
        const updateData: any = {};
        if (targetPhase === "snatch") { updateData.snatch1 = 0; updateData.snatch2 = null; updateData.snatch3 = null; }
        else if (targetPhase === "cj") { updateData.cj1 = 0; updateData.cj2 = null; updateData.cj3 = null; }
        if (Object.keys(updateData).length > 0) {
          await updateAthlete(ath.id, updateData);
        }
      }
    } catch (e) { console.error("Błąd resetu zawodników:", e); }
    
    isSyncing.current = false;
    
    if (targetPhase === "snatch") executeDataUpdate({ timerSeconds: 60, timerRunning: false, timerEndsAt: null, status: "PREPARATION" }, { currentAttempt: "snatch", currentAttemptNumber: 1, phase: "competition", isTechnicalBreak: false, groupStartTime: null });
    else if (targetPhase === "cj") {
      const seconds = 900; const endsAt = new Date(Date.now() + seconds * 1000).toISOString();
      executeDataUpdate({ timerSeconds: seconds, timerRunning: true, timerEndsAt: endsAt, status: "CLOCK_RUNNING" }, { currentAttempt: "cj", currentAttemptNumber: 1, phase: "competition", isTechnicalBreak: true, breakDurationMinutes: 15, groupStartTime: null });
    } else if (targetPhase === "finished") executeDataUpdate({ timerRunning: false, timerEndsAt: null, timerSeconds: 0, status: "PAUSED" }, { phase: "finished", isTechnicalBreak: false, groupStartTime: null });
  };

  const handleGroupChange = (e: React.MouseEvent, newGroup: string) => { e.preventDefault(); executeDataUpdate({}, { groupName: newGroup }); };

  const handleSetGroupSchedule = (e: React.MouseEvent) => {
    e.preventDefault();
    if (!targetTime) return;
    const [hours, minutes] = targetTime.split(":").map(Number);
    const scheduledDate = new Date();
    scheduledDate.setHours(hours, minutes, 0, 0);
    if (scheduledDate.getTime() < Date.now()) scheduledDate.setDate(scheduledDate.getDate() + 1);
    const diffSeconds = Math.max(0, Math.ceil((scheduledDate.getTime() - Date.now()) / 1000));
    executeDataUpdate({ timerSeconds: diffSeconds, timerRunning: true, timerEndsAt: scheduledDate.toISOString(), status: "CLOCK_RUNNING" }, { groupStartTime: targetTime, isTechnicalBreak: false });
  };

  const handleCancelGroupSchedule = () => { setTargetTime(""); executeDataUpdate({ timerSeconds: 60, timerRunning: false, timerEndsAt: null, status: "PREPARATION" }, { groupStartTime: null }); };
  const formatTime = (totalSeconds: number) => { const mins = Math.floor(totalSeconds / 60); const secs = totalSeconds % 60; return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`; };

  return (
    <div className="min-h-screen bg-zinc-900 text-zinc-100 p-6 font-sans select-none uppercase italic tracking-wide">
      {/* ... (Reszta Twojego JSX pozostaje taka sama, pamiętaj o użyciu zmiennych z API) ... */}
      <div className="bg-zinc-950 p-5 rounded-xl border border-white/10 mb-6 flex justify-between items-center not-italic">
        <div>
          <h1 className="text-sm font-black text-zinc-500 tracking-widest uppercase">Stork System Module</h1>
          <p className="text-2xl font-black text-red-500 tracking-tight">STANOWISKO OPERATORA CZASU / TIMER CONTROL</p>
        </div>
        <div className={`px-4 py-2 rounded-lg font-mono text-xs font-bold border ${!connected ? "bg-zinc-800 text-zinc-500 border-zinc-700" : competition.groupStartTime ? "bg-cyan-500/10 text-cyan-400 border-cyan-500/30" : session.timerRunning ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30" : "bg-red-500/10 text-red-400 border-red-500/30"}`}>
          {!connected ? "🔌 BRAK POŁĄCZENIA DB" : competition.groupStartTime ? `⏱ HARMONOGRAM: ${competition.groupStartTime}` : session.timerRunning ? "● ZEGAR W TOKU" : "○ ZEGAR ZATRZYMANY"}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-zinc-950 p-6 rounded-2xl border border-white/5 flex flex-col justify-between items-center min-h-[300px]">
          <span className="text-xs font-black text-zinc-500 tracking-widest">{competition.groupStartTime ? "ODLICZANIE DO STARTU GRUPY" : "AKTUALNY STAN ZEGARA"}</span>
          <div className={`font-mono text-8xl font-black tracking-tighter my-4 ${competition.groupStartTime ? "text-cyan-400" : competition.isTechnicalBreak ? "text-amber-500" : displaySeconds <= 10 ? "text-red-500 animate-pulse" : "text-white"}`}>
            {formatTime(displaySeconds)}
          </div>
          <div className="flex gap-4 w-full">
            <button type="button" onClick={toggleTimer} disabled={!!competition.groupStartTime} className={`flex-1 py-4 rounded-xl font-black text-lg transition-all border ${competition.groupStartTime ? "opacity-30 cursor-not-allowed bg-zinc-800 border-zinc-700 text-zinc-500" : session.timerRunning ? "bg-amber-600 border-amber-500 hover:bg-amber-700 text-white cursor-pointer" : "bg-emerald-600 border-emerald-500 hover:bg-emerald-700 text-white cursor-pointer"}`}>
              {session.timerRunning ? "PAUZA / STOP" : "START CZASU"}
            </button>
            <button type="button" onClick={(e) => { e.preventDefault(); competition.groupStartTime ? handleCancelGroupSchedule() : executeDataUpdate({ timerSeconds: 60, timerRunning: false, timerEndsAt: null, status: "PREPARATION" }, {}); }} className="bg-zinc-800 border border-zinc-700 text-zinc-300 px-6 py-4 rounded-xl font-black hover:bg-zinc-700 transition-all text-xs cursor-pointer">
              {competition.groupStartTime ? "ANULUJ PLAN" : "RESET (1 MIN)"}
            </button>
          </div>
        </div>

        <div className="bg-zinc-950 p-6 rounded-2xl border border-white/5 flex flex-col justify-between gap-6">
          <div className="bg-zinc-900 p-4 rounded-xl border border-white/5 space-y-3">
            <label className="text-[10px] text-zinc-400 font-black block tracking-widest">👥 AKTYWNA GRUPA STARTOWA:</label>
            <div className={`grid gap-1 bg-zinc-950 p-1 rounded-xl border border-zinc-800 ${groupsList.length <= 4 ? "grid-cols-4" : "grid-cols-2"}`}>
              {groupsList.map((g: string) => (
                <button type="button" key={g} onClick={(e) => handleGroupChange(e, g)} className={`py-2 px-1 rounded-lg text-xs font-black uppercase tracking-wider transition-all truncate cursor-pointer ${String(competition.groupName).toUpperCase() === String(g).toUpperCase() ? "bg-red-600 text-white shadow-lg font-extrabold italic border border-red-500" : "text-zinc-500 hover:text-zinc-300 hover:bg-white/5"}`}>
                  {namesMapping[g] || `GR. ${g}`}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-zinc-900 p-4 rounded-xl border border-white/5 space-y-3">
            <label className="text-[10px] text-zinc-400 font-black block tracking-widest">🎛 RĘCZNA ZMIANA FAZY GRUPY:</label>
            <div className="grid grid-cols-3 gap-1 bg-zinc-950 p-1 rounded-xl border border-zinc-800">
              <button type="button" onClick={(e) => handlePhaseChange(e, "snatch")} className={`py-2.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${competition.currentAttempt === "snatch" && competition.phase !== "finished" ? "bg-blue-600 text-white shadow-lg font-[1000] italic" : "text-zinc-500 hover:text-zinc-300 hover:bg-white/5"}`}>Rwanie</button>
              <button type="button" onClick={(e) => handlePhaseChange(e, "cj")} className={`py-2.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${competition.currentAttempt === "cj" && competition.phase !== "finished" ? "bg-purple-600 text-white shadow-lg font-[1000] italic" : "text-zinc-500 hover:text-zinc-300 hover:bg-white/5"}`}>Podrzut</button>
              <button type="button" onClick={(e) => handlePhaseChange(e, "finished")} className={`py-2.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${competition.phase === "finished" ? "bg-red-600 text-white shadow-lg font-[1000] italic" : "text-zinc-500 hover:text-zinc-300 hover:bg-white/5"}`}>Koniec</button>
            </div>
          </div>

          <div className="bg-zinc-900 p-4 rounded-xl border border-cyan-500/20 space-y-3">
            <label className="text-[10px] text-cyan-400 font-black block tracking-widest">📅 PLANOWANY START GRUPY:</label>
            <div className="flex gap-2">
              <input type="time" value={targetTime} onChange={(e) => setTargetTime(e.target.value)} className="w-full bg-zinc-800 border border-zinc-700 rounded-xl px-4 py-2 font-mono text-center font-black text-xl text-white outline-none focus:border-cyan-500" />
              <button type="button" onClick={handleSetGroupSchedule} className="bg-cyan-600 hover:bg-cyan-700 border border-cyan-500 px-5 rounded-xl font-black text-xs text-white tracking-wider whitespace-nowrap cursor-pointer">USTAW</button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button type="button" onClick={(e) => { e.preventDefault(); setBreakTime(10); }} className="bg-zinc-900 border border-white/5 p-4 rounded-xl text-center hover:border-amber-500 transition-all cursor-pointer">
              <div className="text-amber-500 font-mono font-black text-xl">10 MIN</div>
              <div className="text-[10px] text-zinc-500 font-bold mt-1">PRZERWA</div>
            </button>
            <button type="button" onClick={(e) => { e.preventDefault(); setBreakTime(15); }} className="bg-zinc-900 border border-white/5 p-4 rounded-xl text-center hover:border-amber-500 transition-all cursor-pointer">
              <div className="text-amber-500 font-mono font-black text-xl">15 MIN</div>
              <div className="text-[10px] text-zinc-500 font-bold mt-1">ZMIANA BOJU</div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
