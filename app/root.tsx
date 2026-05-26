import { Outlet, Scripts, ScrollRestoration, Meta, Links, Link, useLocation } from "react-router";
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from "@tanstack/react-query";
import { getCompetition } from "./api"; // Upewnij się, że ścieżka do api.ts jest poprawna
import { useTimerTimeoutMonitor } from "./hooks/useApi";
import "./app.css";

// Instancja klienta React Query poza komponentem
const queryClient = new QueryClient();

// Komponent Sidebaru monitorującego stan systemu w sieci LAN
function SystemSidebar() {
  const queryClient = useQueryClient();

  // Automatyczne pobieranie stanu zawodów co 2 sekundy w tle
  const { data: competition, error } = useQuery({
    queryKey: ["competition", "1"],
    queryFn: () => getCompetition("1"),
    refetchInterval: 2000, 
  });

  // Funkcja awaryjnego resetu / twardego odświeżenia połączenia
  const handleSystemRefresh = () => {
    queryClient.invalidateQueries();
    window.location.reload();
  };

  // Mapowanie angielskich nazw faz z bazy na polskie statusy
  const getPhaseLabel = (phase: string) => {
    switch (phase) {
      case "setup": 
        return { text: "Konfiguracja", color: "text-blue-400 bg-blue-500/10 border-blue-500/20" };
      case "weighin": 
        return { text: "Ważenie zawodników", color: "text-amber-400 bg-amber-500/10 border-amber-500/20" };
      case "active":
      case "competition": 
        return { text: "Trwają zawody (LIVE)", color: "text-red-500 bg-red-500/10 border-red-500/30 animate-pulse" };
      case "finished": 
        return { text: "Zakończone", color: "text-green-400 bg-green-500/10 border-green-500/20" };
      default: 
        return { text: "Status Nieznany", color: "text-zinc-500 bg-zinc-500/10 border-zinc-500/20" };
    }
  };

  const phaseInfo = competition?.phase 
    ? getPhaseLabel(competition.phase) 
    : { text: "Brak połączenia", color: "text-zinc-600 bg-zinc-900 border-zinc-800" };

  return (
    <aside className="w-80 border-r border-white/10 bg-[#050505] flex flex-col z-50 text-white select-none">
      {/* LOGO I NAZWA SYSTEMU */}
      <div className="p-6 border-b border-white/10 flex flex-col gap-1">
        <div className="flex items-center gap-2">
          <span className="text-2xl">🦅</span>
          <h2 className="text-2xl font-[1000] tracking-tighter italic text-white uppercase">
            STORK <span className="text-zinc-500 font-medium font-sans not-italic text-xs tracking-widest ml-1">v1.0</span>
          </h2>
        </div>
        <p className="text-[9px] font-black tracking-[0.3em] text-zinc-600 uppercase">
          Weightlifting Comp System
        </p>
      </div>

      {/* STATUS I MONITOR SIECIOWY */}
      <div className="p-6 flex-1 flex flex-col gap-6">
        
        {/* Sekcja: Stan Systemu */}
        <div className="flex flex-col gap-2.5">
          <label className="text-[10px] font-black uppercase tracking-widest text-zinc-500">
            Aktualny stan systemu
          </label>
          <div className={`p-4 rounded-xl border font-bold text-xs uppercase tracking-wide flex items-center gap-2.5 ${phaseInfo.color}`}>
            <span className="w-2 h-2 rounded-full bg-current" />
            {phaseInfo.text}
          </div>
        </div>

        {/* Sekcja: Szczegóły aktywnej sesji */}
        {competition?.name ? (
          <div className="flex flex-col gap-4 bg-zinc-950/60 p-4 rounded-2xl border border-white/5">
            <div className="flex flex-col gap-1">
              <span className="text-[9px] font-black uppercase tracking-widest text-zinc-600">Aktywne Zawody</span>
              <span className="text-sm font-extrabold text-zinc-200 truncate uppercase italic">{competition.name}</span>
            </div>
            
            <div className="flex flex-col gap-1">
              <span className="text-[9px] font-black uppercase tracking-widest text-zinc-600">Miejsce akcji</span>
              <span className="text-xs font-bold text-zinc-400 uppercase">{competition.location || "Nieokreślone"}</span>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/5">
              <div className="flex flex-col gap-0.5">
                <span className="text-[8px] font-black uppercase tracking-widest text-zinc-600">Grupa</span>
                <span className="text-xs font-black text-amber-500 font-mono">
                  {competition.groupName || competition.groups || "A"}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-[8px] font-black uppercase tracking-widest text-zinc-600">Boj</span>
                <span className="text-xs font-black text-cyan-400 uppercase italic">
                  {competition.currentAttempt === "snatch" ? "Rwanie" : "Podrzut"}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-zinc-950/40 p-4 rounded-2xl border border-white/5 text-center py-6">
            <span className="text-xs font-bold text-zinc-600 uppercase tracking-wider block">System oczekuje na inicjalizację</span>
          </div>
        )}

        {/* Status połączenia z serwerem bazodanowym */}
        <div className="mt-auto flex flex-col gap-2">
          <div className="flex justify-between items-center bg-zinc-950 p-3 rounded-xl border border-white/5 text-[11px]">
            <span className="text-zinc-500 font-bold">HOST LAN:</span>
            <span className="font-mono text-zinc-400 font-bold">localhost:3001</span>
          </div>
          {error && (
            <div className="p-3 bg-red-950/40 border border-red-900/50 rounded-xl text-[10px] text-red-400 font-medium text-center">
              ⚠️ Brak odpowiedzi bazy danych! Sprawdź połączenie LAN.
            </div>
          )}
        </div>
      </div>

      {/* PRZYCISK AWARYJNEGO ODŚWIEŻENIA */}
      <div className="p-6 border-t border-white/10 bg-zinc-950/40">
        <button
          onClick={handleSystemRefresh}
          className="w-full bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white font-black py-4 px-4 rounded-xl text-xs uppercase tracking-widest transition-all border border-white/5 hover:border-white/10 active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2"
        >
          🔄 Odśwież system (LAN)
        </button>
      </div>
    </aside>
  );
}

function CompetitionEngineMonitor() {
  useTimerTimeoutMonitor();
  return null;
}

// Główny komponent aplikacji
export default function App() {
  const location = useLocation();
  
  // Sidebar pokazuje się na wskazanych ścieżkach administracyjnych i wyboru ról
  const showSidebar = ["/select-role", "/dashboard", "/weigh-in", "/admin"].some(path => 
    location.pathname.startsWith(path)
  );

  return (
    <html lang="pl">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
        <Links />
      </head>
      <body className="bg-black text-white antialiased flex h-screen overflow-hidden">
        <QueryClientProvider client={queryClient}>
          <CompetitionEngineMonitor />
          {showSidebar && <SystemSidebar />}

          <main className="flex-1 relative overflow-y-auto bg-black">
            <div className={showSidebar ? "p-16 max-w-7xl mx-auto" : "h-screen"}>
              <Outlet />
            </div>
          </main>
        </QueryClientProvider>
        
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}
