import { useState, useEffect } from "react";
import { getAthletes, type Athlete, updateAthlete, createAthlete, deleteAthlete } from "../../api";

// Oficjalny rejestr kategorii wagowych PZPC
const FORM_PZPC_CATEGORIES: Record<"M" | "W", Record<string, string[]>> = {
  M: {
    U15: ["M49", "M55", "M61", "M67", "M73", "M81", "M89", "M96", "M102", "M+102"],
    U17: ["M49", "M55", "M61", "M67", "M73", "M81", "M89", "M96", "M102", "M+102"],
    U20: ["M55", "M61", "M67", "M73", "M81", "M89", "M96", "M102", "M109", "M+109"],
    U23: ["M55", "M61", "M67", "M73", "M81", "M89", "M96", "M102", "M109", "M+109"],
    SENIOR: ["M55", "M61", "M67", "M73", "M81", "M89", "M96", "M102", "M109", "M+109"],
    MASTERS: ["M55", "M61", "M67", "M73", "M81", "M89", "M96", "M102", "M109", "M+109"]
  },
  W: {
    U15: ["W40", "W45", "W49", "W55", "W59", "W64", "W71", "W76", "W81", "W+81"],
    U17: ["W40", "W45", "W49", "W55", "W59", "W64", "W71", "W76", "W81", "W+81"],
    U20: ["W45", "W49", "W55", "W59", "W64", "W71", "W76", "W81", "W87", "W+87"],
    U23: ["W45", "W49", "W55", "W59", "W64", "W71", "W76", "W81", "W87", "W+87"],
    SENIOR: ["W45", "W49", "W55", "W59", "W64", "W71", "W76", "W81", "W87", "W+87"],
    MASTERS: ["W45", "W49", "W55", "W59", "W64", "W71", "W76", "W81", "W87", "W+87"]
  }
};

