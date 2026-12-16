import { ApiError, authorizedFetch } from "./apiHttp";

export interface WorkoutPreferences {
  goal: string;
  level: string;
  location: string;
  daysPerWeek: number;
  duration: number;
  mode: string;
}

export interface PreferenceHistoryEntry {
  preferences: WorkoutPreferences;
  changedAt: string;
  source?: string;
}

export interface SavedWorkout {
  _id: string;
  preferences: WorkoutPreferences;
  preferenceHistory?: PreferenceHistoryEntry[];
  plan: unknown[];
  completedExercises: string[];
  createdAt: string;
  updatedAt: string;
}

export interface CustomExerciseItem {
  _id: string;
  name: string;
  muscle: string;
  category?: string;
  sets: number;
  reps: number;
  durationSeconds?: number;
  equipment?: string[];
  isCustom?: boolean;
  notes?: string;
}

type ApiResponse<T> = {
  success: boolean;
  message?: string;
  workout?: T | null;
};

async function request<T>(
  endpoint: string,
  token: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await authorizedFetch(endpoint, token, options);
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new ApiError(
      data.message || `Request failed: ${response.status}`,
      response.status,
      data,
    );
  }

  return data as T;
}

export async function fetchWorkout(
  token: string,
): Promise<SavedWorkout | null> {
  const data = await request<ApiResponse<SavedWorkout>>("/workouts/me", token);

  return data.workout ?? null;
}

export async function saveWorkout(
  token: string,
  preferences: WorkoutPreferences,
  plan: unknown[],
  completedExercises: string[] = [],
): Promise<SavedWorkout> {
  const data = await request<ApiResponse<SavedWorkout>>("/workouts", token, {
    method: "POST",
    body: JSON.stringify({
      preferences,
      plan,
      completedExercises,
    }),
  });

  if (!data.workout) {
    throw new ApiError("The server did not return the saved workout.", 500);
  }

  return data.workout;
}

export async function updateCompletedExercises(
  token: string,
  completedExercises: string[],
): Promise<SavedWorkout> {
  const data = await request<ApiResponse<SavedWorkout>>(
    "/workouts/completed",
    token,
    {
      method: "PATCH",
      body: JSON.stringify({ completedExercises }),
    },
  );

  if (!data.workout) {
    throw new ApiError("The server did not return the updated workout.", 500);
  }

  return data.workout;
}

export async function fetchCustomExercises(
  token: string,
): Promise<CustomExerciseItem[]> {
  const data = await request<{
    success: boolean;
    data?: CustomExerciseItem[];
    exercises?: CustomExerciseItem[];
  }>("/workouts/custom-exercises", token, { method: "GET" });

  return data.data ?? data.exercises ?? [];
}

export async function createCustomExercise(
  token: string,
  exerciseData: {
    name: string;
    muscle: string;
    category?: string;
    sets: number;
    reps: number;
    durationSeconds?: number;
    equipment?: string[];
    notes?: string;
  },
): Promise<CustomExerciseItem> {
  const data = await request<{
    success: boolean;
    exercise?: CustomExerciseItem;
    data?: CustomExerciseItem;
  }>("/workouts/custom-exercises", token, {
    method: "POST",
    body: JSON.stringify(exerciseData),
  });

  const created = data.exercise ?? data.data;
  if (!created) {
    throw new ApiError("Failed to create custom exercise", 500);
  }
  return created;
}

export async function updateCustomExercise(
  token: string,
  id: string,
  exerciseData: Partial<{
    name: string;
    muscle: string;
    category?: string;
    sets: number;
    reps: number;
    durationSeconds?: number;
    equipment?: string[];
    notes?: string;
  }>,
): Promise<CustomExerciseItem> {
  const data = await request<{
    success: boolean;
    exercise?: CustomExerciseItem;
    data?: CustomExerciseItem;
  }>(`/workouts/custom-exercises/${encodeURIComponent(id)}`, token, {
    method: "PUT",
    body: JSON.stringify(exerciseData),
  });

  const updated = data.exercise ?? data.data;
  if (!updated) {
    throw new ApiError("Failed to update custom exercise", 500);
  }
  return updated;
}

export async function deleteCustomExercise(
  token: string,
  id: string,
): Promise<boolean> {
  const data = await request<{ success: boolean; message?: string }>(
    `/workouts/custom-exercises/${encodeURIComponent(id)}`,
    token,
    { method: "DELETE" },
  );

  return data.success;
}
