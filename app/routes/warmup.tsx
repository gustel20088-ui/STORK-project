import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router";

export type Athlete = {
  id: string | number;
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
  currentGroupId: string | null;
  currentAthleteId: string | number | null;
  nextAthleteId: string | number | null;
  currentAttempt: "snatch" | "cj";
  currentAttemptNumber: number;
  category: string;
  groups: string;
  phase: string;
  groupName: string;
};

export type GroupItem = {
  id: string;
  name: string;
};

export default function Warmup() {
  const [athletes, setAthletes] = useState<Athlete[]>([]);
  const [competition, setCompetition] = useState<Competition | null>(null);
  const [dbGroups, setDbGroups] = useState<GroupItem[]>([]);
  const [ready, setReady] = useState(false);

  const fetchData = async () => {
    try {
      // Pobieramy dane równolegle z zapobieganiem cache'owaniu przez przeglądarkę
      const [resAthletes, resComp, resGroups] = await Promise.all([
        fetch(`http://localhost:3001/athletes?_=${Date.now()}`),
        fetch(`http://localhost:3001/competition?_=${Date.now()}`),
        fetch(`http://localhost:3001/groups?_=${Date.now()}`),
      ]);
      
      if (resAthletes.ok && resComp.ok && resGroups.ok) {
        const athletesData = await resAthletes.json();
        const compData = await resComp.json();
        const groupsData = await resGroups.json();

        // Gwarancja przypisania pustej tablicy/obiektu w razie pustej bazy (zapobiega to crashom)
        setAthletes(athletesData || []);
        setCompetition(compData || null);
        setDbGroups(groupsData || []);
        setReady(true);
      }
    } catch (err) {
      console.error("Błąd pobierania danych rozgrzewki:", err);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 800);
    return () => clearInterval(interval);
  }, []);

  const getBestLift = (
    att1: number | null, stat1: "GOOD" | "BAD" | "WAIT" | null,
    att2: number | null, stat2: "GOOD" | "BAD" | "WAIT" | null,
    att3: number | null, stat3: "GOOD" | "BAD" | "WAIT" | null
  ): number => {
    const valid: number[] = [];
    if (att1 !== null && att1 !== 0 && stat1 === "GOOD") valid.push(att1);
    if (att2 !== null && att2 !== 0 && stat2 === "GOOD") valid.push(att2);
    if (att3 !== null && att3 !== 0 && stat3 === "GOOD") valid.push(att3);
    return valid.length > 0 ? Math.max(...valid) : 0;
  };

  const getAttemptCellStyles = (
    val: number | null, 
    status: "GOOD" | "BAD" | "WAIT" | null, 
    type: "snatch" | "cj", 
    num: number, 
    isCurrent: boolean,
    currentAttempt: "snatch" | "cj" | undefined,
    currentAttemptNumber: number | undefined
  ) => {
    const base = "h-16 flex flex-col items-center justify-center rounded-xl border font-[1000] tracking-tighter text-2xl transition-all duration-300 shadow-md";
    
    if (val === null || val === 0) {
      return { className: `${base} bg-zinc-950 border-zinc-900 text-zinc-800 font-normal`, content: "—" };
    }

    if (status === "GOOD") {
      return { className: `${base} bg-white text-zinc-950 border-zinc-100 shadow-white/10`, content: `${val}` };
    }

    if (status === "BAD") {
      return { className: `${base} bg-red-600 text-white border-red-500 shadow-red-950/20`, content: `${val}` };
    }
    
    // Warunek sprawdzający podejście na żywo
    const isLive = isCurrent && currentAttempt === type && currentAttemptNumber === num;
    if (isLive) {
      return { 
        className: `${base} bg-amber-400 text-zinc-950 animate-pulse border-amber-300 scale-[1.03] ring-4 ring-amber-400/20 shadow-[0_0_25px_rgba(245,158,11,0.5)]`, 
        content: `${val}` 
      };
    }

    return { className: `${base} bg-zinc-800 border-zinc-700 text-amber-400 font-black`, content: `${val}` };
  };

  // 1. Bezpieczne szukanie nazwy aktywnej grupy z uwzględnieniem spacji i wielkości liter
  const displayGroupName = useMemo(() => {
    if (!competition) return "ŁADOWANIE...";
    const targetId = competition.groupName || "A";
    
    const foundGroup = dbGroups.find(
      (g) => g && String(g.id).trim().toUpperCase() === String(targetId).trim().toUpperCase()
    );
    
    return foundGroup ? foundGroup.name.toUpperCase() : `GRUPA ${targetId}`;
  }, [competition, dbGroups]);

  // 2. Filtrowanie i zaawansowane sortowanie zawodników na żywo (bez undefined)
  const sortedAthletes = useMemo(() => {
    if (!competition || !athletes.length) return [];
    const targetGroupCode = competition.groupName || "A";

    return athletes
      .filter((a) => a && String(a.group || "").trim().toUpperCase() === String(targetGroupCode).trim().toUpperCase())
      .map((a) => {
        // Konwersja na ciągi znaków zabezpiecza przed niezgodnością typów string vs number w bazie JSON
        const isCurrent = competition.currentAthleteId !== null && 
          String(competition.currentAthleteId).trim() === String(a.id).trim();
          
        const isNext = competition.nextAthleteId !== null && 
          String(competition.nextAthleteId).trim() === String(a.id).trim();

        const bestSnatch = getBestLift(a.snatch1, a.snatchStatus1, a.snatch2, a.snatchStatus2, a.snatch3, a.snatchStatus3);
        const bestCJ = getBestLift(a.cj1, a.cjStatus1, a.cj2, a.cjStatus2, a.cj3, a.cjStatus3);
        const total = bestSnatch + bestCJ;

        return {
          ...a,
          isCurrent,
          isNext,
          liveTotal: total > 0 ? `${total} kg` : "—",
          formattedSnatch: [
            getAttemptCellStyles(a.snatch1, a.snatchStatus1, "snatch", 1, isCurrent, competition.currentAttempt, competition.currentAttemptNumber),
            getAttemptCellStyles(a.snatch2, a.snatchStatus2, "snatch", 2, isCurrent, competition.currentAttempt, competition.currentAttemptNumber),
            getAttemptCellStyles(a.snatch3, a.snatchStatus3, "snatch", 3, isCurrent, competition.currentAttempt, competition.currentAttemptNumber)
          ],
          formattedCJ: [
            getAttemptCellStyles(a.cj1, a.cjStatus1, "cj", 1, isCurrent, competition.currentAttempt, competition.currentAttemptNumber),
            getAttemptCellStyles(a.cj2, a.cjStatus2, "cj", 2, isCurrent, competition.currentAttempt, competition.currentAttemptNumber),
            getAttemptCellStyles(a.cj3, a.cjStatus3, "cj", 3, isCurrent, competition.currentAttempt, competition.currentAttemptNumber)
          ]
        };
      })
      .sort((a, b) => {
        // Logika pozycjonowania: Aktualny na pomost -> Następny w kolejce -> reszta według numerów losowych (lotNumber)
        if (a.isCurrent) return -1;
        if (b.isCurrent) return 1;
        if (a.isNext) return -1;
        if (b.isNext) return 1;
        return (a.lotNumber || 0) - (b.lotNumber || 0);
      });
  }, [athletes, competition]);

  if (!ready || !competition) {
    return (
      <div className="bg-black h-screen flex items-center justify-center">
        <div className="text-[10px] font-black uppercase tracking-[0.5em] text-white/20 animate-pulse">
          Łączenie z systemem rozgrzewki...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 font-sans p-4 select-none uppercase italic tracking-wide">
      
      {/* NAGŁÓWEK TABLICY ROZGRZEWKOWEJ */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 mb-4 bg-zinc-950 border border-zinc-800 p-5 rounded-2xl shadow-2xl not-italic">
        <div className="flex flex-col">
          <Link to="/select-role" className="text-zinc-600 hover:text-amber-500 text-[10px] font-black uppercase tracking-[0.3em] transition-all mb-1.5">
            ← PANEL GŁÓWNY
          </Link>
          <h2 className="text-2xl font-black text-zinc-200 tracking-tight uppercase italic">
            EKRAN ROZGRZEWKOWY <span className="text-zinc-500 font-light not-italic">|</span> <span className="text-cyan-400 font-black">{displayGroupName}</span>
          </h2>
        </div>
        
        <div className="text-sm font-black text-amber-400 bg-amber-500/5 border border-amber-500/20 px-4 py-2.5 rounded-xl tracking-wider uppercase flex items-center gap-3 shadow-inner">
          <span className="flex h-3 w-3 relative">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
          </span>
          AKTYWNY BÓJ: {competition.currentAttempt === "snatch" ? `RWANIE - PRÓBA ${competition.currentAttemptNumber || 1}` : `PODRZUT - PRÓBA ${competition.currentAttemptNumber || 1}`}
        </div>
      </div>

      {/* GŁÓWNA TABELA ZAWODNIKÓW */}
      <div className="overflow-x-auto border border-zinc-800 rounded-2xl shadow-2xl bg-zinc-950">
        <table className="w-full border-collapse leading-tight">
          <thead>
            <tr className="bg-zinc-900/80 text-zinc-400 uppercase font-black text-[12px] tracking-widest border-b border-zinc-800 not-italic">
              <th className="p-4 w-20 text-center text-zinc-500 font-mono">LOT</th>
              <th className="p-4 text-left min-w-[360px]">ZAWODNIK / KLUB</th>
              <th colSpan={3} className="p-4 text-center bg-cyan-950/20 text-cyan-400 border-l border-zinc-800">RWANIE (SNATCH)</th>
              <th colSpan={3} className="p-4 text-center bg-violet-950/20 text-violet-400 border-l border-zinc-800">PODRZUT (CLEAN & JERK)</th>
              <th className="p-4 text-center bg-zinc-900 text-amber-400 border-l border-zinc-800">DWUBÓJ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-900 text-sm font-bold">
            {sortedAthletes.length === 0 ? (
              <tr>
                <td colSpan={9} className="p-12 text-center text-zinc-600 font-black not-italic text-base">
                  Brak przypisanych zawodników do sekcji {displayGroupName}...
                </td>
              </tr>
            ) : (
              sortedAthletes.map((a) => (
                <tr 
                  key={String(a.id)} 
                  className={`transition-all duration-300 ${
                    a.isCurrent ? "bg-amber-400/[0.07] border-y-2 border-amber-500" : 
                    a.isNext ? "bg-orange-500/[0.04] border-y border-orange-500/30" : "hover:bg-zinc-900/40"
                  }`}
                >
                  <td className={`p-3 text-4xl font-[1000] text-center font-mono tracking-tighter ${
                    a.isCurrent ? "text-amber-400 drop-shadow-[0_0_15px_rgba(245,158,11,0.5)]" : 
                    a.isNext ? "text-orange-500" : "text-zinc-500"
                  }`}>
                    {a.lotNumber || 0}
                  </td>

                  <td className="p-4">
                    <div className="flex justify-between items-center">
                      <div className="min-w-0 flex-1">
                        <div className={`text-2xl font-[1000] tracking-tight leading-none truncate ${
                          a.isCurrent ? "text-amber-400" : a.isNext ? "text-orange-500" : "text-zinc-100"
                        }`}>
                          {a.name || "NIEZNANY ZAWODNIK"}
                        </div>
                        <div className="flex items-center gap-3 mt-2.5 not-italic">
                          <span className="text-[12px] font-bold text-zinc-500 tracking-tight truncate max-w-[220px] uppercase">
                            {a.club || "BRAK KLUBU"}
                          </span>
                          <span className="text-[10px] font-mono font-black bg-zinc-900 text-zinc-500 px-2 py-0.5 rounded border border-zinc-800">
                            {a.yearOfBirth || "—"}
                          </span>
                          
                          {a.isCurrent && (
                            <span className="text-[10px] font-black bg-amber-400 text-zinc-950 px-2 py-0.5 rounded-md shadow-lg shadow-amber-950/20 tracking-widest animate-pulse">POMOST</span>
                          )}
                          {a.isNext && (
                            <span className="text-[10px] font-black bg-orange-500 text-white px-2 py-0.5 rounded-md shadow-lg shadow-orange-950/20 tracking-widest">NASTĘPNY</span>
                          )}
                        </div>
                      </div>
                      
                      <div className="pl-4 shrink-0 not-italic">
                        <span className="text-xs font-black text-zinc-400 border border-zinc-800 bg-zinc-900 px-3 py-1.5 rounded-xl tracking-wider">
                          KAT. {a.category || "—"}
                        </span>
                      </div>
                    </div>
                  </td>

                  {/* Bezpieczne sprawdzanie tablicy prób rwania za pomocą opcjonalnego mapowania */}
                  {a.formattedSnatch?.map((cell, i) => (
                    <td key={`s-${i}`} className="p-2 w-[100px] text-center border-l border-zinc-900">
                      <div className={cell.className}>
                         <span className="text-[8px] font-black opacity-30 mb-0.5 not-italic tracking-wider">{i + 1} PRÓBA</span>
                         <span className="leading-none">{cell.content}</span>
                      </div>
                    </td>
                  ))}

                  {/* Bezpieczne sprawdzanie tablicy prób podrzutu za pomocą opcjonalnego mapowania */}
                  {a.formattedCJ?.map((cell, i) => (
                    <td key={`cj-${i}`} className="p-2 w-[100px] text-center border-l border-zinc-900">
                      <div className={cell.className}>
                         <span className="text-[8px] font-black opacity-30 mb-0.5 not-italic tracking-wider">{i + 1} PRÓBA</span>
                         <span className="leading-none">{cell.content}</span>
                      </div>
                    </td>
                  ))}

                  <td className={`p-2 text-center border-l border-zinc-900 min-w-[130px] ${a.isCurrent ? "bg-amber-400/[0.02]" : "bg-zinc-900/10"}`}>
                    <div className={`text-5xl font-[1000] leading-none tracking-tighter ${
                      a.isCurrent ? "text-amber-400 font-black drop-shadow-[0_2px_15px_rgba(245,158,11,0.4)]" : 
                      a.isNext ? "text-orange-500" : "text-amber-500"
                    }`}>
                      {a.liveTotal}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}