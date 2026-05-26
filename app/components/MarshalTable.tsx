import type { Athlete } from "../routes/marshal";
import AthleteRow from "./AthleteRow";

interface MarshalTableProps {
  orderedAthletes: Athlete[];
  currentPlatformId: string | null;
  nextPlatformId: string | null;
  currentAttempt: "snatch" | "cj" | undefined;
  getCurrentPlan: (athlete: Athlete, attemptType: "snatch" | "cj") => { weight: number; attemptNum: number; isFinished: boolean };
  localWeights: Record<string, string>;
  onInputChange: (athleteId: string, field: string, val: string) => void;
  onSaveToDatabase: (athleteId: string, field: string) => void;
  isUnlocked: boolean; // Odbieramy props z komponentu nadrzędnego
}

export default function MarshalTable({
  orderedAthletes,
  currentPlatformId,
  nextPlatformId,
  currentAttempt,
  getCurrentPlan,
  localWeights,
  onInputChange,
  onSaveToDatabase,
  isUnlocked,
}: MarshalTableProps) {
  return (
    <div className="w-full overflow-x-auto bg-zinc-950/50 border border-white/5 rounded-xl shadow-2xl">
      <table className="w-full text-left border-collapse min-w-[1000px]">
        <thead>
          <tr className="border-b border-white/10 text-zinc-500 text-[11px] font-black tracking-wider uppercase bg-zinc-950/80">
            <th className="p-4 w-16 text-center">Lot</th>
            <th className="p-4 w-64">Nazwisko i Imię</th>
            <th className="p-4 w-48">Klub</th>
            <th className="p-4 text-center text-blue-400 bg-blue-500/5 border-x border-white/5" colSpan={3}>Rwanie (Snatch)</th>
            <th className="p-4 text-center text-purple-400 bg-purple-500/5 border-r border-white/5" colSpan={3}>Podrzut (Clean & Jerk)</th>
            <th className="p-4 text-right text-amber-500">Live Total</th>
          </tr>
        </thead>
        <tbody>
          {orderedAthletes.map((athlete) => {
            const isPlatform = athlete.id === currentPlatformId;
            const isNext = athlete.id === nextPlatformId;
            
            // Obliczamy bieżący krok zawodnika dla podświetleń wizualnych
            const plan = currentAttempt ? getCurrentPlan(athlete, currentAttempt) : { attemptNum: 1, isFinished: false };

            return (
              <AthleteRow
                key={athlete.id}
                athlete={athlete}
                isPlatform={isPlatform}
                isNext={isNext}
                currentAttempt={currentAttempt}
                activeAttemptNum={plan.attemptNum}
                isFinished={plan.isFinished}
                localWeights={localWeights}
                onInputChange={onInputChange}
                onSaveToDatabase={onSaveToDatabase}
                isUnlocked={isUnlocked} // Przekazujemy dalej do wiersza
              />
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
