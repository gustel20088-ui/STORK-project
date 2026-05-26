// app/layouts/AdminLayout.tsx
import { Link, Outlet, useLocation, useNavigate } from "react-router";
import { useEffect, useState } from "react";

const navItems = [
  { path: "/admin/create", label: "Zawody" },
  { path: "/admin/athletes", label: "Zawodnicy" },
  { path: "/admin/groups", label: "Grupy" },
  { path: "/admin/results", label: "Wyniki" },
];

export default function AdminLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const [hasCompetition, setHasCompetition] = useState<boolean | null>(null);

  const checkComp = async () => {
    try {
      const res = await fetch("http://localhost:3001/competition");
      const data = await res.json();
      
      // Jeżeli w bazie obiekt jest pusty, nie ma nazwy lub faza nie jest ustawiona
      if (!data || !data.name || data.name.trim() === "") {
        setHasCompetition(false);
        if (location.pathname !== "/admin/create") {
          navigate("/admin/create");
        }
      } else {
        setHasCompetition(true);
      }
    } catch {
      setHasCompetition(false);
      if (location.pathname !== "/admin/create") {
        navigate("/admin/create");
      }
    }
  };

  useEffect(() => {
    checkComp();
  }, [location.pathname]);

  if (hasCompetition === null) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center font-black uppercase text-xs tracking-widest text-zinc-500 animate-pulse">
        Weryfikacja instancji bazy danych...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white flex flex-col antialiased">
      <header className="bg-[#050505] border-b border-white/10 px-8 py-5 flex items-center gap-6 select-none">
        <Link to="/select-role" className="text-zinc-500 hover:text-white text-xs font-black uppercase tracking-wider transition-colors">
          ← Wstecz
        </Link>
        <div className="h-4 w-[1px] bg-white/10" />
        <h1 className="font-[1000] uppercase tracking-tighter italic text-xl">
          STORK <span className="text-amber-500 not-italic font-sans text-xs font-black tracking-widest ml-1">PANEL</span>
        </h1>
        
        <nav className="flex gap-1.5 ml-auto">
          {navItems.map((item) => {
            const isDisabled = !hasCompetition && item.path !== "/admin/create";
            const isActive = location.pathname === item.path;
            
            return (
              <Link
                key={item.path}
                to={isDisabled ? "#" : item.path}
                onClick={(e) => isDisabled && e.preventDefault()}
                className={`px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                  isDisabled 
                    ? "opacity-25 cursor-not-allowed text-zinc-600" 
                    : isActive
                      ? "bg-white text-black font-[1000] shadow-xl scale-[1.02]"
                      : "text-zinc-400 hover:text-white hover:bg-white/5"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>

      <main className="flex-1 bg-black">
        <Outlet context={{ onCompUpdated: checkComp }} />
      </main>
    </div>
  );
}