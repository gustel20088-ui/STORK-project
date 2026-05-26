import {
  castVote as persistJudgeVote,
  createSessionLog,
  getAthletes,
  getCompetition,
  getSession,
  overrideVerdict as persistJuryOverride,
  updateAthlete,
  updateCompetition,
  updateSession,
  type Athlete,
  type AttemptStatus,
  type AttemptDecision,
  type Competition,
  type JudgeId,
  type JudgeVote,
  type LightStatus,
  type Session,
} from "./api";

export type AttemptType = "snatch" | "cj";
export type AttemptNumber = 1 | 2 | 3;
export type JudgeNumber = JudgeId;
export type { JudgeVote };

export type ActiveAttempt = {
  athlete: Athlete;
  attemptNumber: AttemptNumber;
  weight: number;
  type: AttemptType;
};

type AttemptWeightField = "snatch1" | "snatch2" | "snatch3" | "cj1" | "cj2" | "cj3";
type AttemptStatusField =
  | "snatchStatus1"
  | "snatchStatus2"
  | "snatchStatus3"
  | "cjStatus1"
  | "cjStatus2"
  | "cjStatus3";

type AthleteAttemptPatch = Partial<Athlete> &
  Partial<Record<AttemptWeightField, number | null>> &
  Partial<Record<AttemptStatusField, AttemptStatus | null>>;

const STANDARD_TIMER_SECONDS = 60;
const CONSECUTIVE_TIMER_SECONDS = 120;
const VERDICT_SHOW_MS = 3000;

const weightFields: Record<AttemptType, Record<AttemptNumber, AttemptWeightField>> = {
  snatch: { 1: "snatch1", 2: "snatch2", 3: "snatch3" },
  cj: { 1: "cj1", 2: "cj2", 3: "cj3" },
};

const statusFields: Record<AttemptType, Record<AttemptNumber, AttemptStatusField>> = {
  snatch: { 1: "snatchStatus1", 2: "snatchStatus2", 3: "snatchStatus3" },
  cj: { 1: "cjStatus1", 2: "cjStatus2", 3: "cjStatus3" },
};

const judgeFields: Record<JudgeNumber, "judgeLight1" | "judgeLight2" | "judgeLight3"> = {
  1: "judgeLight1",
  2: "judgeLight2",
  3: "judgeLight3",
};

const delay = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));

const isResolvedAttemptStatus = (status: unknown): status is AttemptDecision | "PASS" =>
  status === "GOOD" || status === "BAD" || status === "PASS";

const readWeight = (athlete: Athlete, type: AttemptType, attemptNumber: AttemptNumber): number => {
  const value = athlete[weightFields[type][attemptNumber]];
  return typeof value === "number" && value > 0 ? value : 0;
};

const readStatus = (
  athlete: Athlete,
  type: AttemptType,
  attemptNumber: AttemptNumber
): AttemptStatus | null => {
  const value = athlete[statusFields[type][attemptNumber]];
  return value === "GOOD" || value === "BAD" || value === "WAIT" || value === "PASS" ? value : null;
};

export const evaluateMajority = (lights: readonly LightStatus[]): AttemptDecision | null => {
  const whiteVotes = lights.filter(light => light === "white").length;
  const redVotes = lights.filter(light => light === "red").length;

  if (whiteVotes >= 2) return "GOOD";
  if (redVotes >= 2) return "BAD";

  return null;
};

export const getCurrentAttemptForAthlete = (
  athlete: Athlete,
  type: AttemptType
): ActiveAttempt | null => {
  for (const attemptNumber of [1, 2, 3] as const) {
    const status = readStatus(athlete, type, attemptNumber);
    if (!isResolvedAttemptStatus(status)) {
      const declaredWeight = readWeight(athlete, type, attemptNumber);
      const previousWeight =
        attemptNumber === 1 ? 0 : readWeight(athlete, type, (attemptNumber - 1) as AttemptNumber);
      const weight = Math.max(declaredWeight, previousWeight);

      return weight > 0 ? { athlete, attemptNumber, weight, type } : null;
    }
  }

  return null;
};

export const getIwfOrder = (athletes: readonly Athlete[], type: AttemptType): ActiveAttempt[] => {
  return athletes
    .filter(athlete => athlete.status !== "WITHDRAWN")
    .map(athlete => getCurrentAttemptForAthlete(athlete, type))
    .filter((attempt): attempt is ActiveAttempt => attempt !== null)
    .sort((a, b) => {
      if (a.weight !== b.weight) return a.weight - b.weight;
      if (a.attemptNumber !== b.attemptNumber) return a.attemptNumber - b.attemptNumber;

      return (Number(a.athlete.lotNumber) || Number.MAX_SAFE_INTEGER) -
        (Number(b.athlete.lotNumber) || Number.MAX_SAFE_INTEGER);
    });
};

