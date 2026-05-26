// app/api.ts
import axios, { type AxiosResponse } from "axios";

// Instancja API
const api = axios.create({
  baseURL: "http://localhost:3001",
  headers: { "Content-Type": "application/json" },
});

// --- TYPY DANYCH ---
export type AttemptStatus = "GOOD" | "BAD" | "WAIT" | "PASS";
export type AthleteStatus = "OK" | "NO_MEDICAL" | "NO_WEIGHT" | "ABSENT" | "WITHDRAWN" | string;

export type Athlete = {
  id: string;
  name: string;
  club: string;
  yearOfBirth: number;
  gender: "M" | "W";
  category: string;
  group: string | null;
  lotNumber: number;
  imageUrl?: string;
  bodyweight: number | null;
  snatch1: number;
  snatch2: number | null;
  snatch3: number | null;
  snatchStatus1?: AttemptStatus | null;
  snatchStatus2?: AttemptStatus | null;
  snatchStatus3?: AttemptStatus | null;
  cj1: number;
  cj2: number | null;
  cj3: number | null;
  cjStatus1?: AttemptStatus | null;
  cjStatus2?: AttemptStatus | null;
  cjStatus3?: AttemptStatus | null;
  snatchResult: number | null;
  cjResult: number | null;
  total: number | null;
  sinclairPoints?: number;
  status?: AthleteStatus;
  metadata?: Record<string, any>;
};

export type Competition = {
  id: string;
  name: string;
  date: string;
  location: string;
  category: string;
  groups: string | null; // Lista grup np. "A,F1,F2"
  groupNames?: Record<string, string>; // Mapowanie nazw, np. { "F1": "Finał F1" }
  phase: "setup" | "weighin" | "competition" | "finished";
  currentAthleteId: string | null;
  nextAthleteId?: string | null;
  lastAthleteId: string | null;
  currentAttempt: "snatch" | "cj";
  currentAttemptNumber: 1 | 2 | 3;
  groupName?: string;
  isTechnicalBreak?: boolean;
  breakDurationMinutes?: number;
  groupStartTime?: string | null;
};

// --- 3. SESJA (SĘDZIOWANIE) ---
export type LightStatus = "white" | "red" | null;
export type AttemptDecision = "GOOD" | "BAD";
export type JudgeId = 1 | 2 | 3;
export type JudgeVote = Exclude<LightStatus, null>;
export type SessionStatus =
  | "PREPARATION"
  | "CLOCK_RUNNING"
  | "LIFT_IN_PROGRESS"
  | "VOTING"
  | "DISPLAY_VERDICT"
  | "PAUSED";
export type SessionLogAction =
  | "VOTE_SUBMITTED"
  | "WEIGHT_CHANGED"
  | "TIMER_START"
  | "TIMER_STOP"
  | "VERDICT_REACHED"
  | "MANUAL_OVERRIDE"
  | "TIMER_TIMEOUT"
  | "PASS_ATTEMPT";

export type Session = {
  id: string;
  judgeLight1: LightStatus;
  judgeLight2: LightStatus;
  judgeLight3: LightStatus;
  timerRunning: boolean;
  timerSeconds: number;
  timerEndsAt: string | null;
  decision: AttemptDecision | null;
  juryOverride: AttemptDecision | null;
  status: SessionStatus;
  firstVoteAt?: string | null;
  verdictAt?: string | null;
};

export type SessionLog = {
  id: string;
  timestamp: string;
  athleteId: string | null;
  actionType: SessionLogAction;
  payload: Record<string, any>;
};

// --- 4. GRUPY ---
export type GroupConfig = {
  id: string;
  name: string;
  description?: string;
};

// --- SERWISY API ---



// --- GUARD CLAUSE HELPER ---
const handleResponse = <T>(response: AxiosResponse<T>): T => {
  if (!response.data) {
    throw new Error("API Error: Brak danych w odpowiedzi serwera.");
  }
  return response.data;
};

// --- FUNKCJE API ---

// 1. Zawodnicy
export const getAthletes = async (): Promise<Athlete[]> => {
  const r = await api.get<any[]>("/athletes");
  return handleResponse(r).map((a) => ({ ...a, id: String(a.id) }));
};

