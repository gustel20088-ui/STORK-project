import { useState, useEffect } from "react";
import { getAthletes, type Athlete } from "../../api";

const calculateSinclair = (total: number, bodyweight: number, gender: "M" | "W", table: string): number => {
  if (!total || !bodyweight) return 0;
  
  // Współczynniki zależne od tabeli wybranej w Sercu Systemu
  const isSenior2025 = table === "SENIOR_2025";
  const A_M = isSenior2025 ? 0.722762521 : 0.751241;
  const b_M = isSenior2025 ? 193.614 : 175.508;
  const A_W = isSenior2025 ? 0.783451429 : 0.821342;
  const b_W = isSenior2025 ? 153.657 : 132.841;

  const A = gender === "M" ? A_M : A_W;
  const b = gender === "M" ? b_M : b_W;

  if (bodyweight >= b) return total;

  const X = Math.log10(bodyweight / b);
  const factor = Math.pow(10, A * Math.pow(X, 2));
  return parseFloat((total * factor).toFixed(2));
};

export default function AdminResults() {
  const [athletes, setAthletes] = useState<Athlete[]>([]);
  const [compTable, setCompTable] = useState("SENIOR_2025");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      getAthletes(),
      fetch("http://localhost:3001/competition").then(r => r.json())
    ]).then(([athletesData, compData]) => {
      if (Array.isArray(athletesData)) setAthletes(athletesData);
      if (compData?.sinclairTable) setCompTable(compData.sinclairTable);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const processed = athletes.map(a => {
    const bestSnatch = a.snatchResult || 0;
    const bestJerk = a.cjResult || 0;
    const totalScore = bestSnatch + bestJerk;
    const sinclair = a.bodyweight ? calculateSinclair(totalScore, a.bodyweight, a.gender, compTable) : 0;

    return {
      ...a,
      computedSnatch: bestSnatch,
      computedJerk: bestJerk,
      computedTotal: totalScore,
      sinclairPoints: sinclair
    };
  }).sort((a, b) => (b.sinclairPoints || 0) - (a.sinclairPoints || 0));

  if (loading) {
    return (
      <div className="h-screen w-full flex items-center justify-center font-black uppercase text-xs tracking-widest text-zinc-500 animate-pulse bg-black">
        Generowanie Klasyfikacji Ogólnej...
      </div>
    );
  }

  return (
    <div className="p-8 bg-black text-white min-h-screen font-sans animate-in fade-in duration-300">
      <div className="mb-10 flex justify-between items-end">
        <div>
          <h2 className="text-3xl font-[1000] uppercase tracking-tighter italic">Klasyfikacja Generalna (Sinclair)</h2>
          <p className="text-[9px] font-black tracking-widest text-zinc-500 uppercase mt-1">
            Oficjalne zestawienie wyników na podstawie współczynnika {compTable === "SENIOR_2025" ? "IWF 2025" : "Melzer Masters"}
          </p>
        </div>
        <span className="text-[10px] font-mono font-bold bg-zinc-900 border border-white/5 text-zinc-400 px-3 py-1.5 rounded-xl">
          Aktywny przelicznik: <span className="text-amber-500 font-black">{compTable}</span>
        </span>
      </div>

      <div className="bg-[#050505] border border-white/5 rounded-[2.5rem] overflow-hidden shadow-2xl">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-white/5 text-zinc-500 text-[9px] font-black uppercase tracking-widest bg-zinc-950/40">
              <th className="px-8 py-5 text-center w-20">Miejsce</th>
              <th className="px-8 py-5">Zawodnik</th>
              <th className="px-8 py-5 text-center">Grupa i Kat.</th>
              <th className="px-8 py-5 text-cyan-400">Rwanie</th>
              <th className="px-8 py-5 text-purple-400">Podrzut</th>
              <th className="px-8 py-5 text-amber-500">Dwubój</th>
              <th className="px-8 py-5 text-right pr-12 text-white">Punkty Sinclaira</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5 font-medium text-sm">
            {processed.map((a, idx) => {
              const isPodium = idx < 3;
              const medalColor = idx === 0 ? "text-amber-400" : idx === 1 ? "text-zinc-300" : "text-amber-700";
              
              return (
                <tr key={a.id} className="hover:bg-white/[0.005] transition-colors">
                  <td className="px-8 py-5 text-center">
                    <span className={`text-xl font-[1000] font-mono italic ${isPodium ? medalColor : "text-zinc-600"}`}>
                      {idx + 1}
                    </span>
                  </td>
                  <td className="px-8 py-5">
                    <div className="text-base font-black text-white">{a.name}</div>
                    <div className="text-[9px] text-zinc-500 uppercase tracking-wider mt-0.5">{a.club || "Niezrzeszony"}</div>
                  </td>
                  <td className="px-8 py-5 text-center">
                    <div className="text-xs text-white flex items-center justify-center gap-1.5">
                      <span className="bg-white/5 text-zinc-400 px-1.5 py-0.5 text-[9px] font-black rounded border border-white/5">GR. {a.group || "A"}</span>
                      <span className="font-bold text-zinc-300">{a.category}</span>
                    </div>
                    <div className="text-[9px] font-mono text-zinc-500 mt-1">
                      {a.bodyweight ? `${a.bodyweight.toFixed(2)} KG` : "Brak wagi"}
                    </div>
                  </td>
                  <td className="px-8 py-5 text-cyan-400 font-mono font-bold text-base">{a.computedSnatch} KG</td>
                  <td className="px-8 py-5 text-purple-400 font-mono font-bold text-base">{a.computedJerk} KG</td>
                  <td className="px-8 py-5 text-xl text-amber-500 font-mono font-black">{a.computedTotal} KG</td>
                  <td className="px-8 py-5 text-right pr-12 font-mono text-xl font-[1000] text-white tracking-tight">
                    {a.sinclairPoints.toFixed(2)} pkt
                  </td>
                </tr>
              );
            })}
            {processed.length === 0 && (
              <tr>
                <td colSpan={7} className="text-center p-12 text-zinc-600 font-black uppercase tracking-widest text-[10px]">
                  Brak wyników do wyświetlenia. Poczekaj na zaliczenie podejść na pomoście.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}