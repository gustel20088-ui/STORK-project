import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router";

const roles = [
  { path: "/admin/athletes", label: "Admin", description: "Zarządzaj listą startową", icon: "⚙️", color: "bg-slate-800" },
  { path: "/weigh-in", label: "Ważenie", description: "Rejestracja wagi", icon: "⚖️", color: "bg-blue-900" },
  { path: "/timekeeper", label: "time keeper", description: "Ekran wyświetlacza czasu", icon: "⏱️", color: "bg-red-950" },
  { path: "/judges/control", label: "Sędziowie", description: "Panel sędziowski", icon: "⚖️", color: "bg-fuchsia-900" },
  { path: "/timer-control", label: "Przebieg zawodów", description: "Panel sterowania czasem i przerwami", icon: "🛠️", color: "bg-red-900" },
  { path: "/marshal", label: "Marszałek", description: "Kolejność podejść", icon: "📋", color: "bg-green-900" },
  { path: "/warmup", label: "Rozgrzewka", description: "Ekran na rozgrzewkową", icon: "🏋️‍♂️", color: "bg-orange-900" },
  { path: "/platform", label: "Pomost startowy", description: "Ekran główny", icon: "🏋️", color: "bg-purple-900" },
  { path: "/audience", label: "Widownia", description: "Tabela wyników", icon: "📊", color: "bg-zinc-800" },
];

export default function SelectRole() {
  const [competition, setCompetition] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    fetch("http://localhost:3001/competition")
      .then((res) => res.json())
      .then((data) => {
        if (data && data.name && data.name.trim() !== "") {
          setCompetition(data);
        } else {
          setCompetition(null);
        }
        setLoading(false);
      })
      .catch((err) => {
        console.error("Błąd ładowania statusu turnieju:", err);
        setCompetition(null);
        setLoading(false);
      });
  }, []);

  if (loading) {
    return (
      <div className="h-screen w-full flex items-center justify-center font-black uppercase text-xs tracking-widest text-zinc-500 animate-pulse bg-black">
        Inicjalizacja systemu modułów STORK...
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-black text-white flex flex-col items-center justify-center p-8 select-none">
      {!competition ? (
        /* WIDOK BLOKADY: Gdy baza jest pusta, wymuszamy przejście do pełnego konfiguratora admina */
        <div className="max-w-md w-full bg-[#0a0a0a] border border-white/5 rounded-[2.5rem] p-10 text-center shadow-2xl animate-in fade-in zoom-in-95 duration-300 relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-b from-amber-500/5 to-transparent pointer-events-none" />
          
          <div className="w-16 h-16 bg-amber-500/10 border border-amber-500/20 rounded-2xl flex items-center justify-center text-2xl mx-auto mb-6">
            🔒
          </div>
          
          <h2 className="text-2xl font-[1000] tracking-tighter uppercase italic text-white">System Zablokowany</h2>
          <p className="text-zinc-500 uppercase font-black tracking-widest text-[9px] mt-2 leading-relaxed">
            Silnik bazy danych nie wykrył żadnej aktywnej instancji zawodów. 
          </p>
          
          <div className="bg-zinc-950 p-4 rounded-xl border border-white/5 my-6 text-left">
            <p className="text-[11px] font-medium text-zinc-400 leading-normal">
              Aby odblokować moduły operacyjne (Ważenie, Marszałek, Pomost), należy najpierw założyć turniej i zdefiniować parametry sędziowskie IWF w panelu głównym.
            </p>
          </div>

          <button 
            onClick={() => navigate("/admin/create")}
            className="w-full bg-white text-black font-[1000] py-4 rounded-xl uppercase tracking-widest hover:bg-zinc-200 transition-all active:scale-95 cursor-pointer text-xs"
          >
            Skonfiguruj w panelu admina →
          </button>
        </div>
      ) : (
        /* WIDOK STANDARDOWY: Lista ról gdy zawody są aktywne */
        <div className="w-full max-w-6xl animate-in fade-in slide-in-from-bottom-4 duration-300">
          <div className="text-center mb-16">
            <h2 className="text-5xl font-[1000] italic uppercase tracking-tighter">Wybierz Moduł</h2>
            <p className="text-amber-500 uppercase font-black tracking-[0.3em] text-[10px] mt-2">
              Aktywna instancja: {competition.name} ({competition.location})
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 w-full">
            {roles.map((role) => (
              <Link
                key={role.path}
                to={role.path}
                className={`${role.color} rounded-[2rem] p-8 flex flex-col gap-3 border border-white/5 hover:scale-105 transition-all hover:shadow-2xl group`}
              >
                <span className="text-5xl mb-2 group-hover:animate-bounce">{role.icon}</span>
                <h3 className="text-2xl font-[1000] uppercase tracking-tight group-hover:text-amber-400 transition-colors">
                  {role.label}
                </h3>
                <p className="text-white/60 text-xs font-medium leading-relaxed">
                  {role.description}
                </p>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}