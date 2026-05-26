import {
  useEffect,
  useRef,
} from "react";
import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryOptions,
} from "@tanstack/react-query";
import {
  getAthletes,
  getCompetition,
  getGroups,
  getSession,
  getSessionLogs,
  castVote,
  createSessionLog,
  updateAthlete,
  updateCompetition,
  type Athlete,
  type Competition,
  type GroupConfig,
  type JudgeId,
  type JudgeVote,
  type Session,
  type SessionLog,
} from "../api";
import { applyJuryOverride, handleTimerTimeout } from "../iwfEngine";

type QueryOptions<T> = Omit<UseQueryOptions<T, Error>, "queryKey" | "queryFn">;

export const useAthletes = (options?: QueryOptions<Athlete[]>) =>
  useQuery({
    queryKey: ["athletes"],
    queryFn: getAthletes,
    ...options,
  });

export const useCompetition = (id = "1", options?: QueryOptions<Competition>) =>
  useQuery({
    queryKey: ["competition", id],
    queryFn: () => getCompetition(id),
    ...options,
  });

export const useSession = (id = "1", options?: QueryOptions<Session>) =>
  useQuery({
    queryKey: ["session", id],
    queryFn: () => getSession(id),
    ...options,
  });

export const useGroups = (options?: QueryOptions<GroupConfig[]>) =>
  useQuery({
    queryKey: ["groups"],
    queryFn: getGroups,
    ...options,
  });

export const useSessionLogs = (options?: QueryOptions<SessionLog[]>) =>
  useQuery({
    queryKey: ["logs"],
    queryFn: getSessionLogs,
    ...options,
  });

type UpdateAthleteVariables = {
  id: string;
  data: Partial<Athlete>;
};

export const useUpdateAthlete = (): UseMutationResult<Athlete, Error, UpdateAthleteVariables> => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }) => updateAthlete(id, data),
    onSuccess: (_updatedAthlete, variables) => {
      queryClient.invalidateQueries({ queryKey: ["athletes"] });
      queryClient.invalidateQueries({ queryKey: ["athlete", variables.id] });
      queryClient.invalidateQueries({ queryKey: ["session"] });
      queryClient.invalidateQueries({ queryKey: ["competition"] });
    },
  });
};

type CastVoteVariables = {
  judgeId: JudgeId;
  decision: JudgeVote;
};

export const useCastVote = (): UseMutationResult<Session, Error, CastVoteVariables> => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ judgeId, decision }) => castVote(judgeId, decision),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["session"] });
      queryClient.invalidateQueries({ queryKey: ["competition"] });
      queryClient.invalidateQueries({ queryKey: ["athletes"] });
    },
  });
};

export const useCreateSessionLog = (): UseMutationResult<
  SessionLog,
  Error,
  Omit<SessionLog, "id" | "timestamp">
> => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createSessionLog,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["logs"] });
    },
  });
};

export const useJuryOverride = (): UseMutationResult<void, Error, { decision: "GOOD" | "BAD" }> => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ decision }) => applyJuryOverride(decision),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["session"] });
      queryClient.invalidateQueries({ queryKey: ["competition"] });
      queryClient.invalidateQueries({ queryKey: ["athletes"] });
      queryClient.invalidateQueries({ queryKey: ["logs"] });
    },
  });
};

export const useTimerTimeoutMonitor = () => {
  const queryClient = useQueryClient();
  const inFlightRef = useRef(false);
  const { data: session } = useSession("1", { refetchInterval: 1000 });
  const { data: competition } = useCompetition("1", { refetchInterval: 1000 });

  useEffect(() => {
    if (!session || !competition?.currentAthleteId || inFlightRef.current) return;
    if (session.status !== "CLOCK_RUNNING") return;

    const now = Date.now();
    const endsAtExpired = session.timerEndsAt ? new Date(session.timerEndsAt).getTime() <= now : false;
    const secondsExpired = session.timerSeconds <= 0;
    if (!endsAtExpired && !secondsExpired) return;

    inFlightRef.current = true;
    handleTimerTimeout()
      .then(() => Promise.all([
        queryClient.invalidateQueries({ queryKey: ["session"] }),
        queryClient.invalidateQueries({ queryKey: ["competition"] }),
        queryClient.invalidateQueries({ queryKey: ["athletes"] }),
        queryClient.invalidateQueries({ queryKey: ["logs"] }),
      ]))
      .finally(() => {
        inFlightRef.current = false;
      });
  }, [competition?.currentAthleteId, queryClient, session]);
};

type UpdateCompetitionVariables = {
  id?: string;
  data: Partial<Competition>;
};

export const useUpdateCompetition = (): UseMutationResult<
  Competition,
  Error,
  UpdateCompetitionVariables
> => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id = "1", data }) => updateCompetition(id, data),
    onSuccess: (_updatedCompetition, variables) => {
      queryClient.invalidateQueries({ queryKey: ["competition"] });
      queryClient.invalidateQueries({ queryKey: ["competition", variables.id ?? "1"] });
    },
  });
};
