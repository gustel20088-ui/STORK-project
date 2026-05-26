import { useOutletContext } from "react-router";
import type { Athlete, Competition, Session } from "../api";
import { updateCompetition } from "../api";

export default function Dashboard() {
  const data = useOutletContext<{
    athletes: Athlete[];
    competition: Competition;
    session: Session;
  }>();

  if (!data) return <div className="flex items-center justify-center h-full italic opacity-20 text-4xl font-black">Ładowanie...</div>;

  const { athletes, competition } = data;

  const setOnPlatform = async (athleteId: string) => {
    try {
      await updateCompetition({
        currentAthleteId: athleteId,
        phase: "competition"
      });
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-12">
      <header className="flex justify-between items-center bg-white/5 p-8 rounded-[2.5rem] border border-white/10">
        <div>
          <h1 className="text-5xl font-[1000] tracking-tighter uppercase italic text-amber-500 leading-none">
            Lista Startowa
          </h1>
          <p className="text-white/30 font-bold uppercase tracking-[0.4em] text-[10px] mt-3">
            Zarządzanie kolejnością podejść
          </p>
        </div>
        <div className="text-right">
           <div className="text-[10px] font-black text-white/20 uppercase tracking-widest mb-1">Aktualna Faza</div>
           <div className="bg-amber-500 text-black px-6 py-2 rounded-full font-[1000] uppercase italic text-sm shadow-[0_0_30px_rgba(245,158,11,0.2)]">
             {competition.phase === 'competition' ? 'Zawody w toku' : 'Przygotowanie'}
           </div>
        </div>
      </header>

      <section className="space-y-3">
        <div className="grid grid-cols-12 px-10 text-[10px] font-black uppercase text-white/20 tracking-[0.3em]">
          <div className="col-span-1">Lot</div>
          <div className="col-span-5">Zawodnik</div>
          <div className="col-span-2 text-center text-blue-400">Rwanie</div>
          <div className="col-span-2 text-center text-purple-400">Podrzut</div>
          <div className="col-span-2 text-right">Zarządzaj</div>
        </div>

        {athletes.sort((a, b) => a.lotNumber - b.lotNumber).map((athlete) => (
          <div 
            key={athlete.id}
            className={`grid grid-cols-12 items-center px-8 py-4 rounded-[2rem] border transition-all duration-500 ${
              competition.currentAthleteId === athlete.id 
              ? 'bg-amber-500 border-amber-500 text-black shadow-[0_0_50px_rgba(245,158,11,0.2)] scale-[1.02] z-10' 
              : 'bg-white/5 border-white/5 hover:border-white/20'
            }`}
          >
            <div className={`col-span-1 font-[1000] text-2xl italic ${competition.currentAthleteId === athlete.id ? 'text-black/40' : 'text-white/10'}`}>
              #{athlete.lotNumber}
            </div>
            
            <div className="col-span-5 flex items-center gap-4">
              <div className={`w-12 h-12 rounded-xl overflow-hidden border ${competition.currentAthleteId === athlete.id ? 'border-black/20' : 'border-white/10'} bg-black`}>
                {athlete.imageUrl ? <img src={athlete.imageUrl} className="w-full h-full object-cover" alt="" /> : <div className="w-full h-full opacity-10 flex items-center justify-center text-[8px] font-black">NO PIC</div>}
              </div>
              <div>
                <div className="font-[1000] text-xl uppercase italic tracking-tight leading-none">{athlete.name}</div>
                <div className={`text-[10px] font-bold uppercase tracking-widest mt-1 ${competition.currentAthleteId === athlete.id ? 'text-black/60' : 'text-amber-500/50'}`}>{athlete.club}</div>
              </div>
            </div>

            <div className="col-span-2 flex justify-center gap-2 font-black italic">
              <span className={competition.currentAthleteId === athlete.id ? 'bg-black/10 px-2 rounded' : 'text-white'}>{athlete.snatch1}</span>
              <span className="opacity-30 text-xs">{athlete.snatch2 || '—'}</span>
            </div>

            <div className="col-span-2 flex justify-center gap-2 font-black italic">
              <span className={competition.currentAthleteId === athlete.id ? 'bg-black/10 px-2 rounded' : 'text-white'}>{athlete.cj1}</span>
              <span className="opacity-30 text-xs">{athlete.cj2 || '—'}</span>
            </div>

            <div className="col-span-2 text-right">
              <button 
                onClick={() => setOnPlatform(athlete.id)}
                className={`px-6 py-3 rounded-xl text-[10px] font-black uppercase transition-all tracking-widest ${
                  competition.currentAthleteId === athlete.id
                  ? 'bg-black text-amber-500 shadow-xl ring-2 ring-black/20'
                  : 'bg-white text-black hover:bg-amber-500 active:scale-95'
                }`}
              >
                {competition.currentAthleteId === athlete.id ? 'NA POMOŚCIE' : 'WYWOŁAJ'}
              </button>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