export const getAutomaticNextWeight = (
  athlete: Athlete,
  type: AttemptType,
  attemptNumber: AttemptNumber,
  decision: AttemptDecision
): number | null => {
  if (attemptNumber === 3) return null;

  const currentWeight = readWeight(athlete, type, attemptNumber);
  const nextAttemptNumber = (attemptNumber + 1) as AttemptNumber;
  const nextDeclaredWeight = readWeight(athlete, type, nextAttemptNumber);

  if (nextDeclaredWeight > 0) return null;
  return decision === "GOOD" ? currentWeight + 1 : currentWeight;
};

const calculateBestLift = (athlete: Athlete, type: AttemptType): number | null => {
  const goodWeights = ([1, 2, 3] as const)
    .filter(attemptNumber => readStatus(athlete, type, attemptNumber) === "GOOD")
    .map(attemptNumber => readWeight(athlete, type, attemptNumber));

  return goodWeights.length > 0 ? Math.max(...goodWeights) : null;
};

export const buildAttemptResultPatch = (
  athlete: Athlete,
  type: AttemptType,
  attemptNumber: AttemptNumber,
  decision: AttemptDecision
): AthleteAttemptPatch => {
  const patch: AthleteAttemptPatch = {
    [statusFields[type][attemptNumber]]: decision,
  };

  const nextWeight = getAutomaticNextWeight(athlete, type, attemptNumber, decision);
  if (nextWeight !== null && attemptNumber < 3) {
    const nextAttempt = (attemptNumber + 1) as AttemptNumber;
    patch[weightFields[type][nextAttempt]] = nextWeight;
    patch[statusFields[type][nextAttempt]] = "WAIT";
  }

  const patchedAthlete = { ...athlete, ...patch };
  const snatchResult = calculateBestLift(patchedAthlete, "snatch");
  const cjResult = calculateBestLift(patchedAthlete, "cj");

  patch.snatchResult = snatchResult;
  patch.cjResult = cjResult;
  patch.total = snatchResult !== null && cjResult !== null ? snatchResult + cjResult : null;

  return patch;
};

export const buildPassAttemptPatch = (
  athlete: Athlete,
  type: AttemptType,
  attemptNumber: AttemptNumber
): AthleteAttemptPatch => {
  const patch: AthleteAttemptPatch = {
    [statusFields[type][attemptNumber]]: "PASS",
  };

  if (attemptNumber < 3) {
    const currentWeight = readWeight(athlete, type, attemptNumber);
    const nextAttempt = (attemptNumber + 1) as AttemptNumber;

    if (currentWeight > 0) {
      patch[weightFields[type][nextAttempt]] = currentWeight;
      patch[statusFields[type][nextAttempt]] = "WAIT";
    }
  }

  return patch;
};

const getActiveGroupAthletes = (athletes: readonly Athlete[], competition: Competition): Athlete[] => {
  const activeGroup = String(competition.groupName || "A").toUpperCase();
  return athletes.filter(athlete =>
    athlete.status !== "WITHDRAWN" &&
    String(athlete.group || "").toUpperCase() === activeGroup
  );
};

const buildCompetitionPatchForNextAttempt = (
  order: readonly ActiveAttempt[],
  currentAthleteId: string,
  fallbackType: AttemptType
): Partial<Competition> => {
  const nextAttempt = order[0] ?? null;
  const followingAttempt = order[1] ?? null;

  if (!nextAttempt) {
    return fallbackType === "snatch"
      ? { currentAthleteId: null, nextAthleteId: null, currentAttempt: "cj", currentAttemptNumber: 1 }
      : { currentAthleteId: null, nextAthleteId: null, phase: "finished" };
  }

  return {
    currentAthleteId: nextAttempt.athlete.id,
    nextAthleteId: followingAttempt?.athlete.id ?? null,
    lastAthleteId: currentAthleteId,
    currentAttempt: nextAttempt.type,
    currentAttemptNumber: nextAttempt.attemptNumber,
  };
};

const getTimerSecondsForNextAthlete = (
  currentAthleteId: string,
  nextAthleteId: string | null
): number => nextAthleteId === currentAthleteId ? CONSECUTIVE_TIMER_SECONDS : STANDARD_TIMER_SECONDS;

