// app/routes/marshal.tsx
import { useState, useEffect, useMemo, useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type Athlete as ApiAthlete, type Competition as ApiCompetition } from "../api";
import { passAttemptAndAdvance, type AttemptNumber } from "../iwfEngine";
import {
  useAthletes,
  useCompetition,
  useCreateSessionLog,
  useGroups,
  useSession,
  useUpdateAthlete,
} from "../hooks/useApi";

export type Athlete = ApiAthlete & {
  snatchStatus1: "GOOD" | "BAD" | "WAIT" | "PASS" | null;
  snatchStatus2: "GOOD" | "BAD" | "WAIT" | "PASS" | null;
  snatchStatus3: "GOOD" | "BAD" | "WAIT" | "PASS" | null;
  cjStatus1: "GOOD" | "BAD" | "WAIT" | "PASS" | null;
  cjStatus2: "GOOD" | "BAD" | "WAIT" | "PASS" | null;
  cjStatus3: "GOOD" | "BAD" | "WAIT" | "PASS" | null;
  metadata?: Record<string, any>;
};

interface Competition extends ApiCompetition {
  nextAthleteId?: string | null;
}

interface GroupItem {
  id: string;
  name: string;
}

export default function MarshalPanel() {
  const queryClient = useQueryClient();
  const [localWeights, setLocalWeights] = useState<Record<string, string>>({});
  const [isUnlocked, setIsUnlocked] = useState<boolean>(false);
  const updateAthleteMutation = useUpdateAthlete();
  const {
    data: athletesData,
    isLoading: athletesLoading,
    isError: athletesError,
  } = useAthletes({ refetchInterval: 1000 });
  const {
    data: competitionData,
    isLoading: competitionLoading,
    isError: competitionError,
  } = useCompetition("1", { refetchInterval: 1000 });
  const {
    data: session,
    isLoading: sessionLoading,
    isError: sessionError,
  } = useSession("1", { refetchInterval: 1000 });
  const {
    data: groupsData,
    isLoading: groupsLoading,
    isError: groupsError,
  } = useGroups({ refetchInterval: 2000 });
  const createSessionLogMutation = useCreateSessionLog();
  const passAttemptMutation = useMutation({
    mutationFn: ({ athleteId, type, attemptNumber }: {
      athleteId: string;
      type: "snatch" | "cj";
      attemptNumber: AttemptNumber;
    }) => passAttemptAndAdvance(athleteId, type, attemptNumber),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["athletes"] });
      queryClient.invalidateQueries({ queryKey: ["competition"] });
      queryClient.invalidateQueries({ queryKey: ["session"] });
    },
  });

  const athletes = useMemo(() => (athletesData ?? []) as Athlete[], [athletesData]);
  const competition = (competitionData ?? null) as Competition | null;
  const dbGroups = useMemo(() => (groupsData ?? []) as GroupItem[], [groupsData]);
  const loading = athletesLoading || competitionLoading || sessionLoading || groupsLoading;
  const hasError = athletesError || competitionError || sessionError || groupsError;
  
  // Ref zapobiegający nadpisywaniu tekstu przez background-sync w trakcie pisania przez marszałka
  const activeInputRef = useRef<string | null>(null);

  // PEŁNA LOGIKA IWF: Szukamy pierwszej chronologicznie próby, która nie została jeszcze rozstrzygnięta przez GOOD/BAD
  const getCurrentPlan = (athlete: Athlete, attemptType: "snatch" | "cj") => {
    const prefix = attemptType === "snatch" ? "snatch" : "cj";
    
    const w1 = athlete[`${prefix}1` as keyof Athlete] ? Number(athlete[`${prefix}1` as keyof Athlete]) : 0;
    const w2 = athlete[`${prefix}2` as keyof Athlete] ? Number(athlete[`${prefix}2` as keyof Athlete]) : 0;
    const w3 = athlete[`${prefix}3` as keyof Athlete] ? Number(athlete[`${prefix}3` as keyof Athlete]) : 0;
    
    const s1 = athlete[`${prefix}Status1` as keyof Athlete] ? String(athlete[`${prefix}Status1` as keyof Athlete]).toUpperCase() : null;
    const s2 = athlete[`${prefix}Status2` as keyof Athlete] ? String(athlete[`${prefix}Status2` as keyof Athlete]).toUpperCase() : null;
    const s3 = athlete[`${prefix}Status3` as keyof Athlete] ? String(athlete[`${prefix}Status3` as keyof Athlete]).toUpperCase() : null;

    if (s1 !== "GOOD" && s1 !== "BAD") return { weight: w1, attemptNum: 1, isFinished: false };
    if (s2 !== "GOOD" && s2 !== "BAD") return { weight: w2 || w1, attemptNum: 2, isFinished: false };
    if (s3 !== "GOOD" && s3 !== "BAD") return { weight: w3 || w2 || w1, attemptNum: 3, isFinished: false };

    return { weight: 9999, attemptNum: 3, isFinished: true };
  };

  useEffect(() => {
    setLocalWeights(prev => {
      const next = { ...prev };
      athletes.forEach(a => {
        const fields: Array<keyof ApiAthlete> = ["snatch1", "snatch2", "snatch3", "cj1", "cj2", "cj3"];
        fields.forEach(f => {
          const key = `${a.id}-${f}`;
          if (activeInputRef.current !== key) {
            next[key] = a[f] != null && Number(a[f]) > 0 ? String(a[f]) : "";
          }
        });
      });
      return next;
    });
  }, [athletes]);
  const handleWeightInputChange = (athleteId: string, field: string, value: string) => {
    setLocalWeights(prev => ({ ...prev, [`${athleteId}-${field}`]: value }));
  };

  const handleSaveWeight = async (athleteId: string, field: string) => {
    const key = `${athleteId}-${field}`;
    activeInputRef.current = null; // Zwalniamy blokadę synchronizacji po opuszczeniu focusu
    
    const athlete = athletes.find(a => String(a.id) === String(athleteId));
    if (!athlete) return;

    const newWeight = parseInt(localWeights[key], 10) || 0;
    const oldWeight = athlete[field as keyof Athlete] ? Number(athlete[field as keyof Athlete]) : 0;

    if (oldWeight === newWeight) return;

    const isCurrentAthleteAttempt =
      competition?.currentAthleteId === athleteId &&
      field === `${competition.currentAttempt}${competition.currentAttemptNumber}`;
    const isThirtySecondLocked =
      isCurrentAthleteAttempt &&
      session?.status === "CLOCK_RUNNING" &&
      session.timerSeconds <= 30 &&
      !isUnlocked;

    if (isThirtySecondLocked) {
      alert("Zmiana deklaracji zablokowana: zostalo 30 sekund lub mniej.");
      setLocalWeights(prev => ({ ...prev, [key]: String(oldWeight) }));
      return;
    }

    const metadata = athlete.metadata || {};
    const changeLogKey = `${field}-changes`;
    const currentChanges = metadata[changeLogKey] || 0;

    // Przepisy IWF: limit maksymalnie 2 zmian na jedno podejście
    if (oldWeight > 0 && currentChanges >= 2 && !isUnlocked) {
      alert(`🚨 BŁĄD IWF: Wykorzystano maksymalny limit 2 zmian dla tego podejścia!`);
      setLocalWeights(prev => ({ ...prev, [key]: String(oldWeight) }));
      return;
    }

    const updatedMetadata = {
      ...metadata,
      [changeLogKey]: oldWeight > 0 ? currentChanges + 1 : currentChanges
    };

    const statusFieldName = field.replace(/\d/, "Status$&");

    try {
      await updateAthleteMutation.mutateAsync({
        id: String(athleteId),
        data: {
          [field]: newWeight,
          [statusFieldName]: "WAIT",
          metadata: updatedMetadata
        },
      });
      await createSessionLogMutation.mutateAsync({
        athleteId: String(athleteId),
        actionType: "WEIGHT_CHANGED",
        payload: {
          field,
          oldWeight,
          newWeight,
          correctionMode: isUnlocked,
        },
      });
    } catch (err) {
      console.error("Błąd zapisu wagi:", err);
    }
  };

  const displayGroupName = useMemo(() => {
    if (!competition) return "ŁADOWANIE...";
    const targetId = competition.groupName || "A";
    const foundGroup = dbGroups.find(g => String(g.id).toUpperCase() === String(targetId).toUpperCase());
    return foundGroup ? foundGroup.name.toUpperCase() : `GRUPA ${targetId.toUpperCase()}`;
  }, [competition, dbGroups]);

  const activeGroup = competition?.groupName || "A";
  const groupAthletes = useMemo(() => {
    return athletes.filter(a => String(a.group).toUpperCase() === String(activeGroup).toUpperCase());
  }, [athletes, activeGroup]);

  const orderedAthletes = useMemo<Athlete[]>(() => {
    if (!competition) return groupAthletes;
    return [...groupAthletes].sort((a, b) => {
      const planA = getCurrentPlan(a, competition.currentAttempt);
      const planB = getCurrentPlan(b, competition.currentAttempt);
      
      if (planA.isFinished !== planB.isFinished) return planA.isFinished ? 1 : -1;
      
      const weightA = planA.weight === 0 ? 999 : planA.weight;
      const weightB = planB.weight === 0 ? 999 : planB.weight;
      if (weightA !== weightB) return weightA - weightB;
      
      if (planA.attemptNum !== planB.attemptNum) return planA.attemptNum - planB.attemptNum;
      
      const lotA = Number(a.lotNumber) || 0;
      const lotB = Number(b.lotNumber) || 0;
      return lotA - lotB;
    });
  }, [groupAthletes, competition]);

  if (loading) return <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center font-bold">SYNCHRONIZACJA...</div>;
  if (hasError) return <div className="min-h-screen bg-zinc-950 text-red-400 flex items-center justify-center font-bold">BLAD SYNCHRONIZACJI</div>;

  return (
    <div className="min-h-screen bg-zinc-900 text-zinc-100 p-6 font-sans select-none uppercase italic tracking-wide">
      {/* NAGŁÓWEK PANELU */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center bg-zinc-950 p-5 rounded-xl border border-white/10 mb-6 shadow-xl not-italic gap-4">
        <div>
          <h1 className="text-sm font-black text-zinc-500 tracking-widest uppercase">Stork Weightlifting Project</h1>
          <p className="text-2xl font-black text-amber-500 tracking-tight">MARSZAŁEK (DEKLARACJE)</p>
          <div className="mt-1 text-xs font-bold text-cyan-400">AKTYWNA: {displayGroupName} | BOJ: {competition?.currentAttempt === "snatch" ? "RWANIE" : "PODRZUT"}</div>
        </div>
        <button 
          onClick={() => setIsUnlocked(!isUnlocked)} 
          className={`px-4 py-2 rounded-xl font-black text-xs border transition-all ${isUnlocked ? "bg-red-600 border-red-500 text-white animate-pulse" : "bg-zinc-800 border-zinc-700 text-zinc-400"}`}
        >
          {isUnlocked ? "🔓 TRYB KOREKTY" : "🔒 BLOKADA ZMIAN"}
        </button>
      </div>

      {/* TABELA KOLEJKI ZAWODNIKÓW */}
      <div className="bg-zinc-950 p-6 rounded-2xl border border-white/5 overflow-x-auto">
        <table className="w-full text-left border-collapse not-italic">
          <thead>
            <tr className="border-b border-zinc-800 text-[11px] font-black text-zinc-500 tracking-wider">
              <th className="py-3 px-4">LOS</th>
              <th className="py-3 px-4">ZAWODNIK / KLUB</th>
              <th className="py-3 px-4 text-center">PRÓBA 1</th>
              <th className="py-3 px-4 text-center">PRÓBA 2</th>
              <th className="py-3 px-4 text-center">PRÓBA 3</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-900 text-sm font-bold">
            {orderedAthletes.map((athlete, index) => {
              const type = competition?.currentAttempt || "snatch";
              
              // Dynamiczne ustalanie hierarchii na pomost na bazie ścisłego sortowania tablicy
              const isCurrent = index === 0; // Pierwszy wiersz = aktualnie na pomoście
              const isNext = index === 1;    // Drugi wiersz = następny w kolejce

              let rowClass = "transition-colors duration-200";
              if (isCurrent) {
                rowClass += " bg-amber-500/10 ring-1 ring-amber-500 border-l-4 border-l-amber-500";
              } else if (isNext) {
                rowClass += " bg-cyan-500/5 ring-1 ring-cyan-500/30 border-l-4 border-l-cyan-500/50";
              }

              return (
                <tr key={athlete.id} className={rowClass}>
                  <td className="py-4 px-4 font-mono text-zinc-400">
                    {isCurrent && <span className="text-amber-500 animate-pulse mr-1">▶</span>}
                    {isNext && <span className="text-cyan-400 mr-1">▫</span>}
                    {athlete.lotNumber}
                  </td>
                  <td className="py-4 px-4">
                    {isCurrent ? (
                      <span className="text-amber-400 font-black tracking-wide text-base">{athlete.name}</span>
                    ) : isNext ? (
                      <span className="text-cyan-400 font-bold tracking-wide">{athlete.name}</span>
                    ) : (
                      <span className="text-white font-medium">{athlete.name}</span>
                    )}
                    <div className={`text-xs ${isCurrent ? "text-amber-500/70" : isNext ? "text-cyan-500/70" : "text-blue-400"}`}>
                      {athlete.club}
                    </div>
                  </td>
                  {[1, 2, 3].map((num) => {
                    const fieldName = `${type}${num}`;
                    const statusKey = `${type}Status${num}`;
                    const rawStatus = athlete[statusKey as keyof Athlete];
                    const status = rawStatus ? String(rawStatus).toUpperCase() : null;
                    const inputKey = `${athlete.id}-${fieldName}`;
                    
                    const changeLogKey = `${fieldName}-changes`;
                    const changesUsed = athlete.metadata?.[changeLogKey] || 0;
                    
                    let cellStyle = "bg-zinc-900 border-zinc-800 text-zinc-300";
                    if (status === "GOOD") cellStyle = "bg-white text-zinc-950 border-white font-black shadow-sm";
                    if (status === "BAD") cellStyle = "bg-red-600 text-white border-red-500 line-through opacity-60";
                    if (status === "PASS") cellStyle = "bg-zinc-950 border-zinc-600 text-zinc-500 line-through";
                    if (status === "WAIT") cellStyle = "bg-zinc-800 border-yellow-500 text-yellow-500 font-black animate-pulse";

                    // Podświetlanie krawędzi konkretnego, aktywnego okienka wagi
                    const plan = getCurrentPlan(athlete, type);
                    const isThisCellActive = plan.attemptNum === num && !plan.isFinished;
                    
                    if (isThisCellActive && isCurrent && status !== "GOOD" && status !== "BAD") {
                      cellStyle = "bg-zinc-900 border-amber-500 text-amber-400 font-black ring-2 ring-amber-500/20";
                    } else if (isThisCellActive && isNext && status !== "GOOD" && status !== "BAD") {
                      cellStyle = "bg-zinc-900 border-cyan-500 text-cyan-400 font-black";
                    }

                    // Wizualne ostrzeżenie o zablokowaniu zmian (czerwona obwódka)
                    if (changesUsed >= 2 && status !== "GOOD" && status !== "BAD" && !isUnlocked) {
                      cellStyle = "bg-zinc-900 border-red-500 text-red-400 font-bold";
                    }

                    const isCurrentAttemptInput =
                      competition?.currentAthleteId === athlete.id &&
                      fieldName === `${competition.currentAttempt}${competition.currentAttemptNumber}`;
                    const isThirtySecondLocked =
                      isCurrentAttemptInput &&
                      session?.status === "CLOCK_RUNNING" &&
                      session.timerSeconds <= 30 &&
                      !isUnlocked;
                    const isDisabled = (((status === "GOOD" || status === "BAD" || status === "PASS") && !isUnlocked) || isThirtySecondLocked);

                    return (
                      <td key={num} className="py-4 px-2 text-center">
                        <div className="flex flex-col items-center gap-1.5">
                          <input
                            type="number"
                            value={localWeights[inputKey] || ""}
                            onFocus={() => { activeInputRef.current = inputKey; }}
                            onChange={(e) => handleWeightInputChange(athlete.id, fieldName, e.target.value)}
                            onBlur={() => handleSaveWeight(athlete.id, fieldName)}
                            className={`w-16 p-2 rounded text-center font-mono font-black border transition-all ${cellStyle}`}
                            disabled={isDisabled}
                          />
                          {status === "WAIT" && (
                            <button
                              type="button"
                              onClick={() => passAttemptMutation.mutate({
                                athleteId: athlete.id,
                                type,
                                attemptNumber: num as AttemptNumber,
                              })}
                              disabled={passAttemptMutation.isPending}
                              className="px-2 py-1 rounded bg-zinc-800 border border-zinc-700 text-[9px] font-black text-zinc-300 hover:text-white hover:border-amber-500 disabled:opacity-40"
                            >
                              PASS
                            </button>
                          )}
                          
                          {/* SYSTEM KROPEK WIZUALNYCH ZMIAN PODEJŚĆ (IWF) */}
                          <div className="flex gap-1 justify-center items-center h-2">
                            <span className={`w-1.5 h-1.5 rounded-full transition-colors ${changesUsed >= 1 ? "bg-red-500" : "bg-zinc-700"}`}></span>
                            <span className={`w-1.5 h-1.5 rounded-full transition-colors ${changesUsed >= 2 ? "bg-red-500" : "bg-zinc-700"}`}></span>
                          </div>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
