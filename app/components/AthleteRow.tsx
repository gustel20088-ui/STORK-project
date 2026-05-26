import type { Athlete } from "../routes/marshal";

interface AthleteRowProps {
  athlete: Athlete;
  isPlatform: boolean;
  isNext: boolean;
  currentAttempt: "snatch" | "cj" | undefined;
  activeAttemptNum: number;
  isFinished: boolean;
  localWeights: Record<string, string>;
  onInputChange: (athleteId: string, field: string, val: string) => void;
  onSaveToDatabase: (athleteId: string, field: string) => void;
  isUnlocked: boolean; // Odebrany stan blokady głównej
}

export default function AthleteRow({
  athlete,
  isPlatform,
  isNext,
  currentAttempt,
  localWeights,
  onInputChange,
  onSaveToDatabase,
  isUnlocked,
}: AthleteRowProps) {
  
  // Pomocnicza funkcja renderująca pancerne pole wejściowe ciężaru
  const renderWeightInput = (field: keyof Athlete, statusField: keyof Athlete) => {
    const key = `${athlete.id}-${String(field)}`;
    const value = localWeights[key] !== undefined ? localWeights[key] : String(athlete[field] || "");
    const status = athlete[statusField];
    
    // ZASADA: Jeśli status to GOOD lub BAD, pole jest zamknięte do edycji. 
    // Kliknięcie czerwonego guzika "MODYFIKACJA WSTECZNA WŁĄCZONA" (isUnlocked === true) usuwa tę blokadę.
    const isCompleted = status === "GOOD" || status === "BAD";
    const isFieldDisabled = isCompleted && !isUnlocked;

    return (
      <div className="relative flex items-center justify-center p-2">
        <input
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          value={value}
          disabled={isFieldDisabled}
          onChange={(e) => onInputChange(athlete.id, String(field), e.target.value)}
          onBlur={() => onSaveToDatabase(athlete.id, String(field))}
          className={`w-20 py-2.5 text-center font-black rounded-lg text-sm border transition-all duration-150 ${
            isFieldDisabled
              ? "bg-zinc-800/80 border-zinc-700/50 text-zinc-500 cursor-not-allowed opacity-60" // Wygląd zablokowanego pola
              : status === "GOOD"
              ? "bg-emerald-950 border-emerald-500/50 text-emerald-400 focus:border-emerald-400"
              : status === "BAD"
              ? "bg-red-950 border-red-500/50 text-red-400 focus:border-red-400"
              : "bg-zinc-800 border-zinc-700 text-zinc-100 focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
          }`}
        />
        {isFieldDisabled && (
          <span className="absolute right-3 text-[10px] opacity-40 pointer-events-none" title="Podejście ocenione - zablokowane">
            🔒
          </span>
        )}
      </div>
    );
  };

  // Obliczanie Live Total na potrzeby podglądu dla marszałka
  const bestSnatch = Math.max(
    athlete.snatchStatus1 === "GOOD" ? (athlete.snatch1 || 0) : 0,
    athlete.snatchStatus2 === "GOOD" ? (athlete.snatch2 || 0) : 0,
    athlete.snatchStatus3 === "GOOD" ? (athlete.snatch3 || 0) : 0
  );

  const bestCJ = Math.max(
    athlete.cjStatus1 === "GOOD" ? (athlete.cj1 || 0) : 0,
    athlete.cjStatus2 === "GOOD" ? (athlete.cj2 || 0) : 0,
    athlete.cjStatus3 === "GOOD" ? (athlete.cj3 || 0) : 0
  );

  const total = bestSnatch + bestCJ;

  return (
    <tr
      className={`border-b border-white/5 transition-colors duration-150 text-sm ${
        isPlatform
          ? "bg-amber-500/10 hover:bg-amber-500/15 border-y border-amber-500/30"
          : isNext
          ? "bg-zinc-800/40 hover:bg-zinc-800/60"
          : "hover:bg-white/[0.02]"
      }`}
    >
      {/* LOT NUMBER */}
      <td className="p-4 font-mono text-xs text-center text-zinc-500 font-bold">
        {athlete.lotNumber || "—"}
      </td>

      {/* ATHLETE NAME */}
      <td className="p-4 font-black tracking-tight">
        <div className="flex items-center gap-2">
          <span className={isPlatform ? "text-amber-400" : "text-zinc-200"}>
            {athlete.name}
          </span>
          {isPlatform && (
            <span className="bg-amber-500 text-zinc-950 text-[9px] px-1.5 py-0.5 rounded font-black uppercase tracking-widest not-italic animate-pulse">
              PLATFORM
            </span>
          )}
        </div>
      </td>

      {/* CLUB */}
      <td className="p-4 text-zinc-400 font-medium text-xs">
        {athlete.club}
      </td>

      {/* SNATCH INPUTS */}
      <td className="bg-blue-500/[0.01] border-l border-white/5">{renderWeightInput("snatch1", "snatchStatus1")}</td>
      <td className="bg-blue-500/[0.01]">{renderWeightInput("snatch2", "snatchStatus2")}</td>
      <td className="bg-blue-500/[0.01] border-r border-white/5">{renderWeightInput("snatch3", "snatchStatus3")}</td>

      {/* CLEAN & JERK INPUTS */}
      <td className="bg-purple-500/[0.01]">{renderWeightInput("cj1", "cjStatus1")}</td>
      <td className="bg-purple-500/[0.01]">{renderWeightInput("cj2", "cjStatus2")}</td>
      <td className="bg-purple-500/[0.01] border-r border-white/5">{renderWeightInput("cj3", "cjStatus3")}</td>

      {/* LIVE TOTAL */}
      <td className="p-4 text-right font-mono font-black text-amber-500 text-base tabular-nums">
        {total > 0 ? `${total} kg` : "—"}
      </td>
    </tr>
  );
}
