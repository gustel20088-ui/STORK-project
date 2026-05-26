// app/routes/weight-in/_index.tsx
import { useRevalidator } from "react-router";
import { useState, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query"; // <-- DODANE
import { getAthletes, updateAthlete, type Athlete } from "~/api"; // <-- DODANE getAthletes

// Definicja struktury dla żelaznej logiki wagowej
type AgeCategory = {
  id: string;
  min: number;
  max: number | null; // null oznacza kategorię "+"
};

// Pełna, oficjalna baza kategorii PZPC z jawnymi widełkami min-max
const PZPC_REGISTRY: Record<"M" | "W", Record<"U15" | "U17" | "SENIOR", AgeCategory[]>> = {
  M: {
    U15: [
      { id: "M52_U15", min: 0, max: 52 },
      { id: "M56_U15", min: 52, max: 56 },
      { id: "M60_U15", min: 56, max: 60 },
      { id: "M65_U15", min: 60, max: 65 },
      { id: "M71_U15", min: 65, max: 71 },
      { id: "M79_U15", min: 71, max: 79 },
      { id: "M88_U15", min: 79, max: 88 },
      { id: "M+88_U15", min: 88, max: null },
    ],
    U17: [
      { id: "M56_U17", min: 0, max: 56 },
      { id: "M60_U17", min: 56, max: 60 },
      { id: "M65_U17", min: 60, max: 65 },
      { id: "M71_U17", min: 65, max: 71 },
      { id: "M79_U17", min: 71, max: 79 },
      { id: "M88_U17", min: 79, max: 88 },
      { id: "M94_U17", min: 88, max: 94 },
      { id: "M+94_U17", min: 94, max: null },
    ],
    SENIOR: [
      { id: "M55", min: 0, max: 55 },
      { id: "M61", min: 55, max: 61 },
      { id: "M67", min: 61, max: 67 },
      { id: "M73", min: 67, max: 73 },
      { id: "M81", min: 73, max: 81 },
      { id: "M89", min: 81, max: 89 },
      { id: "M96", min: 89, max: 96 },
      { id: "M102", min: 96, max: 102 },
      { id: "M109", min: 102, max: 109 },
      { id: "M+109", min: 109, max: null },
    ],
  },
  W: {
    U15: [
      { id: "W40_U15", min: 0, max: 40 },
      { id: "W44_U15", min: 40, max: 44 },
      { id: "W48_U15", min: 44, max: 48 },
      { id: "W53_U15", min: 48, max: 53 },
      { id: "W58_U15", min: 53, max: 58 },
      { id: "W63_U15", min: 58, max: 63 },
      { id: "W69_U15", min: 63, max: 69 },
      { id: "W+69_U15", min: 69, max: null },
    ],
    U17: [
      { id: "W44_U17", min: 0, max: 44 },
      { id: "W48_U17", min: 44, max: 48 },
      { id: "W53_U17", min: 48, max: 53 },
      { id: "W58_U17", min: 53, max: 58 },
      { id: "W63_U17", min: 58, max: 63 },
      { id: "W69_U17", min: 63, max: 69 },
      { id: "W77_U17", min: 69, max: 77 },
      { id: "W+77_U17", min: 77, max: null },
    ],
    SENIOR: [
      { id: "W45", min: 0, max: 45 },
      { id: "W49", min: 45, max: 49 },
      { id: "W55", min: 49, max: 55 },
      { id: "W59", min: 55, max: 59 },
      { id: "W64", min: 59, max: 64 },
      { id: "W71", min: 64, max: 71 },
      { id: "W76", min: 71, max: 76 },
      { id: "W81", min: 76, max: 81 },
      { id: "W87", min: 81, max: 87 },
      { id: "W+87", min: 87, max: null },
    ],
  },
};

const getAgeGroup = (athlete: Athlete): "U15" | "U17" | "SENIOR" => {
  const currentYear = 2026;
  const age = currentYear - (athlete.yearOfBirth || 2011);
  const declared = (athlete.category || "").toUpperCase();

  if (declared.includes("U15") || age <= 15) return "U15";
  if (declared.includes("U17") || age === 16 || age === 17) return "U17";
  return "SENIOR";
};

const getCleanCategoryName = (catStr: string): string => {
  if (!catStr) return "";
  return catStr
    .toUpperCase()
    .replace("_U15", "")
    .replace("_U17", "")
    .replace("(U15)", "")
    .replace("(U17)", "")
    .replace("U15", "")
    .replace("U17", "")
    .trim();
};

const getCategoryStatus = (weight: number, athlete: Athlete) => {
  if (!athlete || isNaN(weight)) return { isMismatch: false, liveCategory: athlete?.category || "" };

  const genderRegistry = PZPC_REGISTRY[athlete.gender];
  const declaredClean = athlete.category.toUpperCase().trim();
  
  let currentCategoryDef: AgeCategory | undefined;

  for (const group of Object.values(genderRegistry)) {
    const found = group.find(
      c => c.id.toUpperCase() === declaredClean || getCleanCategoryName(c.id) === getCleanCategoryName(declaredClean)
    );
    if (found) {
      currentCategoryDef = found;
      break;
    }
  }

  if (currentCategoryDef) {
    const isAboveMin = weight > currentCategoryDef.min;
    const isBelowMax = currentCategoryDef.max === null || weight <= currentCategoryDef.max;

    if (isAboveMin && isBelowMax) {
      return { isMismatch: false, liveCategory: athlete.category };
    }
  }

  const ageGroup = getAgeGroup(athlete);
  const groupCategories = genderRegistry[ageGroup];

  const matchingCategory = groupCategories.find(c => {
    return weight > c.min && (c.max === null || weight <= c.max);
  });

  const fallbackCategory = matchingCategory ? matchingCategory.id : groupCategories[groupCategories.length - 1].id;
  return { isMismatch: true, liveCategory: fallbackCategory };
};

export default function WeighInIndex() {
  const revalidator = useRevalidator();
  const [selected, setSelected] = useState<Athlete | null>(null);
  const [form, setForm] = useState({ bodyweight: "", snatch1: "", cj1: "" });
  const [imgSrc, setImgSrc] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  
  const videoRef = useRef<HTMLVideoElement>(null);

  // ZMIANA: Pobieramy listę zawodników bezpośrednio z bazy danych przez React Query
  const { data: athletes = [], isLoading } = useQuery({
    queryKey: ["weighInAthletesList"],
    queryFn: getAthletes,
    refetchInterval: 3000, // Automatyczne odświeżanie listy co 3 sekundy
  });

  const numericWeight = parseFloat(form.bodyweight);
  
  let isCategoryMismatch = false;
  let liveCategory = selected ? selected.category : "";

  if (selected && !isNaN(numericWeight)) {
    const status = getCategoryStatus(numericWeight, selected);
    isCategoryMismatch = status.isMismatch;
    liveCategory = status.liveCategory;
  }

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { aspectRatio: 1 } });
      if (videoRef.current) videoRef.current.srcObject = stream;
    } catch (err) { console.error("Kamera niedostępna", err); }
  };

  useEffect(() => {
    if (selected) {
      startCamera();
      setImgSrc(selected.imageUrl || null);
    } else {
      if (videoRef.current?.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach(track => track.stop());
      }
    }
  }, [selected]);

  const takePhoto = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement("canvas");
    canvas.width = 600; canvas.height = 600;
    canvas.getContext("2d")?.drawImage(video, 0, 0, 600, 600);
    setImgSrc(canvas.toDataURL("image/jpeg", 0.8));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || saving) return;
    setSaving(true);
    
    try {
      await updateAthlete(selected.id, {
        bodyweight: numericWeight,
        snatch1: parseInt(form.snatch1) || 0,
        cj1: parseInt(form.cj1) || 0,
        category: liveCategory ? liveCategory : selected.category, 
        imageUrl: imgSrc || undefined
      });
      
      revalidator.revalidate();
      setSelected(null);
      setImgSrc(null);
    } catch (e) {
      alert("Błąd zapisu");
    } finally { 
      setSaving(false); 
    }
  };

  const openAthlete = (a: Athlete) => {
    setSelected(a);
    setForm({
      bodyweight: a.bodyweight?.toString() ?? "",
      snatch1: a.snatch1?.toString() ?? "",
      cj1: a.cj1?.toString() ?? "",
    });
  };

  // ZMIANA: Obsługa ładowania na podstawie stanu zapytania React Query
  if (isLoading) {
    return (
      <div className="flex flex-col gap-4 items-center justify-center h-full min-h-[50vh]">
        <div className="w-10 h-10 border-4 border-amber-500 border-t-transparent rounded-full animate-spin" />
        <div className="italic opacity-40 uppercase font-black tracking-widest text-xs animate-pulse">Łączenie z bazą zawodników...</div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-12 py-6">
      <header className="flex justify-between items-end border-l-4 border-amber-500 pl-6">
        <div>
          <h1 className="text-6xl font-[1000] uppercase tracking-tighter italic">Rejestracja wagi</h1>
          <p className="text-white/30 font-black uppercase tracking-[0.4em] text-xs mt-2">Weryfikacja tożsamości i zgłoszenia podejść</p>
        </div>
        <div className="flex gap-4 mb-1 text-[10px] font-black uppercase tracking-widest text-white/40">
           <span>Wszyscy: {athletes.length}</span>
           <span className="text-amber-500">Zważeni: {athletes.filter(a => a.bodyweight).length}</span>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {[...athletes].sort((a, b) => a.lotNumber - b.lotNumber).map((a) => {
          const { isMismatch } = a.bodyweight ? getCategoryStatus(a.bodyweight, a) : { isMismatch: false };

          return (
            <button 
              key={a.id} 
              onClick={() => openAthlete(a)} 
              className={`group relative flex items-center gap-4 p-4 rounded-[2rem] border transition-all duration-300 cursor-pointer ${
                isMismatch
                ? "bg-red-500/10 border-red-500/40 hover:border-red-500" 
                : a.bodyweight 
                ? "bg-amber-500/5 border-amber-500/20 hover:border-amber-500/50" 
                : "bg-white/5 border-white/5 hover:border-amber-500/50 hover:bg-white/10"
              }`}
            >
              <div className="relative w-16 h-16 rounded-2xl overflow-hidden bg-black border border-white/10 shrink-0">
                {a.imageUrl ? (
                  <img src={a.imageUrl} className="w-full h-full object-cover" alt="" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-[8px] font-black opacity-20 group-hover:opacity-40 transition-opacity">BRAK FOTO</div>
                )}
              </div>
              
              <div className="text-left flex-1 min-w-0">
                <div className="flex justify-between items-center mr-2">
                  <p className="text-[10px] font-black text-amber-500 uppercase tracking-widest mb-1">Lot #{a.lotNumber}</p>
                  {a.bodyweight && (
                    <span className={`text-[9px] font-black px-1.5 py-0.5 rounded uppercase ${isMismatch ? "bg-red-600 text-white" : "bg-white/5 border border-white/10 text-amber-400"}`}>
                      {getCleanCategoryName(a.category)}
                    </span>
                  )}
                </div>
                <p className="font-black uppercase leading-tight truncate text-lg italic tracking-tight">{a.name}</p>
                <p className="text-[10px] text-white/30 uppercase font-bold truncate">{a.club}</p>
                
                {isMismatch && (
                  <p className="text-[9px] font-black text-red-500 uppercase tracking-tighter mt-1">⚠️ NIEPRAWIDŁOWA WAGA KATEGORII!</p>
                )}
              </div>

              {a.bodyweight && (
                <div className={`text-black font-black px-3 py-1 rounded-lg italic text-sm shadow-lg rotate-3 ${isMismatch ? "bg-red-500 text-white" : "bg-amber-500"}`}>
                  {a.bodyweight}kg
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* MODAL REJESTRACJI */}
      {selected && (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-2xl flex items-center justify-center z-[100] p-6">
          <form onSubmit={handleSave} className={`bg-[#0A0A0A] border rounded-[3rem] p-10 w-full max-w-5xl shadow-2xl grid grid-cols-1 md:grid-cols-2 gap-12 relative overflow-hidden transition-colors ${isCategoryMismatch ? "border-red-500/40" : "border-white/10"}`}>
            <div className={`absolute top-0 right-0 w-64 h-64 rounded-full blur-[100px] -mr-32 -mt-32 ${isCategoryMismatch ? "bg-red-500/10" : "bg-amber-500/5"}`} />

            <div className="space-y-8 relative z-10">
              <div className="flex justify-between items-start">
                <div>
                  <span className="bg-amber-500 text-black px-4 py-1 rounded-full text-[10px] font-black uppercase tracking-[0.2em]">Zawodnik #{selected.lotNumber}</span>
                  <h2 className="text-5xl font-[1000] italic uppercase tracking-tighter mt-4 leading-none">{selected.name}</h2>
                  <p className="text-white/30 text-xs uppercase font-black tracking-widest mt-2">{selected.club} • UR. {selected.yearOfBirth}</p>
                  <p className="text-xs font-bold text-blue-400 mt-1 uppercase">Zgłoszona kategoria: <span className="font-black underline">{getCleanCategoryName(selected.category)}</span></p>
                </div>
                
                <div className={`border px-4 py-3 rounded-2xl text-center min-w-[100px] ${isCategoryMismatch ? "bg-red-950/20 border-red-500 text-red-500" : "bg-zinc-900 border-white/10 text-amber-500"}`}>
                  <p className="text-[8px] font-black text-white/40 tracking-widest uppercase mb-1">Kat. z Wagi</p>
                  <p className="text-xl font-mono font-black">
                    {isNaN(numericWeight) ? "WPISZ WAGĘ" : getCleanCategoryName(liveCategory)}
                  </p>
                </div>
              </div>

              {isCategoryMismatch && (
                <div className="bg-red-600 text-white font-black p-4 rounded-2xl text-xs uppercase tracking-wider text-center border-2 border-red-400 shadow-xl">
                  ⚠️ UWAGA SĘDZIA! Waga ({form.bodyweight}kg) nie pasuje do zgłoszonej kategorii ({getCleanCategoryName(selected.category)}). System przeniesie zawodnika do właściwej grupy: <span className="underline">{getCleanCategoryName(liveCategory)}</span>!
                </div>
              )}

              <div className="space-y-4">
                <label className="block">
                  <span className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em] ml-2">Waga zawodnika (kg)</span>
                  <input type="number" step="0.01" required value={form.bodyweight} onChange={(e) => setForm({...form, bodyweight: e.target.value})} className={`w-full bg-white/5 border rounded-[1.5rem] p-6 text-5xl font-black text-center focus:outline-none transition-all mt-2 ${isCategoryMismatch ? "border-red-500 text-red-500 focus:border-red-400" : "border-white/10 text-amber-500 focus:border-amber-500"}`} autoFocus />
                </label>

                <div className="grid grid-cols-2 gap-4">
                  <label>
                    <span className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em] ml-2 text-blue-400">Rwanie (1P)</span>
                    <input type="number" required value={form.snatch1} onChange={(e) => setForm({...form, snatch1: e.target.value})} className="w-full bg-blue-500/5 border border-blue-500/20 rounded-2xl p-5 text-2xl font-black text-center focus:border-blue-500 outline-none mt-2" />
                  </label>
                  <label>
                    <span className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em] ml-2 text-purple-400">Podrzut (1P)</span>
                    <input type="number" required value={form.cj1} onChange={(e) => setForm({...form, cj1: e.target.value})} className="w-full bg-purple-500/5 border border-purple-500/20 rounded-2xl p-5 text-2xl font-black text-center focus:border-purple-500 outline-none mt-2" />
                  </label>
                </div>
              </div>

              <div className="flex flex-col gap-3 pt-4">
                <button type="submit" disabled={saving} className={`w-full py-6 font-[1000] rounded-[1.5rem] uppercase italic tracking-widest transition-all disabled:opacity-20 shadow-xl cursor-pointer ${isCategoryMismatch ? "bg-red-600 text-white hover:bg-red-500 shadow-red-600/10" : "bg-amber-500 text-black hover:bg-amber-400 shadow-amber-500/10"}`}>
                  {saving ? "Zapisywanie..." : isCategoryMismatch ? "Zmień kategorię i Zapisz" : "Zatwierdź oficjalnie"}
                </button>
                <button type="button" onClick={() => setSelected(null)} className="py-2 text-white/20 font-black uppercase text-[10px] tracking-widest hover:text-white transition-colors cursor-pointer">Anuluj i wróć</button>
              </div>
            </div>

            <div className="flex flex-col gap-6 items-center justify-center relative z-10">
               <div className="w-full aspect-square bg-black rounded-[2.5rem] overflow-hidden border-2 border-white/5 shadow-2xl relative group">
                 {!imgSrc ? (
                   <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover grayscale brightness-110" />
                 ) : (
                   <img src={imgSrc} className="w-full h-full object-cover" alt="Podgląd" />
                 )}
                 
                 <div className="absolute inset-x-0 bottom-8 flex justify-center px-8">
                   {!imgSrc ? (
                     <button type="button" onClick={takePhoto} className="w-full bg-white text-black py-4 rounded-2xl font-black uppercase text-xs shadow-2xl active:scale-95 transition-all cursor-pointer">Pstryknij Zdjęcie</button>
                   ) : (
                     <button type="button" onClick={() => setImgSrc(null)} className="w-full bg-red-600/90 text-white py-4 rounded-2xl font-black uppercase text-xs shadow-2xl backdrop-blur-md cursor-pointer">Powtórz zdjęcie</button>
                   )}
                 </div>
               </div>
               <p className="text-[10px] font-black text-white/20 tracking-[0.3em] uppercase">ID Photo System v1.0</p>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}