import { ApiError, authorizedFetch } from "./apiHttp";

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phoneNumber?: string;
  gender?: string;
  fitnessGoal: string;
  experienceLevel: string;
  workoutDaysPerWeek: number;
  dietPreference: string;
  heightCm?: number;
  currentWeightKg?: number;
  targetWeightKg?: number;
  dateOfBirth?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface UpdateUserProfileInput {
  name?: string;
  phoneNumber?: string | null;
  gender?: string;
  fitnessGoal?: string;
  experienceLevel?: string;
  workoutDaysPerWeek?: number;
  dietPreference?: string;
  heightCm?: number | null;
  currentWeightKg?: number | null;
  targetWeightKg?: number | null;
  dateOfBirth?: string | null;
}

function normalizeUserProfile(raw: UserProfile): UserProfile {
  return {
    id: raw.id,
    name: raw.name,
    email: raw.email,
    phoneNumber: raw.phoneNumber,
    gender: raw.gender,
    fitnessGoal: raw.fitnessGoal,
    experienceLevel: raw.experienceLevel,
    workoutDaysPerWeek: raw.workoutDaysPerWeek,
    dietPreference: raw.dietPreference,
    heightCm: raw.heightCm,
    currentWeightKg: raw.currentWeightKg,
    targetWeightKg: raw.targetWeightKg,
    dateOfBirth: raw.dateOfBirth,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

export async function fetchUserProfile(token: string): Promise<UserProfile> {
  const response = await authorizedFetch("/users/profile", token, {
    method: "GET",
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok || data.success === false) {
    throw new ApiError(
      data.message || `Failed to fetch profile (${response.status})`,
      response.status,
      data,
    );
  }

  return normalizeUserProfile(data.data as UserProfile);
}

export async function updateUserProfile(
  token: string,
  updates: UpdateUserProfileInput,
): Promise<UserProfile> {
  const response = await authorizedFetch("/users/profile", token, {
    method: "PATCH",
    body: JSON.stringify(updates),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok || data.success === false) {
    throw new ApiError(
      data.message || `Failed to update profile (${response.status})`,
      response.status,
      data,
    );
  }

  return normalizeUserProfile(data.data as UserProfile);
}