// Bezpieczne pobieranie pojedynczego zawodnika z automatycznym fallbackiem
export const getAthlete = async (id: string): Promise<Athlete> => {
  if (!id) {
    throw new Error("Błąd krytyczny: Funkcja getAthlete została wywołana bez parametru ID!");
  }

  try {
    // Sposób A: Bezpośrednie odpytanie /athletes/id
    const r = await api.get<any>(`/athletes/${id}`);
    const data = handleResponse(r);
    if (data && data.id) {
      return { ...data, id: String(data.id) };
    }
  } catch (error) {
    console.warn(`Bezpośrednie pobranie po ID (${id}) nie powiodło się. Szukam w pełnej liście zawodników...`);
  }

  // Sposób B (Koło ratunkowe): Pobieramy całą listę i parsujemy ID jako tekst
  try {
    const rList = await api.get<any[]>("/athletes");
    const list = handleResponse(rList);
    const found = list.find((a) => String(a.id) === String(id));

    if (!found) {
      throw new Error(`Serwer odpowiedział pomyślnie, ale w bazie danych nie istnieje zawodnik o ID: "${id}".`);
    }

    return { ...found, id: String(found.id) };
  } catch (err: any) {
    throw new Error(`Błąd połączenia z http://localhost:3001. Serwer bazy danych (json-server) może być wyłączony. Komunikat: ${err.message}`);
  }
};

export const createAthlete = async (data: Athlete): Promise<Athlete> => {
  const r = await api.post<Athlete>("/athletes", { ...data, id: String(data.id) });
  const created = handleResponse(r);
  return { ...created, id: String(created.id) };
};

export const updateAthlete = async (id: string, data: Partial<Athlete>): Promise<Athlete> => {
  const r = await api.patch<Athlete>(`/athletes/${String(id)}`, data);
  const updated = handleResponse(r);
  return { ...updated, id: String(updated.id) };
};

export const deleteAthlete = async (id: string): Promise<void> => {
  await api.delete(`/athletes/${String(id)}`);
};

// 2. Zawody
export const getCompetition = async (id = "1"): Promise<Competition> => {
  const r = await api.get<Competition>(`/competition?id=${encodeURIComponent(String(id))}`);
  const competition = handleResponse(r);
  return { ...competition, id: String(competition.id) };
};

export async function updateCompetition(id: string, data: Partial<Competition>): Promise<Competition>;
export async function updateCompetition(data: Partial<Competition>): Promise<Competition>;
export async function updateCompetition(
  idOrData: string | Partial<Competition>,
  maybeData?: Partial<Competition>
): Promise<Competition> {
  const id = typeof idOrData === "string" ? idOrData : "1";
  const data = typeof idOrData === "string" ? maybeData : idOrData;
  const r = await api.patch<Competition>(`/competition?id=${encodeURIComponent(String(id))}`, data);
  const updated = handleResponse(r);
  return { ...updated, id: String(updated.id) };
};

// 3. Sesja (Sędziowanie)
// Sesja
export const getSession = async (id = "1"): Promise<Session> => {
  const r = await api.get<Session>(`/session?id=${encodeURIComponent(String(id))}`);
  return { ...r.data, id: String(r.data.id) };
};

export async function updateSession(id: string, data: Partial<Session>): Promise<Session>;
export async function updateSession(data: Partial<Session>): Promise<Session>;
export async function updateSession(
  idOrData: string | Partial<Session>,
  maybeData?: Partial<Session>
): Promise<Session> {
  const id = typeof idOrData === "string" ? idOrData : "1";
  const data = typeof idOrData === "string" ? maybeData : idOrData;
  const r = await api.patch<Session>(`/session?id=${encodeURIComponent(String(id))}`, data);
  return { ...r.data, id: String(r.data.id) };
};

export const castVote = async (judgeId: JudgeId, decision: JudgeVote): Promise<Session> => {
  const judgeKey = `judgeLight${judgeId}` as const;
  const r = await api.patch<Session>("/session", { [judgeKey]: decision });
  return { ...r.data, id: String(r.data.id) };
};

export const overrideVerdict = async (decision: AttemptDecision): Promise<Session> => {
  const r = await api.patch<Session>("/session", { juryOverride: decision });
  return { ...r.data, id: String(r.data.id) };
};

export const createSessionLog = async (
  data: Omit<SessionLog, "id" | "timestamp">
): Promise<SessionLog> => {
  const id = typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const r = await api.post<SessionLog>("/logs", {
    id,
    timestamp: new Date().toISOString(),
    ...data,
  });
  return r.data;
};

export const getSessionLogs = async (): Promise<SessionLog[]> => {
  const r = await api.get<SessionLog[]>("/logs");
  return r.data;
};

// Grupy
export const getGroups = async (): Promise<GroupConfig[]> => {
  const r = await api.get<GroupConfig[]>("/groups");
  return r.data;
};

export const createGroup = async (data: GroupConfig): Promise<GroupConfig> => {
  const r = await api.post<GroupConfig>("/groups", data);
  return r.data;
};

export const deleteGroup = async (id: string): Promise<void> => {
  await api.delete(`/groups/${String(id)}`);
};

export default api;
