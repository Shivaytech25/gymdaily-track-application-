import { ApiError, authorizedFetch } from "./apiHttp";

export interface DashboardWorkout {
  status?: "not_started" | "in_progress" | "completed";
  sessions: number;
  durationMinutes: number;
  caloriesBurned: number;
  completedSets: number;
  totalReps?: number;
  completedExercises?: number;
  totalExercises?: number;
  completionPercentage?: number;
  lastWorkoutDate?: string | null;
  streakDays?: number;
  items?: unknown[];
  completedExercisesList?: string[];
}

export interface DashboardNutrition {
  consumed: {
    calories: number;
    protein: number;
    carbs: number;
    fats: number;
    fiber: number;
  };
  targets: {
    calories: number;
    protein: number;
    carbs: number;
    fats: number;
    fiber: number;
  };
  consumedCalories?: number;
  targetCalories?: number;
  proteinG?: number;
  carbsG?: number;
  fatsG?: number;
  caloriesRemaining?: number;
  completionPercentage?: number;
  proteinRemaining?: number;
  carbsRemaining?: number;
  fatsRemaining?: number;
}

export interface DashboardHydration {
  consumedMl: number;
  targetMl: number;
  remainingMl: number;
  progressPercentage: number;
}

export interface DashboardBody {
  latestMeasurement: {
    weightKg: number;
    bodyFatPercentage?: number;
    waistCm?: number;
    chestCm?: number;
    hipsCm?: number;
    armsCm?: number;
    thighsCm?: number;
    measuredAt?: string;
  } | null;
}

export interface WeeklyActivity {
  date: string;
  sessions: number;
  durationMinutes: number;
  caloriesBurned: number;
}

export interface DashboardData {
  date: string;
  workout: DashboardWorkout;
  nutrition: DashboardNutrition;
  hydration: DashboardHydration;
  body: DashboardBody;
  weeklyActivity: WeeklyActivity[];
  streak?: number;
  streakDays?: number;
  todayWorkoutStatus?: "not_started" | "in_progress" | "completed";
  lastWorkoutDate?: string | null;
  completedSets?: number;
  totalReps?: number;
  workoutCalories?: number;
  completedExercises?: number;
  totalExercises?: number;
  caloriesConsumed?: number;
  calorieGoal?: number;
  caloriesRemaining?: number;
  proteinConsumed?: number;
  proteinGoal?: number;
  carbsConsumed?: number;
  carbsGoal?: number;
  fatsConsumed?: number;
  fatsGoal?: number;
}

interface DashboardApiResponse {
  success: boolean;
  message?: string;
  data?: DashboardData;
  dashboard?: DashboardData;
}

async function request<T>(endpoint: string, token: string): Promise<T> {
  const response = await authorizedFetch(endpoint, token, { method: "GET" });
  const result = await response.json().catch(() => ({}));

  if (!response.ok || result.success === false) {
    throw new ApiError(
      result.message || "Failed to fetch dashboard",
      response.status,
      result,
    );
  }

  return result as T;
}

/** Fetch dashboard data for today or a specific date (YYYY-MM-DD). */
export async function fetchDashboard(
  token: string,
  date?: string,
): Promise<DashboardData> {
  const endpoint = date
    ? `/dashboard?date=${encodeURIComponent(date)}`
    : "/dashboard";

  const result = await request<DashboardApiResponse>(endpoint, token);

  const dashboard = result.data ?? result.dashboard;

  if (!dashboard) {
    throw new ApiError("Dashboard data was not returned by the server", 500);
  }

  return dashboard;
}
