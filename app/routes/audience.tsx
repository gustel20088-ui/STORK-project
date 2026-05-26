// app/routes/audience.tsx
import { useState, useEffect, useMemo } from "react";
import { Timer } from "../components/Timer";
import { useAthletes, useCompetition, useGroups, useSession } from "../hooks/useApi";
 
export function clientLoader() {
  return null;
}
 
export type Athlete = {
  id: string;
  name: string;
  club: string;
  yearOfBirth: number;
  gender: "M" | "W";
  category: string;
  group: string;
  lotNumber: number;
  bodyweight: number | null;
  snatch1: number | null;
  snatch2: number | null;
  snatch3: number | null;
  snatchStatus1: "GOOD" | "BAD" | "WAIT" | null;
  snatchStatus2: "GOOD" | "BAD" | "WAIT" | null;
  snatchStatus3: "GOOD" | "BAD" | "WAIT" | null;
  cj1: number | null;
  cj2: number | null;
  cj3: number | null;
  cjStatus1: "GOOD" | "BAD" | "WAIT" | null;
  cjStatus2: "GOOD" | "BAD" | "WAIT" | null;
  cjStatus3: "GOOD" | "BAD" | "WAIT" | null;
};
 
export type Competition = {
  id: string;
  name: string;
  location: string;
  date: string;
  currentAthleteId: string | null;
  nextAthleteId: string | null;
  currentAttempt: "snatch" | "cj";
  currentAttemptNumber: number;
  category: string;
  groups: string;
  phase: "setup" | "weighin" | "competition" | "finished";
  groupName: string; 
};
 
export type Session = {
  id: string;
  timerSeconds: number;
  timerRunning: boolean;
  timerEndsAt: string | null;
  judgeLight1: "none" | "white" | "red" | null;
  judgeLight2: "none" | "white" | "red" | null;
  judgeLight3: "none" | "white" | "red" | null;
};

export type GroupItem = {
  id: string;
  name: string;
};
 
