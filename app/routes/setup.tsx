import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router";

export default function SetupCompetition() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);

  // Sprawdzamy stan prosto z bazy na wypadek, gdyby context był pusty
  useEffect(() => {
    fetch("http://localhost:3001/competition")
      .then((res) => res.json())
      .then((data) => {
        // Jeśli zawody mają już nazwę, uciekamy stąd do wyboru ról
        if (data && data.name) {
          navigate("/select-role");
        } else {
          setLoading(false);
        }
      })
      .catch(() => setLoading(false));
  }, [navigate]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    
    try {
      const res = await fetch("http://localhost:3001/competition", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.get("name") as string,
          location: formData.get("location") as string,
          date: formData.get("date") as string,
          phase: "weighin" // Od razu przechodzimy do fazy ważenia
        })
      });

      if (res.ok) {
        // Po udanym zapisie przekierowujemy do wyboru modułów
        window.location.href = "/select-role";
      } else {
        alert("Serwer bazy danych zwrócił błąd.");
      }
    } catch (error) {
      alert("Błąd połączenia z API (localhost:3001). Upewnij się, że json-server działa.");
    }
  };

  if (loading) {
    return (
      <div className="h-screen bg-black flex items-center justify-center animate-pulse">
        <span className="text-[10px] font-black uppercase tracking-[0.5em] text-white/20">
          Ładowanie struktury STORK...
        </span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white flex items-center justify-center p-6 italic select-none">
      <div className="max-w-xl w-full animate-in slide-in-from-bottom-4 duration-500">
        
        <div className="text-center mb-8">
          <h1 className="text-7xl font-[1000] tracking-tighter italic leading-none text-white">
            STORK<span className="text-amber-500">.</span>
          </h1>
          <p className="text-[10px] font-black uppercase tracking-[0.4em] text-white/30 mt-3">
            Kreator Nowej Instancji Zawodów
          </p>
        </div>

        <form onSubmit={handleSubmit} className="bg-[#050505] rounded-[2.5rem] p-10 flex flex-col gap-8 border border-white/10 shadow-2xl">
          <div className="flex flex-col gap-3">
            <label className="text-[10px] font-black uppercase tracking-widest text-white/30 ml-4">Nazwa zawodów</label>
            <input 
              name="name" 
              required 
              className="bg-white/5 border border-white/10 p-5 rounded-2xl focus:border-amber-500 transition-all text-xl font-bold italic outline-none text-white" 
              placeholder="np. MISTRZOSTWA ŚLĄSKA 2026"
            />
          </div>

          <div className="grid grid-cols-2 gap-6">
            <div className="flex flex-col gap-3">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/30 ml-4">Lokalizacja</label>
              <input 
                name="location" 
                required 
                className="bg-white/5 border border-white/10 p-5 rounded-2xl outline-none focus:border-amber-500 transition-all text-white" 
                placeholder="np. Katowice" 
              />
            </div>
            <div className="flex flex-col gap-3">
              <label className="text-[10px] font-black uppercase tracking-widest text-white/30 ml-4">Data</label>
              <input 
                name="date" 
                type="date" 
                required 
                className="bg-white/5 border border-white/10 p-5 rounded-2xl outline-none focus:border-amber-500 transition-all text-white" 
              />
            </div>
          </div>

          <button type="submit" className="bg-white text-black font-[1000] py-6 rounded-2xl uppercase tracking-widest hover:bg-amber-400 transition-all active:scale-95 cursor-pointer mt-2 text-sm">
            Uruchom Silnik Zawodów →
          </button>
        </form>
      </div>
    </div>
  );
}