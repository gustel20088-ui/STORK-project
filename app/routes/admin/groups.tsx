import { useState, useEffect } from "react";
import { 
 getAthletes, 
  updateAthlete, 
  getGroups, 
  createGroup, 
  deleteGroup, 
  getCompetition,   // Dodaj to
  updateCompetition, // Dodaj to
  type Athlete, 
  type GroupConfig
} from "../../api";

export default function AdminGroupsManager() {
  const [athletes, setAthletes] = useState<Athlete[]>([]);
  const [groups, setGroups] = useState<GroupConfig[]>([]); 
  const [loading, setLoading] = useState(true);

  // Filtry operacyjne
  const [filterGender, setFilterGender] = useState<"ALL" | "M" | "W">("ALL");
  const [filterAgeGroup, setFilterAgeGroup] = useState<"ALL" | "U15" | "U17" | "U20" | "U23" | "SENIOR">("ALL");
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [activeDropZone, setActiveDropZone] = useState<string | null>(null);
  const [newGroupName, setNewGroupName] = useState("");

  const currentYear = new Date().getFullYear();

  const fetchData = async () => {
    try {
      setLoading(true);
      const [athletesData, groupsData] = await Promise.all([
        getAthletes(),
        getGroups()
      ]);

      if (Array.isArray(athletesData)) setAthletes(athletesData);
      if (Array.isArray(groupsData)) setGroups(groupsData);
    } catch (e) {
      console.error("Błąd ładowania danych z API:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { 
    fetchData(); 
  }, []);

  const getAthleteAgeGroup = (yearOfBirth: number): string => {
    const age = currentYear - yearOfBirth;
    if (age <= 15) return "U15";
    if (age <= 17) return "U17";
    if (age <= 20) return "U20";
    if (age <= 23) return "U23";
    return "SENIOR";
  };

  const availableCategories = Array.from(
    new Set(athletes.filter(a => !a.group).map((a) => a.category).filter(Boolean))
  ).sort();

  // Zgłoszeni zawodnicy bez przypisanej żadnej grupy startowej
  const unassignedAthletes = athletes.filter(a => !a.group);
  
  // Zawodnicy przefiltrowani za pomocą UI gotowi do akcji grupowej
  const filteredUnassigned = unassignedAthletes.filter((a) => {
    if (filterGender !== "ALL" && a.gender !== filterGender) return false;
    if (filterAgeGroup !== "ALL") {
      const ag = getAthleteAgeGroup(a.yearOfBirth);
      if (ag !== filterAgeGroup) return false;
    }
    if (selectedCategories.length > 0 && !selectedCategories.includes(a.category)) return false;
    return true;
  });

  // MASOWE PRZYPISYWANIE ZAZNACZONYCH CHECKBOXAMI
  const handleMassAssign = async (groupId: string | null) => {
    if (selectedIds.length === 0) return;
    setLoading(true);
    try {
      await Promise.all(
        selectedIds.map((id) => updateAthlete(id, { group: groupId }))
      );
      setSelectedIds([]);
      await fetchData();
    } catch (err) {
      console.error("Błąd masowego przypisywania:", err);
    } finally {
      setLoading(false);
    }
  };

  // MASOWE PRZYPISYWANIE CAŁYCH KATEGORII NA BAZIE FILTRÓW (STYL OWLCMS)
  const handleAssignAllFiltered = async (groupId: string | null) => {
    if (filteredUnassigned.length === 0) return;
    
    const targetLabel = groupId ? `GRUPY ${groupId}` : "PULI NIEPRZYDZIELONYCH";
    if (!confirm(`Czy przenieść wszystkich pasujących zawodników (${filteredUnassigned.length} osób) do ${targetLabel}?`)) return;

    setLoading(true);
    try {
      await Promise.all(
        filteredUnassigned.map((a) => updateAthlete(a.id, { group: groupId }))
      );
      await fetchData();
    } catch (err) {
      console.error("Błąd automatyzacji masowej:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleDragStart = (e: React.DragEvent, id: string) => {
    e.dataTransfer.setData("text/plain", id);
    if (!selectedIds.includes(id)) {
      setSelectedIds([id]);
    }
  };

  const handleDrop = async (e: React.DragEvent, targetGroupId: string | null) => {
    e.preventDefault();
    setActiveDropZone(null);
    
    const draggedId = e.dataTransfer.getData("text/plain");
    const uniqueIds = Array.from(new Set([...selectedIds, draggedId])).filter(Boolean);

    if (uniqueIds.length === 0) return;

    setLoading(true);
    try {
      await Promise.all(
        uniqueIds.map((id) => updateAthlete(id, { group: targetGroupId as any }))
      );
      setSelectedIds([]);
      await fetchData();
    } catch (err) {
      console.error("Błąd podczas upuszczania zawodników:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;
    setLoading(true);
    try {
      const id = newGroupName.trim().toUpperCase();
      // 1. Dodaj grupę
      await createGroup({ id, name: `GRUPA ${id}` });
      
      // 2. Synchronizacja z zawodami
      const comp = await getCompetition();
      const currentGroups = comp.groups ? comp.groups.split(',').map(g => g.trim()).filter(Boolean) : [];
      
      if (!currentGroups.includes(id)) {
        await updateCompetition({ groups: [...currentGroups, id].join(',') });
      }

      setNewGroupName("");
      await fetchData();
    } catch (err) {
      console.error("Błąd tworzenia grupy:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteGroup = async (id: string) => {
    if (!confirm(`Usunięcie Grupy ${id} cofnie przypisanie zawodników. Kontynuować?`)) return;
    setLoading(true);
    try {
      // 1. Usuń grupę
      await deleteGroup(id);

      // 2. Usuń oznaczenie grupy u zawodników
      const assigned = athletes.filter((a) => a.group === id);
      if (assigned.length > 0) {
        await Promise.all(assigned.map((a) => updateAthlete(a.id, { group: null })));
      }
      
      // 3. Synchronizacja z zawodami
      const comp = await getCompetition();
      const currentGroups = comp.groups ? comp.groups.split(',').map((g) => g.trim()).filter(Boolean) : [];
      const updatedGroups = currentGroups.filter((g) => g !== id);
      
      await updateCompetition({ groups: updatedGroups.join(',') });
      
      await fetchData();
    } catch (err) {
      console.error("Błąd usuwania grupy:", err);
    } finally {
      setLoading(false);
    }
  };

  const toggleCategoryFilter = (cat: string) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  if (loading && athletes.length === 0) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="text-amber-500 font-black tracking-widest uppercase text-sm animate-pulse">
          Ładowanie struktury lotów turniejowych...
        </div>
      </div>
    );
  }

  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6 space-y-8 animate-in fade-in duration-300">
      
      {/* PANEL ZARZĄDZANIA STRUKTURĄ */}
      <div className="flex flex-col md:flex-row md:items-end justify-between border-b border-white/5 pb-6 gap-6 w-full">
        <div className="flex flex-col gap-2">
          <h2 className="text-4xl md:text-5xl font-[1000] italic uppercase tracking-tighter text-white">
            Konfiguracja <span className="text-amber-500">Grup i Lotów</span>
          </h2>
          <p className="text-zinc-400 uppercase font-black tracking-[0.2em] text-[10px] md:text-xs">
            Krok 2: Przypisywanie zawodników i całych kategorii wagowych do paneli startowych
          </p>
        </div>

        <form onSubmit={handleCreateGroup} className="flex gap-3 items-center bg-zinc-950/80 p-2.5 rounded-xl border border-white/10 shadow-xl self-start md:self-auto">
          <input
            type="text"
            placeholder="KOD"
            maxLength={2}
            value={newGroupName}
            disabled={loading}
            onChange={(e) => setNewGroupName(e.target.value)}
            className="w-20 bg-black border border-white/10 rounded-lg px-3 py-2.5 font-mono text-sm text-center text-white font-black focus:border-amber-500 outline-none uppercase disabled:opacity-50"
          />
          <button type="submit" disabled={loading} className="bg-white hover:bg-amber-500 text-black font-[1000] text-xs uppercase tracking-wider px-4 py-2.5 rounded-lg transition-all whitespace-nowrap active:scale-95 disabled:opacity-50">
            + Utwórz nową grupę
          </button>
        </form>
      </div>

      {/* FLOATING ACTION BAR */}
      {selectedIds.length > 0 && (
        <div className="w-full bg-amber-500 text-black font-mono font-black text-xs p-4 rounded-xl uppercase tracking-wider flex flex-wrap items-center justify-between gap-4 border-2 border-black/20 shadow-2xl animate-in slide-in-from-top-4">
          <span className="flex items-center gap-2 text-sm">⚡ SELEKCJA: <b className="text-xl font-[1000]">{selectedIds.length}</b> ZAWODNIKÓW</span>
          <div className="flex flex-wrap gap-2">
            {groups.map((g) => (
              <button key={g.id} onClick={() => handleMassAssign(g.id)} className="bg-black text-white hover:bg-zinc-900 px-3 py-2 rounded-lg font-black text-[11px] tracking-wide transition-colors">
                PRZENIEŚ DO GRUPY {g.id}
              </button>
            ))}
            <button onClick={() => setSelectedIds([])} className="bg-zinc-900 text-zinc-300 hover:text-white px-3 py-2 rounded-lg font-black text-[11px] tracking-wide transition-colors">
              ANULUJ
            </button>
          </div>
        </div>
      )}

      {/* PANEL GŁÓWNY: CENTRUM AUTOMATYZACJI MASOWEJ I FILTRÓW */}
      <div className="w-full bg-zinc-950/60 border rounded-2xl p-6 shadow-2xl space-y-6 transition-all border-white/5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-white/5 pb-4">
          <div>
            <h3 className="text-sm font-black uppercase tracking-widest text-amber-500 italic">Pula Zawodników Oczekujących (Surowa baza zgłoszeń)</h3>
            <p className="text-[11px] text-zinc-500 font-medium mt-0.5 uppercase">Użyj filtrów, by za jednym kliknięciem wrzucić np. całe kategorie wagowe lub grupy wiekowe do odpowiedniego lotu</p>
          </div>
          <div className="font-mono text-xs font-black text-zinc-400 bg-black px-3 py-1.5 rounded border border-white/5">
            W BAZIE NIEPRZYDZIELONYCH: {unassignedAthletes.length} | PASUJĄCYCH DO FILTRU: {filteredUnassigned.length}
          </div>
        </div>

        {/* SIATKA FILTRÓW */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs bg-black/40 p-4 rounded-xl border border-white/5">
          {/* Płeć */}
          <div className="space-y-2">
            <span className="text-[10px] font-black uppercase text-zinc-400 tracking-wider block">Płeć</span>
            <div className="grid grid-cols-3 gap-1.5">
              {(["ALL", "M", "W"] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setFilterGender(g)}
                  className={`py-2 rounded-lg font-mono font-black text-center transition-all border ${
                    filterGender === g ? "bg-white text-black border-white" : "bg-zinc-900 text-zinc-400 border-white/5 hover:border-white/10"
                  }`}
                >
                  {g === "ALL" ? "ALL" : g === "M" ? "MĘŻCZYŹNI" : "KOBIETY"}
                </button>
              ))}
            </div>
          </div>

          {/* Wiek */}
          <div className="space-y-2">
            <span className="text-[10px] font-black uppercase text-zinc-400 tracking-wider block">Grupa Wiekowa</span>
            <div className="flex flex-wrap gap-1">
              {(["ALL", "U15", "U17", "U20", "U23", "SENIOR"] as const).map((ag) => (
                <button
                  key={ag}
                  type="button"
                  onClick={() => setFilterAgeGroup(ag)}
                  className={`px-2.5 py-2 rounded-lg font-mono font-black text-xs transition-all border ${
                    filterAgeGroup === ag ? "bg-amber-500 text-black border-amber-500" : "bg-zinc-900 text-zinc-400 border-white/5 hover:border-white/10"
                  }`}
                >
                  {ag}
                </button>
              ))}
            </div>
          </div>

          {/* Kategorie wagowe */}
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-[10px] font-black uppercase text-zinc-400 tracking-wider">Kategorie Wagowe</span>
              {selectedCategories.length > 0 && (
                <button onClick={() => setSelectedCategories([])} className="text-[10px] font-black text-red-400 uppercase hover:underline">Reset</button>
              )}
            </div>
            <div className="flex flex-wrap gap-1 max-h-16 overflow-y-auto pr-1">
              {availableCategories.map((cat) => {
                const isSelected = selectedCategories.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleCategoryFilter(cat)}
                    className={`px-2 py-1 rounded font-mono font-black border text-[11px] transition-all ${
                      isSelected ? "bg-blue-600 border-blue-500 text-white" : "bg-zinc-900 border-white/5 text-zinc-400 hover:border-white/10"
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
              {availableCategories.length === 0 && <span className="text-zinc-600 italic text-[11px]">Brak kolejnych wag nieprzydzielonych...</span>}
            </div>
          </div>
        </div>

        {/* POTĘŻNY PASEK AKCJI MASOWYCH NA BAZIE FILTRÓW */}
        {filteredUnassigned.length > 0 && (
          <div className="bg-zinc-900 p-4 rounded-xl border border-white/10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 animate-in fade-in duration-200">
            <div className="text-xs">
              <span className="font-black text-amber-500 uppercase tracking-wider block">⚡ SILNIK MASOWEGO PRZYDZIAŁU STORK</span>
              <p className="text-zinc-400 font-medium">Przenieś hurtowo wszystkich pasujących zawodników ({filteredUnassigned.length} osób) spełniających powyższe kryteria filtracji.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {groups.map((g) => (
                <button
                  key={g.id}
                  onClick={() => handleAssignAllFiltered(g.id)}
                  className="bg-zinc-950 text-white border border-white/10 hover:bg-amber-500 hover:text-black hover:border-amber-500 px-3 py-2 rounded-lg font-mono font-black text-[11px] uppercase tracking-wide transition-all"
                >
                  Wrzuć całą selekcję do: GRUPA {g.id}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* WIZUALNY PODGLĄD ELEMENTÓW DO RĘCZNEGO PRZECIĄGANIA */}
        <div className="flex flex-wrap gap-2.5 max-h-40 overflow-y-auto p-2 bg-black/20 rounded-xl border border-white/5">
          {filteredUnassigned.map((a) => {
            const isSelected = selectedIds.includes(a.id);
            return (
              <div
                key={a.id}
                draggable
                onDragStart={(e) => handleDragStart(e, a.id)}
                onClick={() => setSelectedIds(prev => prev.includes(a.id) ? prev.filter(id => id !== a.id) : [...prev, a.id])}
                className={`px-3 py-2 rounded-xl border flex items-center gap-3 cursor-grab active:cursor-grabbing transition-all select-none text-xs ${
                  isSelected 
                    ? "bg-amber-500/20 border-amber-500 text-white shadow-lg" 
                    : "bg-black border-white/10 text-zinc-300 hover:border-white/30 hover:bg-zinc-900"
                }`}
              >
                <div className="font-black text-white">{a.name}</div>
                <div className="text-zinc-500 font-mono font-bold text-[11px] border-l border-white/10 pl-2">
                  {a.category} • {getAthleteAgeGroup(a.yearOfBirth)}
                </div>
                <div className="bg-zinc-900 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold text-zinc-400 max-w-[120px] truncate">
                  {a.club || "BRAK"}
                </div>
              </div>
            );
          })}

          {filteredUnassigned.length === 0 && (
            <div className="w-full text-center py-6 text-zinc-600 font-mono text-xs uppercase tracking-wider font-bold">
              Brak oczekujących zawodników spełniających nałożone kryteria filtrów.
            </div>
          )}
        </div>
      </div>

      {/* SEKCJA 2: LISTA GRUP STARTOWYCH */}
      <div className="space-y-6 w-full">
        {groups.map((group) => {
          const groupAthletes = athletes.filter((a) => a.group === group.id);
          const isOverMe = activeDropZone === group.id;

          return (
            <div
              key={group.id}
              onDragOver={(e) => { e.preventDefault(); setActiveDropZone(group.id); }}
              onDragLeave={() => setActiveDropZone(null)}
              onDrop={(e) => handleDrop(e, group.id)}
              className={`w-full bg-[#09090b] border rounded-2xl shadow-2xl transition-all overflow-hidden ${
                isOverMe ? "border-amber-500 bg-amber-500/[0.02] scale-[1.001]" : "border-white/5"
              }`}
            >
              <div className="bg-zinc-950 px-6 py-4 flex items-center justify-between border-b border-white/5 w-full">
                <div className="flex items-baseline gap-4">
                  <h4 className="text-2xl font-[1000] italic text-white uppercase tracking-tighter flex items-center gap-2">
                    <span className="text-amber-500">■</span> {group.name}
                  </h4>
                  <span className="font-mono text-xs text-zinc-400 font-black tracking-wider uppercase bg-zinc-900 border border-white/5 px-2.5 py-1 rounded">
                    LICZBA STARTUJĄCYCH W LOCIE: {groupAthletes.length}
                  </span>
                </div>
                
                <button 
                  onClick={() => handleDeleteGroup(group.id)}
                  className="text-[10px] font-black bg-black border border-white/10 text-zinc-500 hover:text-red-400 hover:border-red-500/30 px-3 py-2 rounded-lg uppercase transition-colors"
                >
                  Usuń grupę z bazy
                </button>
              </div>

              <div className="w-full overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/5 bg-black/20 text-zinc-500 text-[10px] font-black uppercase tracking-wider font-mono">
                      <th className="px-6 py-3 w-16 text-center">Lot #</th>
                      <th className="px-6 py-3 min-w-[200px]">Nazwisko i Imię</th>
                      <th className="px-6 py-3 min-w-[180px]">Klub</th>
                      <th className="px-6 py-3 w-28 text-center">Kat. Wagowa</th>
                      <th className="px-6 py-3 w-24 text-center">Płeć</th>
                      <th className="px-6 py-3 w-28 text-center">Grupa wiekowa</th>
                      <th className="px-6 py-3 w-32 text-center text-blue-400">Zgłoszenie Rw.</th>
                      <th className="px-6 py-3 w-32 text-center text-purple-400">Zgłoszenie Podr.</th>
                      <th className="px-6 py-3 w-16 text-center">Wycofaj</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 font-medium text-sm text-zinc-300">
                    {groupAthletes.map((athlete, index) => (
                      <tr key={athlete.id} className="hover:bg-zinc-900/40 transition-colors">
                        <td className="px-6 py-3.5 font-mono font-black text-center text-zinc-500 text-xs">
                          #{athlete.lotNumber || index + 1}
                        </td>
                        <td className="px-6 py-3.5 font-bold text-white uppercase tracking-wide">
                          {athlete.name}
                        </td>
                        <td className="px-6 py-3.5 text-zinc-400 text-xs font-semibold uppercase tracking-wide truncate max-w-[220px]">
                          {athlete.club || <span className="text-zinc-600 italic">BRAK</span>}
                        </td>
                        <td className="px-6 py-3.5 text-center">
                          <span className="bg-zinc-900 border border-white/10 text-white font-mono font-black px-2.5 py-1 rounded text-xs">
                            {athlete.category}
                          </span>
                        </td>
                        <td className="px-6 py-3.5 text-center font-mono text-xs font-bold text-zinc-400">
                          {athlete.gender === "M" ? "M" : "W"}
                        </td>
                        <td className="px-6 py-3.5 text-center font-mono text-xs font-bold text-zinc-400">
                          {getAthleteAgeGroup(athlete.yearOfBirth)}
                        </td>
                        <td className="px-6 py-3.5 text-center font-mono text-blue-400 font-black text-base">
                          {athlete.snatch1 ? `${athlete.snatch1} kg` : "—"}
                        </td>
                        <td className="px-6 py-3.5 text-center font-mono text-purple-400 font-black text-base">
                          {athlete.cj1 ? `${athlete.cj1} kg` : "—"}
                        </td>
                        <td className="px-6 py-3.5 text-center">
                          <button
                            onClick={async () => {
                              setLoading(true);
                              try {
                                await updateAthlete(athlete.id, { group: null });
                                await fetchData();
                              } catch (err) {
                                console.error("Błąd wycofywania zawodnika:", err);
                              } finally {
                                setLoading(false);
                              }
                            }}
                            className="text-zinc-600 hover:text-red-500 font-black text-xs p-1 transition-colors"
                            title="Przywróć do puli wolnej"
                          >
                            ✕
                          </button>
                        </td>
                      </tr>
                    ))}

                    {groupAthletes.length === 0 && (
                      <tr>
                        <td colSpan={9} className="py-12 text-center text-zinc-600 font-mono text-xs font-bold uppercase tracking-widest border border-dashed border-white/5 bg-black/5">
                          Panel lotu startowego jest pusty. Użyj silnika hurtowego powyżej lub przeciągnij zawodników ręcznie.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}

        {groups.length === 0 && (
          <div className="w-full bg-zinc-950/20 border border-dashed border-white/5 rounded-2xl p-12 text-center text-zinc-500 font-mono text-sm uppercase tracking-widest">
            Brak zdefiniowanych lotów startowych. Wprowadź kod grupy w prawym górnym rogu.
          </div>
        )}
      </div>

    </div>
  );
}