export default function AdminAthletes() {
  const [athletes, setAthletes] = useState<Athlete[]>([]);
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"basic" | "additional">("basic");
  const [editingAthleteId, setEditingAthleteId] = useState<string | null>(null);

  const currentYear = 2026;

  const initialFormState = {
    name: "",
    club: "",
    yearOfBirth: currentYear - 20,
    gender: "M" as "M" | "W",
    ageGroup: "SENIOR",
    category: "M61",
    snatch1: 0,
    cj1: 0,
    entryTotal: 0,
    
    // Status uprawnień PZPC
    licenseNumber: "",
    medicalExamValid: true,
    clubFeePaid: true,
    insuranceValid: true,
    isVerified: true,

    // Druga zakładka
    coach: "",
    additionalInfo: "",
    officialRecords: "",
    lotNumber: 1,
    startNumber: ""
  };

  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [selectedClubs, setSelectedClubs] = useState<string[]>([]);
  const [formData, setFormData] = useState(initialFormState);

  const dynamicAge = currentYear - (formData.yearOfBirth || currentYear);

  // Zamiast blokującego useEffect, sugerujemy grupę TYLKO przy wpisywaniu roku urodzenia
  const handleYearOfBirthChange = (year: number) => {
    let suggestedGroup = "SENIOR";
    const calculatedAge = currentYear - year;
    if (calculatedAge <= 15) suggestedGroup = "U15";
    else if (calculatedAge <= 17) suggestedGroup = "U17";
    else if (calculatedAge <= 20) suggestedGroup = "U20";
    else if (calculatedAge <= 23) suggestedGroup = "U23";
    else if (calculatedAge >= 35) suggestedGroup = "MASTERS";

    setFormData(prev => ({
      ...prev,
      yearOfBirth: year,
      ageGroup: suggestedGroup // ustawia jako domyślny strzał, ale pozwala użytkownikowi kliknąć i zmienić!
    }));
  };

  // Automatyczne przeliczanie wyniku zgłoszeniowego (Dwuboju)
  useEffect(() => {
    setFormData(prev => ({
      ...prev,
      entryTotal: (prev.snatch1 || 0) + (prev.cj1 || 0)
    }));
  }, [formData.snatch1, formData.cj1]);

  // Dopasowanie domyślnej kategorii wagowej przy zmianie płci/grupy (tylko w trybie tworzenia)
  useEffect(() => {
    if (!editingAthleteId) {
      const available = FORM_PZPC_CATEGORIES[formData.gender][formData.ageGroup] || [];
      if (available.length > 0 && !available.includes(formData.category)) {
        setFormData(prev => ({ ...prev, category: available[0] }));
      }
    }
  }, [formData.gender, formData.ageGroup, editingAthleteId]);

  const uniqueClubs = Array.from(
    new Set(athletes.map(a => a.club?.trim()).filter(Boolean) as string[])
  ).sort((a, b) => a.localeCompare(b));

  const fetchData = async () => {
    try {
      setLoading(true);
      const data = await getAthletes();
      if (Array.isArray(data)) {
        const sorted = [...data].sort((a, b) => (a.lotNumber || 0) - (b.lotNumber || 0));
        setAthletes(sorted);
      }
    } catch (e) {
      console.error("Błąd pobierania:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // FUNKCJA IMPORTU PLIKU JSON Z KLUBU / ZAWODNIKÓW
  const handleImportJSON = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    try {
      const text = await file.text();
      const importedData = JSON.parse(text);

      if (Array.isArray(importedData)) {
        for (const athlete of importedData) {
          await createAthlete({
            name: athlete.name || "Nieznany Zawodnik",
            club: athlete.club || "",
            yearOfBirth: athlete.yearOfBirth || currentYear - 20,
            gender: athlete.gender || "M",
            category: athlete.category || "M61",
            snatch1: athlete.snatch1 || 0,
            cj1: athlete.cj1 || 0,
            licenseNumber: athlete.licenseNumber || "",
            medicalExamValid: athlete.medicalExamValid ?? true,
            clubFeePaid: athlete.clubFeePaid ?? true,
            insuranceValid: athlete.insuranceValid ?? true,
            isVerified: athlete.isVerified ?? true,
            coach: athlete.coach || "",
            additionalInfo: athlete.additionalInfo || "",
            officialRecords: athlete.officialRecords || "",
            lotNumber: athlete.lotNumber || 1,
            startNumber: athlete.startNumber || ""
          } as any);
        }
        alert(`Pomyślnie zaimportowano baze ${importedData.length} zawodników!`);
        await fetchData();
      } else {
        alert("Niepoprawny format struktury pliku importu (oczekiwano tablicy obiektów).");
      }
    } catch (err) {
      console.error("Błąd importu:", err);
      alert("Wystąpił błąd podczas parsowania pliku JSON.");
    } finally {
      setLoading(false);
      e.target.value = ""; 
    }
  };

  const openAddModal = () => {
    setEditingAthleteId(null);
    setActiveTab("basic");
    setFormData({
      ...initialFormState,
      lotNumber: athletes.length > 0 ? Math.max(...athletes.map(a => a.lotNumber || 0)) + 1 : 1
    });
    setIsModalOpen(true);
  };

  const openEditModal = (athlete: any) => {
    setEditingAthleteId(athlete.id);
    setActiveTab("basic");
    setFormData({
      name: athlete.name || "",
      club: athlete.club || "",
      yearOfBirth: athlete.yearOfBirth || currentYear - 20,
      gender: athlete.gender || "M",
      ageGroup: athlete.ageGroup || "SENIOR",
      category: athlete.category || "M61",
      snatch1: athlete.snatch1 || 0,
      cj1: athlete.cj1 || 0,
      entryTotal: athlete.entryTotal || 0,
      licenseNumber: athlete.licenseNumber || "",
      medicalExamValid: athlete.medicalExamValid ?? true,
      clubFeePaid: athlete.clubFeePaid ?? true,
      insuranceValid: athlete.insuranceValid ?? true,
      isVerified: athlete.isVerified ?? true,
      coach: athlete.coach || "",
      additionalInfo: athlete.additionalInfo || "",
      officialRecords: athlete.officialRecords || "",
      lotNumber: athlete.lotNumber || 1,
      startNumber: athlete.startNumber || ""
    });
    setIsModalOpen(true);
  };

  const handleSaveAthlete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) return;

    setLoading(true);
    try {
      if (editingAthleteId) {
        await updateAthlete(editingAthleteId, formData as any);
      } else {
        await createAthlete(formData as any);
      }
      setIsModalOpen(false);
      await fetchData();
    } catch (err) {
      console.error("Błąd zapisu:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleRemove = async (id: string) => {
    if (!confirm("Czy na pewno chcesz usunąć tego zawodnika?")) return;
    setLoading(true);
    try {
      await deleteAthlete(id);
      await fetchData();
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const openExportModal = () => {
    setSelectedClubs([]);
    setIsExportModalOpen(true);
  };

  const toggleClubSelection = (clubName: string) => {
    setSelectedClubs(prev =>
      prev.includes(clubName) ? prev.filter(c => c !== clubName) : [...prev, clubName]
    );
  };

  const handleExecuteExport = () => {
    if (selectedClubs.length === 0) return;
    const filtered = athletes.filter(a => a.club && selectedClubs.includes(a.club.trim()));
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(filtered, null, 2));
    const anchor = document.createElement("a");
    anchor.setAttribute("href", dataStr);
    anchor.setAttribute("download", `Eksport_Klubow.json`);
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setIsExportModalOpen(false);
  };

  return (
    <div className="w-full px-4 sm:px-6 py-8 space-y-8 text-white">
      
      {/* NAGŁÓWEK PANELU */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between border-b border-white/5 pb-6 gap-6">
        <div className="space-y-1">
          <h2 className="text-4xl md:text-5xl font-[1000] italic uppercase tracking-tighter">
            Panel <span className="text-blue-500">Zarządzania</span>
          </h2>
          <p className="text-zinc-500 uppercase font-black tracking-[0.2em] text-[10px]">
            Weryfikacja licencyjna, zgłoszenia startowe i rejestracja zawodników
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button onClick={openAddModal} className="bg-blue-600 hover:bg-blue-500 font-[1000] text-xs uppercase tracking-wider px-5 py-3 rounded-xl shadow-lg transition-all active:scale-95">
            + Zgłoś Zawodnika
          </button>
          
          {/* PRZYWRÓCONY I URUCHOMIONY IMPORT KLUBÓW/ZAWODNIKÓW */}
          <label className="bg-zinc-900 hover:bg-zinc-800 border border-white/5 text-zinc-300 font-black text-xs uppercase tracking-wider px-4 py-3 rounded-xl cursor-pointer transition-all active:scale-95">
            📥 Import bazy (JSON)
            <input type="file" accept=".json" onChange={handleImportJSON} className="hidden" />
          </label>

          <button onClick={openExportModal} className="bg-zinc-900 hover:bg-zinc-800 text-zinc-300 font-black text-xs uppercase tracking-wider px-4 py-3 rounded-xl border border-white/5 transition-all">
            📤 Eksport klubów
          </button>
        </div>
      </div>

      {/* TABELA GŁÓWNA ZAWODNIKÓW */}
      <div className="w-full bg-[#09090b] border border-white/5 rounded-3xl overflow-hidden shadow-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/5 bg-black/40 font-mono text-[10px] text-zinc-500 uppercase tracking-widest font-black">
                <th className="px-6 py-4 text-center w-16">Nr start.</th>
                <th className="px-6 py-4">Nazwisko i Imię</th>
                <th className="px-6 py-4">Klub / Miejscowość</th>
                <th className="px-6 py-4 text-center">Rocznik (Wiek)</th>
                <th className="px-6 py-4 text-center">Grupa wiek.</th>
                <th className="px-6 py-4 text-center">Kat. Wagowa</th>
                <th className="px-6 py-4 text-center">Zgłoszenie (Rw / Pd)</th>
                <th className="px-6 py-4 text-center">Dwubój</th>
                <th className="px-6 py-4 text-center">Uprawnienia</th>
                <th className="px-6 py-4 text-right pr-8">Akcja</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 font-medium text-sm text-zinc-300">
              {athletes.map((a: any) => (
                <tr key={a.id} className="group hover:bg-zinc-900/30 transition-all">
                  <td className="px-6 py-5 text-center font-mono font-black text-xs text-amber-500">
                    {a.startNumber || a.lotNumber || "—"}
                  </td>
                  <td className="px-6 py-5 font-bold text-white uppercase tracking-wide">
                    {a.name}
                  </td>
                  <td className="px-6 py-5 text-zinc-400 font-semibold uppercase text-xs">
                    {a.club || <span className="text-zinc-700 italic">Niezrzeszony</span>}
                  </td>
                  <td className="px-6 py-5 text-center font-mono text-xs font-bold">
                    {a.yearOfBirth} <span className="text-zinc-500 font-medium">({currentYear - a.yearOfBirth}l)</span>
                  </td>
                  <td className="px-6 py-5 text-center font-black font-mono text-xs text-blue-400">
                    {a.ageGroup || "SENIOR"}
                  </td>
                  <td className="px-6 py-5 text-center">
                    <span className="bg-zinc-950 font-mono text-xs font-black px-2.5 py-1.5 rounded-lg border border-white/5">
                      {a.category}
                    </span>
                  </td>
                  <td className="px-6 py-5 text-center font-mono text-xs">
                    <span className="text-blue-400 font-bold">{a.snatch1}kg</span>
                    <span className="text-zinc-600 px-1">/</span>
                    <span className="text-purple-400 font-bold">{a.cj1}kg</span>
                  </td>
                  <td className="px-6 py-5 text-center font-mono font-black text-white text-sm">
                    {a.entryTotal || (Number(a.snatch1) + Number(a.cj1))} kg
                  </td>
                  <td className="px-6 py-5 text-center">
                    <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                      a.isVerified ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-red-500/10 text-red-400 border border-red-500/20"
                    }`}>
                      {a.isVerified ? "✓ Zweryfikowany" : "✕ Brak dokumentów"}
                    </span>
                  </td>
                  <td className="px-6 py-5 text-right pr-8">
                    <div className="flex items-center justify-end gap-2">
                      <button onClick={() => openEditModal(a)} className="bg-zinc-800 hover:bg-white text-zinc-300 hover:text-black px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all">
                        Weryfikuj / Edytuj
                      </button>
                      <button onClick={() => handleRemove(a.id)} className="bg-red-950/40 border border-red-500/10 hover:bg-red-600 text-red-400 hover:text-white px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all">
                        Usuń
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* --- ELASTYCZNY MODAL REJESTRACJI (DWIE ZAKŁADKI) --- */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-[#09090b] border border-white/10 w-full max-w-2xl rounded-[2rem] p-6 md:p-8 shadow-2xl relative space-y-6">
            
            <div className="flex justify-between items-start border-b border-white/5 pb-4">
              <div>
                <h3 className="text-2xl font-[1000] italic uppercase text-white">
                  {editingAthleteId ? "Weryfikacja Licencyjna" : "Nowe Zgłoszenie"} <span className="text-blue-500">Zawodnika</span>
                </h3>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="text-zinc-500 hover:text-white font-black text-xl">✕</button>
            </div>

            {/* TAB NAV */}
            <div className="flex border-b border-white/5 gap-2">
              <button
                type="button"
                onClick={() => setActiveTab("basic")}
                className={`pb-3 px-4 font-black text-xs uppercase tracking-wider transition-all border-b-2 ${
                  activeTab === "basic" ? "border-blue-500 text-white" : "border-transparent text-zinc-500 hover:text-zinc-300"
                }`}
              >
                1. Dane podstawowe i status uprawnień
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("additional")}
                className={`pb-3 px-4 font-black text-xs uppercase tracking-wider transition-all border-b-2 ${
                  activeTab === "additional" ? "border-blue-500 text-white" : "border-transparent text-zinc-500 hover:text-zinc-300"
                }`}
              >
                2. Trener, rekordy i numery startowe
              </button>
            </div>

            <form onSubmit={handleSaveAthlete} className="space-y-6">
              
              {/* ZAKŁADKA 1 */}
              {activeTab === "basic" && (
                <div className="space-y-6 animate-in fade-in duration-150">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[10px] font-black uppercase text-zinc-400 tracking-wider">Imię i Nazwisko</label>
                      <input type="text" required value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} placeholder="np. KOWALSKI Jan" className="bg-black border border-white/10 rounded-xl p-3 text-sm font-bold uppercase outline-none focus:border-blue-500"/>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-[10px] font-black uppercase text-zinc-400 tracking-wider">Klub sportowy</label>
                      <input type="text" value={formData.club} onChange={(e) => setFormData({ ...formData, club: e.target.value })} placeholder="np. HKS Szopienice" className="bg-black border border-white/10 rounded-xl p-3 text-sm font-bold uppercase outline-none focus:border-blue-500"/>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-[10px] font-black uppercase text-zinc-400 tracking-wider">Rok Urodzenia</label>
                      <div className="flex gap-2">
                        <input type="number" required min={1930} max={currentYear} value={formData.yearOfBirth} onChange={(e) => handleYearOfBirthChange(parseInt(e.target.value) || currentYear)} className="bg-black border border-white/10 rounded-xl p-3 text-sm font-mono font-black outline-none focus:border-blue-500 w-full"/>
                        <div className="bg-zinc-900 border border-white/5 rounded-xl px-4 flex items-center justify-center font-mono text-xs font-black text-zinc-400 whitespace-nowrap">{dynamicAge} LAT</div>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-[10px] font-black uppercase text-zinc-400 tracking-wider">Płeć</label>
                      <div className="grid grid-cols-2 gap-2">
                        {(["M", "W"] as const).map((g) => (
                          <button key={g} type="button" onClick={() => setFormData({ ...formData, gender: g })} className={`p-3 rounded-xl font-mono font-black text-xs border text-center transition-all ${formData.gender === g ? "bg-white text-black border-white shadow-lg" : "bg-black text-zinc-500 border-white/10"}`}>
                            {g === "M" ? "MĘŻCZYZNA (M)" : "KOBIETA (W)"}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* GRUPE MOŻNA DOWOLNIE WYBRAĆ (NP. U15 STARTUJE W U17 LUB OPEN) */}
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[10px] font-black uppercase text-zinc-400 tracking-wider">Grupa wiekowa na tych zawodach</label>
                      <select value={formData.ageGroup} onChange={(e) => setFormData({ ...formData, ageGroup: e.target.value })} className="bg-black border border-white/10 rounded-xl p-3 text-sm font-bold outline-none focus:border-blue-500 cursor-pointer">
                        <option value="U15">Junior młodszy do lat 15 (U15)</option>
                        <option value="U17">Junior młodszy do lat 17 (U17)</option>
                        <option value="U20">Junior do lat 20 (U20)</option>
                        <option value="U23">Młodzieżowiec do lat 23 (U23)</option>
                        <option value="SENIOR">Senior / Klasyfikacja OPEN</option>
                        <option value="MASTERS">Masters</option>
                      </select>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-[10px] font-black uppercase text-zinc-400 tracking-wider">Kategoria wagowa</label>
                      <select value={formData.category} onChange={(e) => setFormData({ ...formData, category: e.target.value })} className="bg-black border border-white/10 rounded-xl p-3 text-sm font-mono font-black text-amber-500 outline-none focus:border-blue-500 cursor-pointer">
                        {(FORM_PZPC_CATEGORIES[formData.gender][formData.ageGroup] || []).map((cat) => (
                          <option key={cat} value={cat}>Kat. {cat} kg</option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-[10px] font-black uppercase text-blue-400 tracking-wider">Deklarowane Rwanie (kg)</label>
                      <input type="number" min={0} value={formData.snatch1} onChange={(e) => setFormData({ ...formData, snatch1: parseInt(e.target.value) || 0 })} className="bg-black border border-white/10 rounded-xl p-3 text-sm font-mono text-blue-400 font-black outline-none"/>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-[10px] font-black uppercase text-purple-400 tracking-wider">Deklarowany Podrzut (kg)</label>
                      <input type="number" min={0} value={formData.cj1} onChange={(e) => setFormData({ ...formData, cj1: parseInt(e.target.value) || 0 })} className="bg-black border border-white/10 rounded-xl p-3 text-sm font-mono text-purple-400 font-black outline-none"/>
                    </div>
                  </div>

                  <div className="bg-zinc-950 border border-white/5 rounded-2xl p-4 flex items-center justify-between">
                    <span className="text-xs font-black uppercase tracking-wider text-zinc-400">Przeliczony wynik zgłoszeniowy (Dwubój):</span>
                    <span className="text-xl font-mono font-[1000] text-white">{formData.entryTotal} kg</span>
                  </div>

                  {/* STATUS UPRAWNIENIA ZGODNIE Z DOKUMENTACJĄ FOTO */}
                  <div className="border-t border-white/5 pt-4 space-y-3">
                    <h4 className="text-xs font-black uppercase tracking-widest text-zinc-400">Status uprawnień startowych PZPC</h4>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="flex items-center gap-3 bg-black border border-white/5 p-3 rounded-xl cursor-pointer">
                        <input type="checkbox" checked={formData.medicalExamValid} onChange={(e) => setFormData({ ...formData, medicalExamValid: e.target.checked })} className="w-4 h-4 rounded accent-blue-500" />
                        <span className="text-xs font-bold text-zinc-300 uppercase">Ważne Badania Lekarskie</span>
                      </label>
                      <label className="flex items-center gap-3 bg-black border border-white/5 p-3 rounded-xl cursor-pointer">
                        <input type="checkbox" checked={formData.clubFeePaid} onChange={(e) => setFormData({ ...formData, clubFeePaid: e.target.checked })} className="w-4 h-4 rounded accent-blue-500" />
                        <span className="text-xs font-bold text-zinc-300 uppercase">Opłacona składka roczna zawodnika</span>
                      </label>
                      <label className="flex items-center gap-3 bg-black border border-white/5 p-3 rounded-xl cursor-pointer">
                        <input type="checkbox" checked={formData.insuranceValid} onChange={(e) => setFormData({ ...formData, insuranceValid: e.target.checked })} className="w-4 h-4 rounded accent-blue-500" />
                        <span className="text-xs font-bold text-zinc-300 uppercase">Polisa NNW zawodnika</span>
                      </label>
                      <label className="flex items-center gap-3 bg-blue-600/10 border border-blue-500/20 p-3 rounded-xl cursor-pointer">
                        <input type="checkbox" checked={formData.isVerified} onChange={(e) => setFormData({ ...formData, isVerified: e.target.checked })} className="w-4 h-4 rounded accent-blue-500" />
                        <span className="text-xs font-black text-blue-400 uppercase">Status weryfikacji komisji: OK</span>
                      </label>
                    </div>
                  </div>
                </div>
              )}

              {/* ZAKŁADKA 2 */}
              {activeTab === "additional" && (
                <div className="space-y-4 animate-in fade-in duration-150">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-[10px] font-black uppercase text-zinc-400 tracking-wider">Nr Licencji Zawodnika</label>
                      <input type="text" value={formData.licenseNumber} onChange={(e) => setFormData({ ...formData, licenseNumber: e.target.value })} placeholder="np. PZPC/Z/1234/2026" className="bg-black border border-white/10 rounded-xl p-3 text-sm font-mono text-white tracking-wider outline-none"/>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-[10px] font-black uppercase text-zinc-400 tracking-wider">Trener klubowy / kadrowy</label>
                      <input type="text" value={formData.coach} onChange={(e) => setFormData({ ...formData, coach: e.target.value })} placeholder="Imię i nazwisko trenera" className="bg-black border border-white/10 rounded-xl p-3 text-sm font-bold outline-none"/>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-[10px] font-black uppercase text-zinc-400 tracking-wider">Numer Losowania (Nr losowy)</label>
                      <input type="number" min={1} value={formData.lotNumber} onChange={(e) => setFormData({ ...formData, lotNumber: parseInt(e.target.value) || 1 })} className="bg-black border border-white/10 rounded-xl p-3 text-sm font-mono font-black outline-none"/>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label className="text-[10px] font-black uppercase text-amber-500 tracking-wider">Numer Startowy (Po ważeniu)</label>
                      <input type="text" value={formData.startNumber} onChange={(e) => setFormData({ ...formData, startNumber: e.target.value })} placeholder="np. 12" className="bg-black border border-amber-500/30 rounded-xl p-3 text-sm font-mono text-amber-500 font-black outline-none focus:border-amber-500"/>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-black uppercase text-zinc-400 tracking-wider">Oficjalne rekordy życiowe</label>
                    <textarea rows={2} value={formData.officialRecords} onChange={(e) => setFormData({ ...formData, officialRecords: e.target.value })} placeholder="np. Rw: 110kg, Pd: 140kg (Mistrzostwa Polski U17)" className="bg-black border border-white/10 rounded-xl p-3 text-sm font-medium outline-none resize-none"/>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] font-black uppercase text-zinc-400 tracking-wider">Dodatkowe informacje o zawodniku / Uwagi</label>
                    <textarea rows={2} value={formData.additionalInfo} onChange={(e) => setFormData({ ...formData, additionalInfo: e.target.value })} placeholder="Wszelkie adnotacje sędziowskie lub organizacyjne..." className="bg-black border border-white/10 rounded-xl p-3 text-sm font-medium outline-none resize-none"/>
                  </div>
                </div>
              )}

              {/* STOPKA MODALU */}
              <div className="flex items-center justify-end gap-3 border-t border-white/5 pt-4">
                <button type="button" onClick={() => setIsModalOpen(false)} className="bg-zinc-900 hover:bg-zinc-800 text-zinc-400 px-5 py-3 rounded-xl font-black text-xs uppercase tracking-wider transition-all">
                  Anuluj
                </button>
                <button type="submit" disabled={loading} className="bg-blue-600 hover:bg-blue-500 text-white px-6 py-3 rounded-xl font-[1000] text-xs uppercase tracking-wider shadow-xl transition-all">
                  {editingAthleteId ? "Zapisz zmiany" : "Dodaj zawodnika"}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* --- MODAL MULTI-EKSPORTU KLUBÓW --- */}
      {isExportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="bg-[#09090b] border border-white/10 w-full max-w-md rounded-[2rem] p-6 shadow-2xl relative space-y-6">
            <div className="flex justify-between items-start border-b border-white/5 pb-4">
              <h3 className="text-2xl font-[1000] italic uppercase text-white">Eksport <span className="text-blue-500">Klubów</span></h3>
              <button onClick={() => setIsExportModalOpen(false)} className="text-zinc-500 hover:text-white font-black text-xl">✕</button>
            </div>
            <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
              {uniqueClubs.map((clubName) => {
                const isChecked = selectedClubs.includes(clubName);
                return (
                  <div key={clubName} onClick={() => toggleClubSelection(clubName)} className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer ${isChecked ? "bg-blue-600/10 border-blue-500 text-white" : "bg-black border-white/5 text-zinc-400"}`}>
                    <span className="text-xs font-bold uppercase tracking-wide">{clubName}</span>
                    <input type="checkbox" checked={isChecked} readOnly className="accent-blue-500" />
                  </div>
                );
              })}
            </div>
            <div className="flex items-center justify-end gap-3 border-t border-white/5 pt-4">
              <button type="button" onClick={() => setIsExportModalOpen(false)} className="bg-zinc-900 text-zinc-400 px-4 py-2.5 rounded-xl font-black text-xs uppercase">Anuluj</button>
              <button type="button" onClick={handleExecuteExport} disabled={selectedClubs.length === 0} className="bg-blue-600 text-white px-5 py-2.5 rounded-xl font-[1000] text-xs uppercase disabled:opacity-30">Eksportuj ({selectedClubs.length})</button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}