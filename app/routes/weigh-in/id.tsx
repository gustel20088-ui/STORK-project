// app/routes/weight-in/id.tsx
import { useState, useEffect, useRef } from "react";
import { Link, useParams, useNavigate, useRevalidator } from "react-router";
import { getAthlete, updateAthlete, type Athlete } from "~/api";

type AgeCategory = {
  id: string;
  min: number;
  max: number | null;
};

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

  const genderKey = (athlete.gender === "W" || athlete.gender === "M") ? athlete.gender : "M";
  const genderRegistry = PZPC_REGISTRY[genderKey];
  const declaredClean = (athlete.category || "").toUpperCase().trim();
  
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

export default function WeighInAthlete() {
  const { id } = useParams();
  const navigate = useNavigate();
  const revalidator = useRevalidator();
  
  const [athlete, setAthlete] = useState<Athlete | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [weight, setWeight] = useState("");
  const [snatch, setSnatch] = useState("");
  const [cj, setCj] = useState("");
  const [imgSrc, setImgSrc] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!id) {
      setError("Brak parametru ID w adresie URL przeglądarki.");
      return;
    }

    getAthlete(id)
      .then((fetchedAthlete) => {
        setAthlete(fetchedAthlete);
        setWeight(fetchedAthlete.bodyweight?.toString() || "");
        setSnatch(fetchedAthlete.snatch1?.toString() ?? "");
        setCj(fetchedAthlete.cj1?.toString() ?? "");
        setImgSrc(fetchedAthlete.imageUrl || null);
        setError(null);
      })
      .catch((err: unknown) => {
        console.error("Nie znaleziono zawodnika", err);
        if (err instanceof Error) {
          setError(err.message);
        } else {
          setError("Wystąpił nieoczekiwany błąd podczas komunikacji z bazą danych.");
        }
      });

    startCamera();

    return () => {
      if (videoRef.current?.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, [id]);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { aspectRatio: 1 } });
      if (videoRef.current) videoRef.current.srcObject = stream;
    } catch (err) { 
      console.error("Kamera niedostępna", err); 
    }
  };

  const takePhoto = () => {
    const canvas = document.createElement("canvas");
    canvas.width = 600; canvas.height = 600;
    if (videoRef.current) canvas.getContext("2d")?.drawImage(videoRef.current, 0, 0, 600, 600);
    setImgSrc(canvas.toDataURL("image/jpeg"));
  };

  const weightParsed = parseFloat(weight);
  
  const { isMismatch: isCategoryMismatch, liveCategory } = athlete
    ? getCategoryStatus(weightParsed, athlete)
    : { isMismatch: false, liveCategory: "" };

  const handleSave = async () => {
    if (!athlete || isNaN(weightParsed)) {
      alert("Proszę wpisać poprawną wagę zawodnika.");
      return;
    }

    try {
      await updateAthlete(athlete.id, {
        bodyweight: weightParsed,
        snatch1: parseInt(snatch) || 0,
        cj1: parseInt(cj) || 0,
        category: liveCategory || athlete.category, 
        imageUrl: imgSrc || undefined
      });

      revalidator.revalidate();
      setTimeout(() => { navigate("/weigh-in"); }, 50);
    } catch (e) {
      alert("Błąd podczas aktualizacji danych zawodnika.");
    }
  };

  // --- RENDERING DIAGNOSTYKI BŁĘDÓW ---
  if (error) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-red-950/20 border-2 border-red-500/40 p-8 rounded-3xl text-center shadow-2xl">
          <div className="w-16 h-16 bg-red-500/10 border border-red-500/30 rounded-2xl flex items-center justify-center mx-auto mb-4 text-2xl">❌</div>
          <h2 className="text-xl font-black text-white uppercase tracking-tight mb-2">Błąd krytyczny połączenia</h2>
          <p className="text-xs text-zinc-400 leading-relaxed font-mono bg-black/40 p-4 rounded-xl border border-white/5 text-left overflow-x-auto max-h-40">{error}</p>
          <Link to="/weigh-in" className="mt-6 inline-block w-full bg-white text-black py-3 rounded-xl font-black uppercase text-xs tracking-wider hover:bg-zinc-200 transition-colors">
            ← Powrót do listy wagowej
          </Link>
        </div>
      </div>
    );
  }

  if (!athlete) {
    return (
      <div className="min-h-screen bg-gray-950 flex flex-col items-center justify-center gap-4 text-white font-black">
        <div className="w-12 h-12 border-4 border-amber-500 border-t-transparent rounded-full animate-spin" />
        <span className="text-xs uppercase tracking-widest opacity-40 animate-pulse">Inicjalizacja modułu wagowego...</span>
      </div>
    );
  }

  return (
    <div className={`min-h-screen text-white p-6 max-w-2xl mx-auto flex flex-col gap-8 transition-colors ${isCategoryMismatch ? "bg-red-950/20" : "bg-gray-950"}`}>
      <Link to="/weigh-in" className="text-white/40 hover:text-white text-sm transition-colors">← Lista zawodników</Link>

      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-5xl font-[1000] italic uppercase tracking-tighter leading-none">{athlete.name}</h1>
          <p className="text-blue-500 font-black uppercase text-xs mt-2 tracking-widest">{athlete.club} • UR. {athlete.yearOfBirth}</p>
          <p className="text-sm font-bold text-zinc-400 mt-2 uppercase">Zadeklarowana kategoria: <span className="text-amber-500 font-black">{getCleanCategoryName(athlete.category)}</span></p>
        </div>
        <div className="w-24 h-24 rounded-2xl overflow-hidden border border-white/10 shrink-0 bg-black">
            {imgSrc ? <img src={imgSrc} className="w-full h-full object-cover" alt="Podgląd" /> : <div className="w-full h-full bg-white/5" />}
        </div>
      </div>

      {isCategoryMismatch && (
        <div className="bg-red-600 text-white font-black p-4 rounded-2xl text-xs uppercase text-center border border-red-400">
          ⚠️ ALARM: Waga ({weightParsed}kg) nie zgadza się ze zgłoszoną kategorią ({getCleanCategoryName(athlete.category)}). System zmieni ją na: {getCleanCategoryName(liveCategory)}.
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="space-y-6">
            <label className="flex flex-col gap-2">
                <span className="text-xs font-black opacity-30 uppercase">Waga Ciała (kg)</span>
                <input type="number" step="0.01" value={weight} onChange={(e) => setWeight(e.target.value)} className={`bg-zinc-900 border rounded-xl px-4 py-4 text-3xl font-black focus:outline-none transition-all ${isCategoryMismatch ? "border-red-500 text-red-500" : "border-white/10 text-amber-500 focus:border-amber-500"}`} placeholder="0.00" autoFocus />
            </label>

            <div className="grid grid-cols-2 gap-4">
                <label className="flex flex-col gap-2">
                    <span className="text-[10px] font-black text-blue-500 uppercase">Rwanie (1)</span>
                    <input type="number" value={snatch} onChange={(e) => setSnatch(e.target.value)} className="bg-zinc-900 border border-white/10 rounded-xl p-4 text-xl font-black outline-none focus:border-blue-500 text-blue-400" />
                </label>
                <label className="flex flex-col gap-2">
                    <span className="text-[10px] font-black text-purple-500 uppercase">Podrzut (1)</span>
                    <input type="number" value={cj} onChange={(e) => setCj(e.target.value)} className="bg-zinc-900 border border-white/10 rounded-xl p-4 text-xl font-black outline-none focus:border-purple-500 text-purple-400" />
                </label>
            </div>
        </div>

        <div className="space-y-4">
            <div className="aspect-square bg-black rounded-3xl overflow-hidden border border-white/5 relative shadow-2xl">
                {!imgSrc ? <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover grayscale brightness-110" /> : <img src={imgSrc} className="w-full h-full object-cover" alt="Podgląd" />}
            </div>
            <button onClick={imgSrc ? () => setImgSrc(null) : takePhoto} className={`w-full py-4 rounded-xl font-black uppercase text-sm cursor-pointer transition-all ${imgSrc ? "bg-red-950/40 text-red-500 border border-red-500/20" : "bg-white text-black hover:bg-zinc-200"}`}>
                {imgSrc ? "Powtórz zdjęcie" : "Zrób zdjęcie"}
            </button>
        </div>
      </div>

      <button onClick={handleSave} className={`w-full py-6 rounded-3xl font-[1000] italic uppercase text-2xl tracking-widest shadow-2xl transition-all cursor-pointer text-center ${isCategoryMismatch ? "bg-red-600 hover:bg-red-500 text-white" : "bg-green-600 hover:bg-green-500 text-white"}`}>
        {isCategoryMismatch ? "Zmień kategorię i Zapisz" : "Zapisz zawodnika"}
      </button>
    </div>
  );
}