function BreakScreen({ competition }: { competition: Competition }) {
  const [time, setTime] = useState(new Date());
 
  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
 
  const timeStr = time.toLocaleTimeString("pl-PL", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
 
  const phaseConfig = {
    setup: { label: "PRZYGOTOWANIA", sub: "Trwają przygotowania techniczne", icon: "⚙️", color: "text-white/40", accent: "border-white/10" },
    weighin: { label: "WAŻENIE", sub: "Trwa rejestracja zawodników", icon: "⚖️", color: "text-amber-400", accent: "border-amber-500/30" },
    finished: { label: "ZAWODY ZAKOŃCZONE", sub: "Dziękujemy za udział", icon: "🏆", color: "text-amber-400", accent: "border-amber-500/30" },
    competition: { label: "PRZERWA", sub: "Zawody zostaną wznowione wkrótce", icon: "⏸", color: "text-white/60", accent: "border-white/10" },
  };
 
  const cfg = phaseConfig[competition.phase] || phaseConfig.competition;
 
  return (
    <div className="min-h-screen bg-[#050505] text-white font-sans flex flex-col items-center justify-center select-none uppercase italic overflow-hidden relative">
      <div className="absolute top-0 inset-x-0 border-b border-white/5 px-12 py-5 flex items-center justify-between bg-black/40 backdrop-blur-sm">
        <div className="flex items-center gap-4">
          <div className="w-1 h-8 bg-amber-500" />
          <div>
            <div className="text-[9px] font-black text-white/20 tracking-[0.4em]">STORK SYSTEM</div>
            <div className="text-sm font-black tracking-tight leading-none text-white/60">{competition.name}</div>
          </div>
        </div>
        <div className="text-[9px] font-black text-white/20 tracking-[0.3em]">{competition.location} • {competition.date}</div>
      </div>
 
      <div className="flex flex-col items-center gap-8 text-center z-10">
        <div className={`border-2 ${cfg.accent} w-36 h-36 rounded-[2.5rem] flex items-center justify-center text-5xl bg-white/[0.03]`}>{cfg.icon}</div>
        <div>
          <h1 className={`text-[10vw] font-[1000] tracking-tighter leading-none ${cfg.color}`}>{cfg.label}</h1>
          <p className="text-white/20 font-black text-sm tracking-[0.4em] mt-4 not-italic">{cfg.sub}</p>
        </div>
        <div className="mt-6 border border-white/10 rounded-[2rem] px-14 py-6 bg-white/[0.03] backdrop-blur-sm">
          <div className="text-[9px] font-black text-white/20 tracking-[0.4em] mb-2 not-italic">AKTUALNY CZAS</div>
          <div className="text-5xl font-mono font-[1000] tracking-wider text-white/50">{timeStr}</div>
        </div>
      </div>
    </div>
  );
}
 
export default function Audience() {
  const { data: athletesData, isLoading: athletesLoading } = useAthletes({ refetchInterval: 1000 });
  const { data: competitionData, isLoading: competitionLoading } = useCompetition("1", { refetchInterval: 1000 });
  const { data: sessionData, isLoading: sessionLoading } = useSession("1", { refetchInterval: 1000 });
  const { data: groupsData, isLoading: groupsLoading } = useGroups({ refetchInterval: 1000 });

  const athletes = useMemo(() => (athletesData ?? []) as Athlete[], [athletesData]);
  const competition = (competitionData ?? null) as Competition | null;
  const session = (sessionData ?? null) as Session | null;
  const dbGroups = useMemo(() => (groupsData ?? []) as GroupItem[], [groupsData]);
  const ready = !athletesLoading && !competitionLoading && !sessionLoading && !groupsLoading;
 
  // 1. SZUKAMY ZAWODNIKA GLOBALNIE PO ID (Bez względu na przypisaną grupę)
  const currentAthlete = useMemo(() => {
    if (!competition?.currentAthleteId) return null;
    return athletes.find(a => String(a.id) === String(competition.currentAthleteId)) || null;
  }, [athletes, competition]);

  // 2. USTALAMY AKTYWNĄ GRUPĘ — jeśli zawodnik na pomoście ma przypisaną inną grupę niż system, 
  // wymuszamy wyświetlenie grupy zawodnika, żeby tabela nie była pusta.
  const activeGroupId = useMemo(() => {
    if (currentAthlete?.group) return String(currentAthlete.group);
    if (competition?.groupName) return String(competition.groupName);
    return "A";
  }, [currentAthlete, competition]);

  // 3. SZUKANIE ŁADNEJ NAZWY W BAZIE DANYCH (Zabezpieczenie na ID string/number i spacje)
  const displayGroupName = useMemo(() => {
    const cleanId = activeGroupId.trim().toUpperCase();
    const foundGroup = dbGroups.find(
      (g) => String(g.id).trim().toUpperCase() === cleanId || String(g.name).trim().toUpperCase() === cleanId
    );
    return foundGroup ? foundGroup.name.toUpperCase() : `GRUPA ${cleanId}`;
  }, [activeGroupId, dbGroups]);

  // 4. FILTROWANIE TABELI DO AKTUALNEJ GRUPY
  const athletesInGroup = useMemo(() => {
    const cleanId = activeGroupId.trim().toUpperCase();
    return athletes.filter(a => {
      const athleteGroup = String(a.group || "").trim().toUpperCase();
      return athleteGroup === cleanId;
    });
  }, [athletes, activeGroupId]);
 
  const getBestLift = (
    att1: number | null, stat1: string | null,
    att2: number | null, stat2: string | null,
    att3: number | null, stat3: string | null
  ): number => {
    const valid: number[] = [];
    if (att1 !== null && stat1 === "GOOD") valid.push(att1);
    if (att2 !== null && stat2 === "GOOD") valid.push(att2);
    if (att3 !== null && stat3 === "GOOD") valid.push(att3);
    return valid.length > 0 ? Math.max(...valid) : 0;
  };
 
  const getCurrentWeight = (athlete: Athlete): number => {
    if (!competition) return 0;
    const prefix = competition.currentAttempt; 
    const num = competition.currentAttemptNumber; 
    const weight = athlete[`${prefix}${num}` as keyof Athlete];
    return typeof weight === "number" ? weight : 0;
  };
 
  const getAttemptCellStyles = (
    val: number | null,
    status: "GOOD" | "BAD" | "WAIT" | null,
    type: "snatch" | "cj",
    num: number,
    isCurrentAthlete: boolean
  ) => {
    const base = "w-16 text-center border border-white/5 font-black text-lg h-12 transition-all duration-200";
 
    if (val === null || val === 0) {
      return { className: `${base} bg-zinc-900 text-zinc-600 font-normal`, content: "—" };
    }
 
    if (status === "GOOD") {
      return { className: `${base} bg-white text-zinc-950 border-white shadow-sm`, content: val };
    }
 
    if (status === "BAD") {
      return { className: `${base} bg-red-600 text-white line-through opacity-80`, content: val };
    }
 
    const isPlatformLive = isCurrentAthlete && competition?.currentAttempt === type && competition?.currentAttemptNumber === num;
    if (isPlatformLive) {
      return {
        className: `${base} bg-yellow-400 text-black animate-pulse font-black shadow-[0_0_15px_rgba(234,179,8,0.5)]`,
        content: val,
      };
    }
 
    return { className: `${base} bg-zinc-900 text-zinc-400 border-zinc-800 font-medium`, content: val };
  };
 
  const renderJudgeLight = (lightStatus: "none" | "white" | "red" | null) => {
    const baseClass = "w-10 h-10 rounded-full border border-white/10 transition-all duration-300 shadow-lg shadow-black";
    
    if (lightStatus === "white") {
      return <div className={`${baseClass} bg-white shadow-[0_0_20px_rgba(255,255,255,0.8)]`} />;
    }
    if (lightStatus === "red") {
      return <div className={`${baseClass} bg-red-600 shadow-[0_0_20px_rgba(220,38,38,0.8)]`} />;
    }
    return <div className={`${baseClass} bg-zinc-900 opacity-40`} />;
  };
 
  // 5. CAŁKOWICIE BEZPIECZNE SORTOWANIE IWF LIVE (Bez błędów przy pustych statusach)
  const processedAthletes = useMemo(() => {
    if (!competition) return [];
 
    return athletesInGroup.map((a) => {
      const bestSnatch = getBestLift(a.snatch1, a.snatchStatus1, a.snatch2, a.snatchStatus2, a.snatch3, a.snatchStatus3);
      const bestCJ = getBestLift(a.cj1, a.cjStatus1, a.cj2, a.cjStatus2, a.cj3, a.cjStatus3);
      const total = bestSnatch + bestCJ;
 
      const prefix = competition.currentAttempt;
      let nextActiveWeight = 999;
      let nextActiveAttemptNum = 4;
 
      const w1 = (a[`${prefix}1` as keyof Athlete] as number) || 0;
      const w2 = (a[`${prefix}2` as keyof Athlete] as number) || 0;
      const w3 = (a[`${prefix}3` as keyof Athlete] as number) || 0;
      
      const s1 = a[`${prefix}Status1` as keyof Athlete];
      const s2 = a[`${prefix}Status2` as keyof Athlete];
      const s3 = a[`${prefix}Status3` as keyof Athlete];

      if (w1 > 0 && (s1 === "WAIT" || s1 === null)) {
        nextActiveWeight = w1;
        nextActiveAttemptNum = 1;
      } else if (w2 > 0 && (s2 === "WAIT" || s2 === null)) {
        nextActiveWeight = w2;
        nextActiveAttemptNum = 2;
      } else if (w3 > 0 && (s3 === "WAIT" || s3 === null)) {
        nextActiveWeight = w3;
        nextActiveAttemptNum = 3;
      } else {
        nextActiveWeight = 999;
        nextActiveAttemptNum = 4;
      }
 
      return {
        ...a,
        liveTotal: total,
        sortWeight: nextActiveWeight,
        sortAttempt: nextActiveAttemptNum,
      };
    }).sort((a, b) => {
      if (a.sortWeight !== b.sortWeight) return a.sortWeight - b.sortWeight;
      if (a.sortAttempt !== b.sortAttempt) return a.sortAttempt - b.sortAttempt;
      return (a.lotNumber || 0) - (b.lotNumber || 0);
    });
  }, [athletesInGroup, competition]);
 
  if (!ready || !competition || !session) {
    return (
      <div className="bg-black h-screen flex items-center justify-center">
        <div className="text-[10px] font-black uppercase tracking-[0.5em] text-white/20 animate-pulse">
          Łączenie z systemem...
        </div>
      </div>
    );
  }
 
  if (competition.phase === "setup" || competition.phase === "weighin" || competition.phase === "finished" || !competition.currentAthleteId) {
    return <BreakScreen competition={competition} />;
  }
 
  return (
    <div className="min-h-screen bg-[#050505] text-white font-sans p-6 flex flex-col gap-6 uppercase italic select-none">
      
      {/* NAGŁÓWEK BANERU */}
      <div className="bg-white text-black p-4 flex items-center justify-between rounded-sm shadow-2xl">
        <div className="flex items-center gap-8">
          <div className="bg-red-600 text-white px-4 py-2 font-[1000] animate-pulse tracking-tighter rounded-sm">
            LIVE
          </div>
          <div className="bg-black text-amber-500 px-4 py-2 font-[1000] tracking-tighter rounded-sm text-sm">
            {displayGroupName}
          </div>
          <div>
            <div className="text-[10px] font-black opacity-40 tracking-[0.3em] leading-none mb-1 not-italic">
              On Platform / Na pomoście
            </div>
            <div className="text-4xl font-[1000] tracking-tighter leading-none text-zinc-900">
              {currentAthlete?.name || "WAITING..."}
            </div>
          </div>
        </div>
 
        <div className="flex gap-12 items-center border-l border-black/10 pl-12">
          {/* TRZY LAMPY SĘDZIOWSKIE */}
          <div className="flex gap-3 items-center bg-zinc-950 px-4 py-3 rounded-md">
            {renderJudgeLight(session.judgeLight1)}
            {renderJudgeLight(session.judgeLight2)}
            {renderJudgeLight(session.judgeLight3)}
          </div>
 
          <div className="text-center">
            <div className="text-[10px] font-black opacity-40 tracking-[0.2em] mb-1 not-italic">
              Attempt / Próba
            </div>
            <div className="text-2xl font-[1000] leading-none text-zinc-800">
              {competition.currentAttempt === "snatch" ? "SNATCH" : "C&J"}{" "}
              {competition.currentAttemptNumber}
            </div>
          </div>
 
          <div className="text-center">
            <div className="text-[10px] font-black opacity-40 tracking-[0.2em] mb-1 not-italic">
              Time / Czas
            </div>
            <div className="text-4xl font-[1000] leading-none tabular-nums text-zinc-900">
              <Timer
                timerEndsAt={session.timerEndsAt}
                timerSeconds={session.timerSeconds}
                isRunning={session.timerRunning}
              />
            </div>
          </div>
 
          <div className="bg-black text-white px-8 py-3 rounded-sm min-w-[180px] text-center">
            <div className="text-[10px] font-black text-white/40 tracking-[0.2em] mb-0.5 not-italic">
              Weight / Ciężar
            </div>
            <div className="text-5xl font-[1000] tracking-tighter leading-none text-cyan-400">
              {currentAthlete ? getCurrentWeight(currentAthlete) : 0}KG
            </div>
          </div>
        </div>
      </div>
 
      {/* TABELA GŁÓWNA */}
      <div className="flex-1 overflow-hidden">
        <table className="w-full border-separate border-spacing-y-1.5">
          <thead>
            <tr className="text-[10px] font-black text-white/20 tracking-[0.3em] not-italic">
              <th className="pb-4 pl-4 text-left w-12">#</th>
              <th className="pb-4 text-left">Athlete / Club</th>
              <th colSpan={3} className="pb-2 text-center text-blue-400 tracking-widest text-xs font-bold">
                Rwanie (Snatch)
              </th>
              <th colSpan={3} className="pb-2 text-center text-purple-400 tracking-widest text-xs font-bold">
                Podrzut (Clean & Jerk)
              </th>
              <th className="pb-4 text-right pr-6 text-amber-500/40 w-24">Total</th>
            </tr>
          </thead>
          <tbody>
            {processedAthletes.map((athlete, index) => {
              const isCurrent = currentAthlete && String(athlete.id) === String(currentAthlete.id);
              const isNext = competition.nextAthleteId && String(athlete.id) === String(competition.nextAthleteId);
 
              return (
                <tr
                  key={String(athlete.id)}
                  className={`group h-12 transition-all ${
                    isCurrent
                      ? "bg-yellow-400/[0.08] ring-2 ring-yellow-400"
                      : isNext
                      ? "bg-orange-500/[0.08] ring-1 ring-orange-500"
                      : "bg-white/[0.02] hover:bg-white/[0.04]"
                  }`}
                >
                  <td className={`pl-4 text-xl font-[1000] ${isCurrent ? "text-yellow-400" : isNext ? "text-orange-500" : "text-white/20"}`}>
                    {index + 1}
                  </td>
 
                  <td className="min-w-[280px]">
                    <div className="flex items-center gap-3">
                      <span className={`text-lg font-black tracking-tight ${isCurrent ? "text-yellow-400" : isNext ? "text-orange-500" : "text-white"}`}>
                        {athlete.name}
                      </span>
                      <span className="text-[10px] font-bold text-white/20 tracking-widest">
                        {athlete.club}
                      </span>
                    </div>
                  </td>
 
                  {/* RWANIE */}
                  {[
                    { w: athlete.snatch1, s: athlete.snatchStatus1 },
                    { w: athlete.snatch2, s: athlete.snatchStatus2 },
                    { w: athlete.snatch3, s: athlete.snatchStatus3 }
                  ].map((att, i) => {
                    const cell = getAttemptCellStyles(att.w, att.s, "snatch", i + 1, !!isCurrent);
                    return (
                      <td key={`s${i}`} className={cell.className}>
                        {cell.content}
                      </td>
                    );
                  })}
 
                  {/* PODRZUT */}
                  {[
                    { w: athlete.cj1, s: athlete.cjStatus1 },
                    { w: athlete.cj2, s: athlete.cjStatus2 },
                    { w: athlete.cj3, s: athlete.cjStatus3 }
                  ].map((att, i) => {
                    const cell = getAttemptCellStyles(att.w, att.s, "cj", i + 1, !!isCurrent);
                    return (
                      <td key={`cj${i}`} className={cell.className}>
                        {cell.content}
                      </td>
                    );
                  })}
 
                  <td className="pr-6 text-right font-black">
                    <div className={`text-2xl font-[1000] ${isCurrent ? "text-yellow-400" : isNext ? "text-orange-500" : "text-amber-500"}`}>
                      {athlete.liveTotal > 0 ? `${athlete.liveTotal} kg` : "—"}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