export const buildNextRound = (
  athletes: readonly Athlete[],
  competition: Competition,
  currentAthleteId: string,
  completedType: AttemptType
): { competitionPatch: Partial<Competition>; timerSeconds: number } => {
  const groupAthletes = getActiveGroupAthletes(athletes, competition);
  const sameLiftOrder = getIwfOrder(groupAthletes, completedType);

  if (sameLiftOrder.length > 0) {
    const competitionPatch = buildCompetitionPatchForNextAttempt(sameLiftOrder, currentAthleteId, completedType);
    return {
      competitionPatch,
      timerSeconds: getTimerSecondsForNextAthlete(currentAthleteId, competitionPatch.currentAthleteId ?? null),
    };
  }

  if (completedType === "snatch") {
    const cjOrder = getIwfOrder(groupAthletes, "cj");
    const competitionPatch = buildCompetitionPatchForNextAttempt(cjOrder, currentAthleteId, "cj");
    return {
      competitionPatch,
      timerSeconds: getTimerSecondsForNextAthlete(currentAthleteId, competitionPatch.currentAthleteId ?? null),
    };
  }

  return {
    competitionPatch: { currentAthleteId: null, nextAthleteId: null, phase: "finished" },
    timerSeconds: STANDARD_TIMER_SECONDS,
  };
};

export const commitVerdictAndAdvance = async (
  athleteId: string,
  type: AttemptType,
  attemptNumber: AttemptNumber,
  decision: AttemptDecision,
  options: {
    logAction?: "VERDICT_REACHED" | "MANUAL_OVERRIDE" | "TIMER_TIMEOUT";
    logPayload?: Record<string, any>;
    skipDisplayDelay?: boolean;
  } = {}
): Promise<void> => {
  const [athletes, competition] = await Promise.all([getAthletes(), getCompetition()]);
  const athlete = athletes.find(candidate => candidate.id === athleteId);

  if (!athlete) {
    throw new Error(`Cannot commit verdict: athlete ${athleteId} was not found.`);
  }

  const athletePatch = buildAttemptResultPatch(athlete, type, attemptNumber, decision);
  const updatedAthlete = await updateAthlete(athleteId, athletePatch);
  await createSessionLog({
    athleteId,
    actionType: options.logAction ?? "VERDICT_REACHED",
    payload: { decision, type, attemptNumber, athletePatch, ...options.logPayload },
  });

  const updatedAthletes = athletes.map(candidate =>
    candidate.id === athleteId ? { ...candidate, ...updatedAthlete } : candidate
  );
  const { competitionPatch, timerSeconds } = buildNextRound(updatedAthletes, competition, athleteId, type);

  await updateCompetition(competitionPatch);
  if (!options.skipDisplayDelay) {
    await delay(VERDICT_SHOW_MS);
  }
  await updateSession({
    judgeLight1: null,
    judgeLight2: null,
    judgeLight3: null,
    decision: null,
    juryOverride: null,
    firstVoteAt: null,
    verdictAt: null,
    status: competitionPatch.phase === "finished" ? "PAUSED" : "PREPARATION",
    timerRunning: false,
    timerSeconds,
    timerEndsAt: null,
  });
};

export const passAttemptAndAdvance = async (
  athleteId: string,
  type: AttemptType,
  attemptNumber: AttemptNumber
): Promise<void> => {
  const [athletes, competition] = await Promise.all([getAthletes(), getCompetition()]);
  const athlete = athletes.find(candidate => candidate.id === athleteId);

  if (!athlete) {
    throw new Error(`Cannot pass attempt: athlete ${athleteId} was not found.`);
  }

  const athletePatch = buildPassAttemptPatch(athlete, type, attemptNumber);
  const updatedAthlete = await updateAthlete(athleteId, athletePatch);
  await createSessionLog({
    athleteId,
    actionType: "PASS_ATTEMPT",
    payload: { type, attemptNumber, athletePatch },
  });

  const updatedAthletes = athletes.map(candidate =>
    candidate.id === athleteId ? { ...candidate, ...updatedAthlete } : candidate
  );
  const { competitionPatch, timerSeconds } = buildNextRound(updatedAthletes, competition, athleteId, type);

  await updateCompetition(competitionPatch);
  await updateSession({
    judgeLight1: null,
    judgeLight2: null,
    judgeLight3: null,
    decision: null,
    juryOverride: null,
    firstVoteAt: null,
    verdictAt: null,
    status: competitionPatch.phase === "finished" ? "PAUSED" : "PREPARATION",
    timerRunning: false,
    timerSeconds,
    timerEndsAt: null,
  });
};

