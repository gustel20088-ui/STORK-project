// app/routes/judges/control.tsx
import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router";
import { useMutation } from "@tanstack/react-query";
import { useQueryClient } from "@tanstack/react-query";
import { type Session } from "../../api";
import { castJudgeVote, type JudgeNumber, type JudgeVote } from "../../iwfEngine";
import { useAthletes, useCompetition, useSession } from "../../hooks/useApi";

type Vote = JudgeVote | null;

const toJudgeNumber = (value: string | null | undefined): JudgeNumber | null => {
  const parsed = value ? Number(value) : null;
  return parsed === 1 || parsed === 2 || parsed === 3 ? parsed : null;
};

export default function JudgeControl() {
  const queryClient = useQueryClient();
  const params = useParams();
  const [searchParams] = useSearchParams();
  const initialJudgeId = toJudgeNumber(params.id ?? searchParams.get("id"));

  const [selectedJudgeId, setSelectedJudgeId] = useState<JudgeNumber | null>(initialJudgeId);
  const [vote, setVote] = useState<Vote>(null);
  const [submitted, setSubmitted] = useState(false);

  const { data: session } = useSession("1", { refetchInterval: 500 });
  const { data: competition } = useCompetition("1", { refetchInterval: 500 });
  const { data: athletes = [] } = useAthletes({ refetchInterval: 1000 });
  const voteMutation = useMutation({
    mutationFn: ({ judgeId, decision }: { judgeId: JudgeNumber; decision: JudgeVote }) =>
      castJudgeVote(judgeId, decision),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["session"] });
      queryClient.invalidateQueries({ queryKey: ["competition"] });
      queryClient.invalidateQueries({ queryKey: ["athletes"] });
    },
  });

  const getJudgeRole = (id: number | null) => {
    switch (id) {
      case 1: return { name: "SEDZIA LEWY", color: "text-blue-400", border: "border-blue-500/20" };
      case 2: return { name: "SEDZIA GLOWNY", color: "text-amber-500", border: "border-amber-500/20" };
      case 3: return { name: "SEDZIA PRAWY", color: "text-emerald-400", border: "border-emerald-500/20" };
      default: return { name: "BRAK ROLI", color: "text-red-500", border: "border-red-500/20" };
    }
  };

  const role = getJudgeRole(selectedJudgeId);
  const currentAthlete = competition?.currentAthleteId
    ? athletes.find(athlete => athlete.id === competition.currentAthleteId)
    : null;
  const votingClosed = session?.status === "DISPLAY_VERDICT" || session?.status === "PAUSED";
  const canVote = !submitted && !votingClosed && !voteMutation.isPending;

  useEffect(() => {
    if (selectedJudgeId === null || !session) return;

    const fieldName = `judgeLight${selectedJudgeId}` as keyof Session;
    const myLightInDb = session[fieldName] as Vote;

    if (myLightInDb === null) {
      setVote(null);
      setSubmitted(false);
      return;
    }

    setVote(myLightInDb);
    setSubmitted(true);
  }, [session, selectedJudgeId]);

  const handleVote = async (decision: JudgeVote) => {
    if (selectedJudgeId === null || !canVote) return;

    setVote(decision);
    setSubmitted(true);

    try {
      await voteMutation.mutateAsync({ judgeId: selectedJudgeId, decision });
    } catch (err) {
      console.error("Blad zapisu glosu:", err);
      setSubmitted(false);
      setVote(null);
    }
  };

  if (selectedJudgeId === null) {
    return (
      <div className="h-screen bg-black flex flex-col items-center justify-center p-6 space-y-8 select-none uppercase italic">
        <div className="text-center">
          <h1 className="text-4xl font-[1000] tracking-tighter text-amber-500 italic uppercase">
            STORK <span className="text-white text-2xl opacity-20 tracking-widest">Judge</span>
          </h1>
          <p className="text-white/40 font-bold uppercase tracking-widest text-[10px] mt-2">
            Wybierz stanowisko sedziowskie
          </p>
        </div>
        <div className="w-full max-w-xs space-y-4">
          {([1, 2, 3] as const).map(id => (
            <button
              key={id}
              onClick={() => setSelectedJudgeId(id)}
              className={`w-full py-6 rounded-3xl border border-white/10 font-black text-lg transition-all active:scale-95 ${getJudgeRole(id).color} bg-zinc-950 hover:bg-zinc-900 cursor-pointer shadow-xl`}
            >
              {getJudgeRole(id).name}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen bg-black flex flex-col justify-between p-6 overflow-hidden select-none italic uppercase">
      <header className={`text-center py-4 border bg-zinc-950 rounded-3xl ${role.border}`}>
        <p className={`text-2xl font-[1000] italic tracking-tighter ${role.color}`}>{role.name}</p>
        <p className="text-[10px] text-white/30 font-black uppercase tracking-widest mt-1">
          {currentAthlete ? currentAthlete.name : "Oczekiwanie na zawodnika"}
        </p>
        <button
          onClick={() => setSelectedJudgeId(null)}
          className="text-[10px] text-white/30 font-black uppercase tracking-widest mt-2 hover:text-red-500 transition-colors cursor-pointer"
        >
          Zmien stanowisko
        </button>
      </header>

      <div className="flex-1 flex flex-col justify-center gap-6 py-8">
        {canVote ? (
          <>
            <button
              onClick={() => handleVote("white")}
              className="flex-1 bg-white rounded-[2.5rem] flex flex-col items-center justify-center active:scale-[0.98] transition-all hover:bg-zinc-100 cursor-pointer group"
            >
              <span className="text-black font-[1000] text-7xl italic tracking-tighter leading-none group-active:scale-105 transition-transform">GOOD</span>
              <span className="text-black/40 font-black text-xs uppercase tracking-[0.3em] mt-2">Zatwierdz podejscie</span>
            </button>
            <button
              onClick={() => handleVote("red")}
              className="flex-1 bg-red-600 rounded-[2.5rem] flex flex-col items-center justify-center active:scale-[0.98] transition-all hover:bg-red-500 cursor-pointer group"
            >
              <span className="text-white font-[1000] text-7xl italic tracking-tighter leading-none group-active:scale-105 transition-transform">BAD</span>
              <span className="text-white/40 font-black text-xs uppercase tracking-[0.3em] mt-2">Spal podejscie</span>
            </button>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center bg-zinc-950 border border-white/10 rounded-[3rem] animate-pulse">
            <div className={`w-36 h-36 rounded-full flex items-center justify-center border-4 border-white/5 transition-all shadow-2xl ${
              vote === "white" ? "bg-white" : vote === "red" ? "bg-red-600 shadow-[0_0_50px_rgba(220,38,38,0.5)]" : "bg-zinc-800"
            }`}>
              {vote === "white" ? (
                <div className="w-14 h-7 border-b-[10px] border-r-[10px] border-black rotate-45 mb-3 ml-1" />
              ) : vote === "red" ? (
                <div className="text-white font-black text-8xl leading-none select-none relative -top-1">X</div>
              ) : (
                <div className="text-white/20 font-black text-5xl">...</div>
              )}
            </div>
            <p className="mt-8 font-black uppercase tracking-[0.4em] text-white/30 text-xs">
              {voteMutation.isPending ? "Zapisywanie glosu..." : session?.decision ? `Werdykt: ${session.decision}` : "Glos zarejestrowany"}
            </p>
          </div>
        )}
      </div>

      <footer className="text-center py-2 opacity-20">
        <p className="text-[10px] font-black tracking-widest uppercase">System Sedziowski Stork v3.0</p>
      </footer>
    </div>
  );
}
