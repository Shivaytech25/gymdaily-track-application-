import { ApiError, authorizedFetch } from "./apiHttp";

export interface WorkoutSet {
  _id?: string;
  setNumber: number;
  weightKg: number;
  reps: number;
  completed: boolean;
  restSeconds?: number;
}

export interface WorkoutExercise {
  _id?: string;
  exerciseId?: string;
  exerciseName: string;
  machineName?: string;
  equipmentType?: string;
  sets: WorkoutSet[];
  notes?: string;
}

export interface WorkoutSession {
  _id: string;
  workoutDate: string;
  title: string;
  status?: "in_progress" | "completed" | "cancelled";
  exercises: WorkoutExercise[];
  durationMinutes: number;
  caloriesBurned?: number;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface SaveWorkoutSessionInput {
  workoutDate: string;
  title?: string;
  status?: "in_progress" | "completed" | "cancelled";
  exercises: WorkoutExercise[];
  durationMinutes?: number;
  caloriesBurned?: number;
  notes?: string;
}

export interface CompleteExerciseInput {
  workoutDate?: string;
  sessionId?: string;
  exerciseId?: string;
  exerciseName: string;
  category?: string;
  machineName?: string;
  equipmentType?: string;
  sets?: WorkoutSet[];
  reps?: number;
  weight?: number;
  durationSeconds?: number;
  caloriesBurned?: number;
  notes?: string;
}

export interface CompleteSessionInput {
  sessionId?: string;
  workoutDate?: string;
  durationMinutes?: number;
  caloriesBurned?: number;
  notes?: string;
}

async function request<T>(
  endpoint: string,
  token: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await authorizedFetch(endpoint, token, options);
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new ApiError(
      data.message || `Request failed with status ${response.status}`,
      response.status,
      data,
    );
  }

  return data as T;
}

export async function createWorkoutSession(
  token: string,
  input: SaveWorkoutSessionInput,
): Promise<WorkoutSession> {
  const result = await request<{
    success: boolean;
    session: WorkoutSession;
  }>("/workout-sessions", token, {
    method: "POST",
    body: JSON.stringify(input),
  });

  return result.session;
}

export async function fetchWorkoutSessions(
  token: string,
  year?: number,
  month?: number,
): Promise<WorkoutSession[]> {
  const query =
    year !== undefined && month !== undefined
      ? `?year=${encodeURIComponent(year)}&month=${encodeURIComponent(month)}`
      : "";

  const result = await request<{
    success: boolean;
    sessions: WorkoutSession[];
  }>(`/workout-sessions${query}`, token);

  return result.sessions;
}

export async function fetchWorkoutSessionsByDate(
  token: string,
  date: string,
): Promise<WorkoutSession[]> {
  const result = await request<{
    success: boolean;
    sessions: WorkoutSession[];
  }>(`/workout-sessions/date/${encodeURIComponent(date)}`, token);

  return result.sessions;
}

export async function updateWorkoutSession(
  token: string,
  id: string,
  updates: Partial<SaveWorkoutSessionInput>,
): Promise<WorkoutSession> {
  const result = await request<{
    success: boolean;
    session: WorkoutSession;
  }>(`/workout-sessions/${encodeURIComponent(id)}`, token, {
    method: "PATCH",
    body: JSON.stringify(updates),
  });

  return result.session;
}

export async function startWorkoutSession(
  token: string,
  input: { workoutDate?: string; title?: string } = {},
): Promise<{ session: WorkoutSession; alreadyCompleted?: boolean }> {
  const result = await request<{
    success: boolean;
    alreadyCompleted?: boolean;
    session: WorkoutSession;
  }>("/workout-sessions/start", token, {
    method: "POST",
    body: JSON.stringify(input),
  });
  return {
    session: result.session,
    alreadyCompleted: result.alreadyCompleted,
  };
}

export async function completeExercise(
  token: string,
  input: CompleteExerciseInput,
): Promise<{
  session: WorkoutSession;
  exercise: WorkoutExercise;
  completed?: boolean;
  message?: string;
}> {
  const result = await request<{
    success: boolean;
    completed?: boolean;
    message?: string;
    session: WorkoutSession;
    exercise: WorkoutExercise;
  }>("/workout-sessions/complete-exercise", token, {
    method: "POST",
    body: JSON.stringify(input),
  });
  return {
    session: result.session,
    exercise: result.exercise,
    completed: result.completed,
    message: result.message,
  };
}

export async function completeSession(
  token: string,
  input: CompleteSessionInput,
): Promise<WorkoutSession> {
  const result = await request<{
    success: boolean;
    session: WorkoutSession;
  }>("/workout-sessions/complete-session", token, {
    method: "POST",
    body: JSON.stringify(input),
  });
  return result.session;
}

export async function deleteWorkoutSession(
  token: string,
  id: string,
): Promise<void> {
  await request<{ success: boolean }>(
    `/workout-sessions/${encodeURIComponent(id)}`,
    token,
    { method: "DELETE" },
  );
}