export const applyJuryOverride = async (decision: AttemptDecision): Promise<void> => {
  const [session, competition] = await Promise.all([getSession(), getCompetition()]);

  if (!competition.currentAthleteId) return;

  await persistJuryOverride(decision);
  await updateSession({
    decision,
    juryOverride: decision,
    status: "DISPLAY_VERDICT",
    timerRunning: false,
    timerEndsAt: null,
    verdictAt: new Date().toISOString(),
  });

  await commitVerdictAndAdvance(
    competition.currentAthleteId,
    competition.currentAttempt,
    competition.currentAttemptNumber,
    decision,
    {
      logAction: "MANUAL_OVERRIDE",
      logPayload: {
        previousDecision: session.decision,
        judgeLights: [session.judgeLight1, session.judgeLight2, session.judgeLight3],
      },
      skipDisplayDelay: true,
    }
  );
};

export const handleTimerTimeout = async (): Promise<void> => {
  const [session, competition] = await Promise.all([getSession(), getCompetition()]);
  const now = Date.now();
  const hasExpiredEndsAt = session.timerEndsAt ? new Date(session.timerEndsAt).getTime() <= now : false;
  const hasExpiredSeconds = session.timerSeconds <= 0;

  if (session.status !== "CLOCK_RUNNING" || (!hasExpiredSeconds && !hasExpiredEndsAt) || !competition.currentAthleteId) {
    return;
  }

  await updateSession({
    decision: "BAD",
    status: "DISPLAY_VERDICT",
    timerRunning: false,
    timerSeconds: 0,
    timerEndsAt: null,
    verdictAt: new Date().toISOString(),
  });

  await commitVerdictAndAdvance(
    competition.currentAthleteId,
    competition.currentAttempt,
    competition.currentAttemptNumber,
    "BAD",
    {
      logAction: "TIMER_TIMEOUT",
      logPayload: {
        timerSeconds: session.timerSeconds,
        timerEndsAt: session.timerEndsAt,
      },
    }
  );
};

export const processJudgeSession = async (session: Session, competition: Competition): Promise<AttemptDecision | null> => {
  if (session.decision || session.status === "DISPLAY_VERDICT") return session.decision;

  const decision = evaluateMajority([session.judgeLight1, session.judgeLight2, session.judgeLight3]);
  if (!decision) return null;

  const now = new Date().toISOString();
  await updateSession({
    decision,
    verdictAt: now,
    status: "DISPLAY_VERDICT",
    timerRunning: false,
    timerEndsAt: null,
  });
  if (competition.currentAthleteId) {
    await commitVerdictAndAdvance(
      competition.currentAthleteId,
      competition.currentAttempt,
      competition.currentAttemptNumber,
      decision,
      {
        logPayload: {
          lights: [session.judgeLight1, session.judgeLight2, session.judgeLight3],
        },
      }
    );
  }

  return decision;
};

export const castJudgeVote = async (
  judgeNumber: JudgeNumber,
  vote: JudgeVote
): Promise<AttemptDecision | null> => {
  const [sessionBefore, competition] = await Promise.all([getSession(), getCompetition()]);
  const judgeField = judgeFields[judgeNumber];

  if (sessionBefore[judgeField] !== null || sessionBefore.status === "DISPLAY_VERDICT") {
    return sessionBefore.decision;
  }

  const now = new Date().toISOString();
  await persistJudgeVote(judgeNumber, vote);
  await createSessionLog({
    athleteId: competition.currentAthleteId,
    actionType: "VOTE_SUBMITTED",
    payload: { judge: judgeNumber, vote },
  });

  const sessionPatch: Partial<Session> = {
    timerRunning: false,
    timerEndsAt: null,
    status: "VOTING",
    firstVoteAt: sessionBefore.firstVoteAt ?? now,
  };

  if (sessionBefore.timerRunning) {
    await createSessionLog({
      athleteId: competition.currentAthleteId,
      actionType: "TIMER_STOP",
      payload: { reason: "FIRST_JUDGE_VOTE", judge: judgeNumber },
    });
  }

  await updateSession(sessionPatch);
  const sessionAfter = await getSession();
  return processJudgeSession(sessionAfter, competition);
};

export const handleApproveAttempt = commitVerdictAndAdvance;
