import { Link } from "react-router";
 
const roles = [
  {
    path: "/admin/create",
    label: "Admin",
    description: "Zarządzaj zawodami i zawodnikami",
    icon: "⚙️",
    color: "bg-slate-800 hover:bg-slate-700",
  },
  {
    path: "/weigh-in",
    label: "Ważenie",
    description: "Rejestracja wagi i prób startowych",
    icon: "⚖️",
    color: "bg-blue-900 hover:bg-blue-800",
  },
  {
    path: "/timekeeper",
    label: "Zegar",
    description: "Odliczanie czasu (60s / 120s)",
    icon: "⏱️",
    color: "bg-red-900 hover:bg-red-800",
  },
  {
    path: "/marshal",
    label: "Marszałek",
    description: "Kolejność startowa zawodników",
    icon: "📋",
    color: "bg-green-900 hover:bg-green-800",
  },
  {
    path: "/platform",
    label: "Podium",
    description: "Ekran przy platformie",
    icon: "🏋️",
    color: "bg-purple-900 hover:bg-purple-800",
  },
  {
    path: "/warmup",
    label: "Rozgrzewka",
    description: "Sala rozgrzewkowa",
    icon: "🔥",
    color: "bg-orange-800 hover:bg-orange-700",
  },
  {
    path: "/audience",
    label: "Widownia",
    description: "Wyniki na żywo dla publiczności",
    icon: "📺",
    color: "bg-indigo-900 hover:bg-indigo-800",
  },
];
 
const judges = [
  { id: 1, label: "Lewy",     color: "hover:bg-blue-400 hover:text-black border-blue-500/30" },
  { id: 2, label: "Główny",   color: "hover:bg-amber-400 hover:text-black border-amber-500/30" },
  { id: 3, label: "Prawy",    color: "hover:bg-emerald-400 hover:text-black border-emerald-500/30" },
];
 
export default function Index() {
  return (
    <div className="min-h-screen bg-gray-950 text-white flex flex-col items-center justify-center p-6">
      <div className="mb-10 text-center">
        <h1 className="text-5xl font-black tracking-tight uppercase mb-2">
          🏋️ Weightlifting
        </h1>
        <p className="text-gray-400 text-lg">System zarządzania zawodami — wybierz rolę</p>
      </div>
 
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 w-full max-w-4xl">
        {roles.map((role) => (
          <Link
            key={role.path}
            to={role.path}
            className={`${role.color} rounded-xl p-5 flex flex-col gap-2 transition-all duration-150 border border-white/10 hover:scale-105 hover:shadow-xl`}
          >
            <span className="text-3xl">{role.icon}</span>
            <span className="font-bold text-lg">{role.label}</span>
            <span className="text-xs text-white/60">{role.description}</span>
          </Link>
        ))}
 
        {/* Kafelek sędziów z wyborem stanowiska */}
        <div className="bg-yellow-700 rounded-xl p-5 flex flex-col gap-4 border border-white/10 col-span-2 md:col-span-1">
          <div className="flex flex-col gap-1">
            <span className="text-3xl">🟡</span>
            <span className="font-bold text-lg leading-tight">Sędziowie</span>
            <span className="text-[10px] text-white/60 uppercase font-black">Wybierz stanowisko:</span>
          </div>
 
          <div className="grid grid-cols-3 gap-2">
  {judges.map(({ id, label, color }) => (
    <Link
      key={id}
      to={`/judges/${id}`}
      className={`bg-black/30 ${color} py-2 rounded text-center font-black text-sm transition-colors border`}
      title={label}
    >
      {label} {/* <--- TERAZ WYŚWIETLI: Lewy, Główny, Prawy */}
    </Link>
  ))}
</div>
        </div>
      </div>
    </div>
  );
}
