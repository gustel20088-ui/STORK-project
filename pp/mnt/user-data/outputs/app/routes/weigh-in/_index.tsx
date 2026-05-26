// app/routes/weigh-in/_index.tsx
import { Link } from "react-router";

const athletes = [
  { id: 1, name: "Jan Kowalski", category: "73kg", status: "done", weight: 72.6 },
  { id: 2, name: "Piotr Nowak", category: "73kg", status: "pending", weight: null },
  { id: 3, name: "Adam Wiśniewski", category: "89kg", status: "pending", weight: null },
  { id: 4, name: "Marek Zając", category: "89kg", status: "done", weight: 88.9 },
];

export default function WeighInIndex() {
  const done = athletes.filter((a) => a.status === "done").length;

  return (
    <div className="min-h-screen bg-gray-950 text-white p-6">
      <Link to="/" className="text-white/40 hover:text-white text-sm mb-6 block">← Powrót</Link>
      <h1 className="text-3xl font-black uppercase tracking-wide mb-2">⚖️ Ważenie</h1>
      <p className="text-white/40 mb-6">{done} / {athletes.length} zawodników zważonych</p>

      <div className="flex flex-col gap-3 max-w-lg">
        {athletes.map((a) => (
          <Link
            key={a.id}
            to={`/weigh-in/${a.id}`}
            className={`flex items-center justify-between p-4 rounded-xl border transition-all hover:scale-[1.01] ${
              a.status === "done"
                ? "bg-green-950 border-green-700/50 opacity-70"
                : "bg-gray-900 border-white/10 hover:border-white/30"
            }`}
          >
            <div>
              <p className="font-bold">{a.name}</p>
              <p className="text-xs text-white/40">{a.category}</p>
            </div>
            <div className="text-right">
              {a.status === "done" ? (
                <span className="text-green-400 font-mono font-bold">{a.weight} kg ✓</span>
              ) : (
                <span className="text-yellow-400 text-sm">Oczekuje →</span>
              )}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
