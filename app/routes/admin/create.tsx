import { useState, useEffect } from "react";
import { useOutletContext } from "react-router";

export default function AdminDashboard() {
  const context = useOutletContext<{ onCompUpdated?: () => void }>();
  const [competition, setCompetition] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    location: "",
    date: new Date().toISOString().split("T")[0],
    startTime: "10:00",
    category: "ALL",
    groups: "A",
    breakDurationMinutes: 15,
    sinclairTable: "SENIOR_2025",
    refereeCenter: "",
    refereeLeft: "",
    refereeRight: "",
    secretaryName: "",
    timerStandardSeconds: 60,
    timerConsecutiveSeconds: 120,
    isWeighInLocked: false,
    phase: "setup"
  });

  const fetchCompetitionData = async () => {
    try {
      const res = await fetch("http://localhost:3001/competition");
      const data = await res.json();
      if (data && data.name && data.name.trim() !== "") {
        setCompetition(data);
        setFormData(data);
      } else {
        setCompetition(null);
      }
    } catch (err) {
      console.error("Błąd pobierania danych sesji:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCompetitionData();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("http://localhost:3001/competition", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      if (res.ok) {
        const updated = await res.json();
        setCompetition(updated);
        setIsEditing(false);
        if (context?.onCompUpdated) context.onCompUpdated();
      }
    } catch (err) {
      console.error("Błąd zapisu zawodów:", err);
    }
  };

  const handlePhaseChange = async (newPhase: string) => {
    const updatedData = { ...formData, phase: newPhase };
    try {
      const res = await fetch("http://localhost:3001/competition", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updatedData),
      });
      if (res.ok) {
        setCompetition(updatedData);
        setFormData(updatedData);
        if (context?.onCompUpdated) context.onCompUpdated();
      }
    } catch (err) {
      console.error("Błąd zmiany fazy:", err);
    }
  };

  const handleExport = async () => {
    try {
      const res = await fetch("http://localhost:3001/athletes");
      const athletes = await res.json();
      const dataToExport = { competition, athletes };
      
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(dataToExport, null, 2));
      const downloadAnchorNode = document.createElement('a');
      downloadAnchorNode.setAttribute("href", dataStr);
      downloadAnchorNode.setAttribute("download", `${competition?.name || 'zawody'}_backup.json`);
      document.body.appendChild(downloadAnchorNode); 
      downloadAnchorNode.click();
      downloadAnchorNode.remove();
    } catch (error) {
      console.error("Błąd eksportu danych:", error);
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const importedData = JSON.parse(event.target?.result as string);
        if (importedData.competition && importedData.athletes) {
          await fetch("http://localhost:3001/competition", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(importedData.competition),
          });

          alert("Baza została pomyślnie zaimportowana!");
          fetchCompetitionData();
          if (context?.onCompUpdated) context.onCompUpdated();
        }
      } catch (err) {
        alert("Błąd podczas odczytu pliku JSON.");
      }
    };
    reader.readAsText(file);
  };

  const handleResetCompetitionWithBackup = async () => {
    const confirmFirst = confirm(
      "⚠️ UWAGA! Czy na pewno chcesz CAŁKOWICIE WYKASOWAĆ obecne zawody?\n\n" +
      "Ta akcja usunie wszystkich zawodników, grupy i wyczyści konfigurację.\n" +
      "System AUTOMATYCZNIE pobierze pełną kopię zapasową pliku JSON."
    );
    
    if (!confirmFirst) return;

    try {
      // 1. Pobieramy pełny stan komponentów z bazy danych do stworzenia kopii zapasowej
      const athletesRes = await fetch("http://localhost:3001/athletes");
      const athletesData = await athletesRes.json();
      const groupsRes = await fetch("http://localhost:3001/groups");
      const groupsData = await groupsRes.json();

      const fullBackup = {
        competition,
        athletes: athletesData,
        groups: groupsData
      };

      // 2. Automatyczne generowanie i wymuszenie pobrania pliku backupu JSON
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(fullBackup, null, 2));
      const downloadAnchor = document.createElement("a");
      downloadAnchor.setAttribute("href", dataStr);
      downloadAnchor.setAttribute("download", `STORK_RESET_BACKUP_${competition?.name || "ZAWODY"}.json`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();

      // 3. Przywracanie domyślnych, czystych wartości w konfiguracji zawodów (Krok 1)
      await fetch("http://localhost:3001/competition", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "",
          location: "",
          date: new Date().toISOString().split("T")[0],
          startTime: "10:00",
          category: "ALL",
          groups: "A",
          breakDurationMinutes: 15,
          sinclairTable: "SENIOR_2025",
          refereeCenter: "",
          refereeLeft: "",
          refereeRight: "",
          secretaryName: "",
          timerStandardSeconds: 60,
          timerConsecutiveSeconds: 120,
          isWeighInLocked: false,
          phase: "setup"
        }),
      });

      // Usuwamy kaskadowo wszystkich zawodników z bazy danych
      if (Array.isArray(athletesData)) {
        await Promise.all(athletesData.map(a => fetch(`http://localhost:3001/athletes/${a.id}`, { method: "DELETE" }) ));
      }

      // Usuwamy wszystkie zdefiniowane grupy / loty startowe
      if (Array.isArray(groupsData)) {
        await Promise.all(groupsData.map(g => fetch(`http://localhost:3001/groups/${g.id}`, { method: "DELETE" }) ));
      }

      alert("Pomyślnie utworzono kopię zapasową i zresetowano zawody!");

      // Przeładowanie danych w interfejsie i powiadomienie kontekstu aplikacji
      fetchCompetitionData();
      if (context?.onCompUpdated) context.onCompUpdated();
    } catch (err) {
      console.error("Błąd podczas resetu bazy:", err);
      alert("Wystąpił błąd podczas czyszczenia bazy.");
    }
  };

  // Reszta kodu (renderowanie UI) znajduje się w dalszej części pliku...
  return (
    <div className="w-full space-y-12 animate-in fade-in duration-300">
      <div className="flex flex-col gap-2 border-b border-white/5 pb-6">
        <h2 className="text-5xl font-[1000] italic uppercase tracking-tighter text-white">
          Silnik <span className="text-amber-500">Zawodów</span>
        </h2>
        <p className="text-zinc-500 uppercase font-bold tracking-[0.2em] text-[10px]">
          Główny moduł konfiguracyjny IWF / Sekretariat standardu OWLCMS
        </p>
      </div>

      {!competition || isEditing ? (
        <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* LEWA KOLUMNA: PODSTAWY */}
          <div className="lg:col-span-2 space-y-8 bg-zinc-950/40 border border-white/5 rounded-[2rem] p-8">
            <h3 className="text-xs font-black uppercase tracking-widest text-amber-500 italic">1. Parametry Główne</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="flex flex-col gap-2">
                <label className="text-[9px] font-black uppercase tracking-wider text-zinc-400">Nazwa Turnieju</label>
                <input 
                  type="text" 
                  value={formData.name} 
                  onChange={e => setFormData({...formData, name: e.target.value.toUpperCase()})}
                  className="bg-black border border-white/10 rounded-xl p-4 font-mono text-sm text-white focus:border-amber-500 outline-none transition-colors"
                  placeholder="NP. MISTRZOSTWA ŚLĄSKA JUNIORÓW"
                  required
                />
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-[9px] font-black uppercase tracking-wider text-zinc-400">Lokalizacja (Miasto)</label>
                <input 
                  type="text" 
                  value={formData.location} 
                  onChange={e => setFormData({...formData, location: e.target.value.toUpperCase()})}
                  className="bg-black border border-white/10 rounded-xl p-4 font-mono text-sm text-white focus:border-amber-500 outline-none transition-colors"
                  placeholder="NP. PIEKARY ŚLĄSKIE"
                  required
                />
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-[9px] font-black uppercase tracking-wider text-zinc-400">Data Rozpoczęcia</label>
                <input 
                  type="date" 
                  value={formData.date} 
                  onChange={e => setFormData({...formData, date: e.target.value})}
                  className="bg-black border border-white/10 rounded-xl p-4 font-mono text-sm text-white focus:border-amber-500 outline-none transition-colors"
                  required
                />
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-[9px] font-black uppercase tracking-wider text-zinc-400">Godzina Startu (Pierwsza Grupa)</label>
                <input 
                  type="time" 
                  value={formData.startTime} 
                  onChange={e => setFormData({...formData, startTime: e.target.value})}
                  className="bg-black border border-white/10 rounded-xl p-4 font-mono text-sm text-white focus:border-amber-500 outline-none transition-colors"
                  required
                />
              </div>
            </div>

            <div className="border-t border-white/5 pt-6 space-y-6">
              <h3 className="text-xs font-black uppercase tracking-widest text-blue-400 italic">2. Obsada Sędziowska i Tabele</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="flex flex-col gap-2">
                  <label className="text-[9px] font-black uppercase tracking-wider text-zinc-400">Sędzia Główny (Środek)</label>
                  <input 
                    type="text" 
                    value={formData.refereeCenter} 
                    onChange={e => setFormData({...formData, refereeCenter: e.target.value})}
                    className="bg-black border border-white/10 rounded-xl p-4 font-mono text-sm text-white focus:border-blue-500 outline-none transition-colors"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-[9px] font-black uppercase tracking-wider text-zinc-400">Sekretarz Zawodów</label>
                  <input 
                    type="text" 
                    value={formData.secretaryName} 
                    onChange={e => setFormData({...formData, secretaryName: e.target.value})}
                    className="bg-black border border-white/10 rounded-xl p-4 font-mono text-sm text-white focus:border-blue-500 outline-none transition-colors"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-[9px] font-black uppercase tracking-wider text-zinc-400">Sędzia Boczny (Lewy)</label>
                  <input 
                    type="text" 
                    value={formData.refereeLeft} 
                    onChange={e => setFormData({...formData, refereeLeft: e.target.value})}
                    className="bg-black border border-white/10 rounded-xl p-4 font-mono text-sm text-white focus:border-blue-500 outline-none transition-colors"
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <label className="text-[9px] font-black uppercase tracking-wider text-zinc-400">Sędzia Boczny (Prawy)</label>
                  <input 
                    type="text" 
                    value={formData.refereeRight} 
                    onChange={e => setFormData({...formData, refereeRight: e.target.value})}
                    className="bg-black border border-white/10 rounded-xl p-4 font-mono text-sm text-white focus:border-blue-500 outline-none transition-colors"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* PRAWA KOLUMNA: ZEGARY I SYSTEMY */}
          <div className="space-y-8 flex flex-col justify-between">
            <div className="bg-zinc-950/40 border border-white/5 rounded-[2rem] p-8 space-y-6">
              <h3 className="text-xs font-black uppercase tracking-widest text-purple-400 italic">3. Konfiguracja Zegarów IWF</h3>
              
              <div className="flex flex-col gap-2">
                <label className="text-[9px] font-black uppercase tracking-wider text-zinc-400">Czas podstawowy (sekundy)</label>
                <input 
                  type="number" 
                  value={formData.timerStandardSeconds} 
                  onChange={e => setFormData({...formData, timerStandardSeconds: parseInt(e.target.value) || 60})}
                  className="bg-black border border-white/10 rounded-xl p-4 font-mono text-sm text-white text-center focus:border-purple-500 outline-none transition-colors"
                />
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-[9px] font-black uppercase tracking-wider text-zinc-400">Podejścia po sobie (sekundy)</label>
                <input 
                  type="number" 
                  value={formData.timerConsecutiveSeconds} 
                  onChange={e => setFormData({...formData, timerConsecutiveSeconds: parseInt(e.target.value) || 120})}
                  className="bg-black border border-white/10 rounded-xl p-4 font-mono text-sm text-white text-center focus:border-purple-500 outline-none transition-colors"
                />
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-[9px] font-black uppercase tracking-wider text-zinc-400">Tabela przeliczeniowa</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setFormData({...formData, sinclairTable: "SENIOR_2025"})}
                    className={`p-3 rounded-xl font-black text-[10px] uppercase tracking-wider border transition-all ${formData.sinclairTable === "SENIOR_2025" ? "bg-amber-500 text-black border-amber-500" : "bg-black text-zinc-400 border-white/10"}`}
                  >
                    Sinclair 2025
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormData({...formData, sinclairTable: "MASTERS_MELZER"})}
                    className={`p-3 rounded-xl font-black text-[10px] uppercase tracking-wider border transition-all ${formData.sinclairTable === "MASTERS_MELZER" ? "bg-amber-500 text-black border-amber-500" : "bg-black text-zinc-400 border-white/10"}`}
                  >
                    Melzer (Masters)
                  </button>
                </div>
              </div>

              <div className="flex justify-between items-center bg-black/60 p-4 rounded-xl border border-white/5 mt-4">
                <div className="flex flex-col">
                  <span className="text-[9px] font-black uppercase tracking-wider text-white">Rejestracja Wagowa</span>
                  <span className="text-[10px] font-medium text-zinc-500">Status oficjalny PZPC</span>
                </div>
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, isWeighInLocked: !formData.isWeighInLocked })}
                  className={`text-[10px] font-black uppercase tracking-wide px-4 py-2 rounded-xl transition-all border ${
                    formData.isWeighInLocked
                      ? "bg-red-500/10 border-red-500/30 text-red-400"
                      : "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                  }`}
                >
                  {formData.isWeighInLocked ? "🔒 Zamknięta" : "🔓 Otwarta"}
                </button>
              </div>
            </div>

            <div className="flex gap-4">
              <button 
                type="button" 
                onClick={() => setIsEditing(false)} 
                className="w-1/3 bg-zinc-900 border border-white/5 hover:bg-zinc-800 text-zinc-400 font-black py-5 rounded-2xl uppercase tracking-widest text-[11px] transition-all"
              >
                Anuluj
              </button>
              <button 
                type="submit" 
                className="w-2/3 bg-white text-black hover:bg-amber-400 font-[1000] italic py-5 rounded-2xl uppercase tracking-widest text-xs transition-all shadow-xl active:scale-95"
              >
                Zapisz Konfigurację →
              </button>
            </div>
          </div>
        </form>
      ) : (
        /* KARTA AKTYWNYCH ZAWODÓW (PODGLĄD LIVE SYSTEMU) */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 bg-[#080808] border border-white/5 rounded-[2.5rem] p-10 flex flex-col justify-between shadow-2xl relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-96 h-96 bg-amber-500/5 rounded-full blur-[100px] pointer-events-none" />
            
            <div>
              <span className="bg-amber-500/10 border border-amber-500/20 text-amber-500 font-mono font-black tracking-widest text-[9px] px-3 py-1 rounded-md uppercase italic">
                Live Server Active
              </span>
              <h3 className="text-4xl font-[1000] uppercase tracking-tighter text-white mt-6 mb-2">{competition.name}</h3>
              <p className="text-zinc-500 font-mono text-xs uppercase tracking-wider flex items-center gap-2">
                📍 {competition.location} <span className="text-zinc-800">|</span> 📅 {competition.date} <span className="text-zinc-800">|</span> ⏱️ STAN: {competition.startTime}
              </p>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-10 pt-8 border-t border-white/5">
                <div className="bg-black/40 p-4 rounded-xl border border-white/5">
                  <div className="text-[8px] font-black text-zinc-600 uppercase tracking-widest">Sędzia Główny</div>
                  <div className="text-xs font-bold text-zinc-300 mt-1 truncate">{competition.refereeCenter || "—"}</div>
                </div>
                <div className="bg-black/40 p-4 rounded-xl border border-white/5">
                  <div className="text-[8px] font-black text-zinc-600 uppercase tracking-widest">Sekretarz</div>
                  <div className="text-xs font-bold text-zinc-300 mt-1 truncate">{competition.secretaryName || "—"}</div>
                </div>
                <div className="bg-black/40 p-4 rounded-xl border border-white/5">
                  <div className="text-[8px] font-black text-zinc-600 uppercase tracking-widest">Sędzia Lewy</div>
                  <div className="text-xs font-bold text-zinc-300 mt-1 truncate">{competition.refereeLeft || "—"}</div>
                </div>
                <div className="bg-black/40 p-4 rounded-xl border border-white/5">
                  <div className="text-[8px] font-black text-zinc-600 uppercase tracking-widest">Sędzia Prawy</div>
                  <div className="text-xs font-bold text-zinc-300 mt-1 truncate">{competition.refereeRight || "—"}</div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-4 mt-12 pt-6 border-t border-white/5">
              <button onClick={() => setIsEditing(true)} className="bg-zinc-900 hover:bg-zinc-800 border border-white/10 text-white px-8 py-4 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all">
                Edytuj Parametry
              </button>
              <button onClick={handleExport} className="bg-blue-600/10 border border-blue-500/20 hover:bg-blue-600 text-blue-400 hover:text-white px-8 py-4 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all">
                Eksport bazy (.JSON)
              </button>
              <label className="bg-emerald-600/10 border border-emerald-500/20 hover:bg-emerald-600 text-emerald-400 hover:text-white px-8 py-4 rounded-xl text-[10px] font-black uppercase tracking-widest cursor-pointer transition-all">
                Import bazy
                <input type="file" className="hidden" accept=".json" onChange={handleImport} />
              </label>
            </div>
          </div>

          {/* FAZY ZAWODÓW CONTROL */}
          <div className="bg-[#0c0c0c] border border-white/5 rounded-[2.5rem] p-8 flex flex-col justify-between shadow-xl">
            <div>
              <h3 className="text-[9px] font-black text-zinc-500 uppercase tracking-widest mb-6">Globalny Status Operacyjny</h3>
              
              <div className="space-y-4">
                {[
                  { id: "setup", label: "Wstępna Konfiguracja", color: "border-blue-500/30 text-blue-400" },
                  { id: "weighin", label: "Oficjalne Ważenie", color: "border-purple-500/30 text-purple-400" },
                  { id: "competition", label: "Zawody (LIVE NA POMOŚCIE)", color: "border-amber-500/40 text-amber-500" },
                  { id: "finished", label: "Zakończone i Zatwierdzone", color: "border-zinc-700 text-zinc-500" }
                ].map((phase) => {
                  const isActive = competition.phase === phase.id;
                  return (
                    <button
                      key={phase.id}
                      onClick={() => handlePhaseChange(phase.id)}
                      className={`w-full text-left p-4 rounded-xl font-mono text-xs flex items-center justify-between transition-all border ${
                        isActive 
                          ? "bg-white text-black font-black border-white" 
                          : "bg-black/40 text-zinc-400 border-white/5 hover:border-white/20"
                      }`}
                    >
                      <span className="uppercase tracking-wide">{phase.label}</span>
                      {isActive && <span className="text-[9px] font-[1000] bg-black text-white px-2 py-0.5 rounded italic">LIVE</span>}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* STREFA NIEBEZPIECZNA (DANGER ZONE) */}
            <div className="mt-8 pt-6 border-t border-red-500/10 space-y-3">
              <span className="text-[8px] font-black tracking-widest text-red-500 uppercase block">
                Strefa Niebezpieczna (Danger Zone)
              </span>
              <button
                type="button"
                onClick={handleResetCompetitionWithBackup}
                className="w-full bg-red-950/20 border border-red-500/20 hover:bg-red-600 text-red-400 hover:text-white px-4 py-3 rounded-xl font-black text-[10px] uppercase tracking-wider transition-all active:scale-95"
              >
                💥 Wykasuj zawody i pobierz backup
              </button>
            </div>

            <div className="mt-8 pt-6 border-t border-white/5">
              <span className="text-[8px] font-black tracking-widest text-zinc-600 uppercase block mb-1">Bezpieczeństwo sieciowe</span>
              <p className="text-[10px] font-medium text-zinc-500 leading-normal">
                Wszyscy sędziowie boczni, główni oraz stanowiska rozgrzewkowe podłączone pod sieć LAN synchronizują te parametry w czasie rzeczywistym.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}