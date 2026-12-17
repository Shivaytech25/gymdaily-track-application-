import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { FeatureIcon } from "../../components/FeatureIcon";
import { NexFitLogo } from "../../components/NexFitLogo";
import { COLORS, LAYOUT, RADIUS, SPACING, TYPOGRAPHY } from "../../constants/theme";
import { getWeekdayWorkoutIndex } from "../../constants/workouts";
import { useAuth } from "../../context/AuthContext";
import { ApiError } from "../../services/apiHttp";
import { fetchDashboard } from "../../services/dashboardApi";
import { DEFAULT_NUTRITION_TARGETS } from "../../services/nutritionApi";
import { fetchWorkout } from "../../services/workoutApi";
import {
  completeExercise,
  completeSession,
  startWorkoutSession,
} from "../../services/workoutSessionApi";
import {
  formatDisplayDate,
  getLocalDateString,
  useDayChangeDetector,
} from "../../utils/dateUtils";
import {
  formatWeightValue,
  getSavedWeightUnit,
  WeightUnit,
} from "../../utils/weightUtils";

const ACTIVE_WORKOUT_STORAGE_KEY = "@nexfit_active_workout";

type DashboardData = {
  workoutStatus: "not_started" | "in_progress" | "completed";
  caloriesConsumed: number;
  calorieGoal: number;
  caloriesRemaining: number;
  proteinConsumed: number;
  proteinGoal: number;
  carbsConsumed: number;
  carbsGoal: number;
  fatsConsumed: number;
  fatsGoal: number;
  waterLitres: number;
  waterGoalLitres: number;
  bodyWeight: number | null;
  streakDays: number;
  completedExercises: number;
  totalExercises: number;
  completedSets: number;
  totalReps: number;
  workoutDurationMinutes: number;
  caloriesBurned: number;
  lastWorkoutDate: string | null;
  activeDays: number[];
};

const DEFAULT_DASHBOARD: DashboardData = {
  workoutStatus: "not_started",
  caloriesConsumed: 0,
  calorieGoal: DEFAULT_NUTRITION_TARGETS.calories,
  caloriesRemaining: DEFAULT_NUTRITION_TARGETS.calories,
  proteinConsumed: 0,
  proteinGoal: DEFAULT_NUTRITION_TARGETS.protein,
  carbsConsumed: 0,
  carbsGoal: DEFAULT_NUTRITION_TARGETS.carbs,
  fatsConsumed: 0,
  fatsGoal: DEFAULT_NUTRITION_TARGETS.fats,
  waterLitres: 0,
  waterGoalLitres: 2.5,
  bodyWeight: null,
  streakDays: 0,
  completedExercises: 0,
  totalExercises: 6,
  completedSets: 0,
  totalReps: 0,
  workoutDurationMinutes: 0,
  caloriesBurned: 0,
  lastWorkoutDate: null,
  activeDays: [],
};

function ProgressBar({
  progress,
  color = COLORS.primary,
}: {
  progress: number;
  color?: string;
}) {
  const safeProgress = Math.min(100, Math.max(0, progress));

  return (
    <View style={styles.progressTrack}>
      <View
        style={[
          styles.progressFill,
          {
            width: `${safeProgress}%`,
            backgroundColor: color,
          },
        ]}
      />
    </View>
  );
}

export default function HomeScreen() {
  const { user, accessToken, isAuthenticated, isInitializing } = useAuth();
  const insets = useSafeAreaInsets();
  const bottomPadding = LAYOUT.tabBarHeight + insets.bottom + SPACING.md;

  const [isWorkoutRunning, setIsWorkoutRunning] = useState(false);
  const [workoutSeconds, setWorkoutSeconds] = useState(0);
  const [completedExercises, setCompletedExercises] = useState(0);
  const [isSavingSession, setIsSavingSession] = useState(false);

  const [dashboard, setDashboard] = useState<DashboardData>(DEFAULT_DASHBOARD);
  const [isLoadingDashboard, setIsLoadingDashboard] = useState(false);
  const [dashboardError, setDashboardError] = useState("");
  const [weightUnit, setWeightUnit] = useState<WeightUnit>("kg");

  const persistWorkoutTimer = useCallback(
    async (
      running: boolean,
      seconds: number,
      exercisesCount: number,
    ): Promise<void> => {
      try {
        await AsyncStorage.setItem(
          ACTIVE_WORKOUT_STORAGE_KEY,
          JSON.stringify({
            date: getLocalDateString(),
            isWorkoutRunning: running,
            workoutSeconds: seconds,
            lastTickTimestamp: Date.now(),
            completedExercises: exercisesCount,
          }),
        );
      } catch {
        // Ignore storage error
      }
    },
    [],
  );

  const loadDashboard = useCallback(
    async (targetDate?: string) => {
      if (!isAuthenticated || !accessToken) {
        setDashboard(DEFAULT_DASHBOARD);
        return;
      }

      const queryDate = targetDate || getLocalDateString();
      setIsLoadingDashboard(true);
      setDashboardError("");

      try {
        const apiData = await fetchDashboard(accessToken, queryDate);

        const activeDays = (apiData.weeklyActivity ?? [])
          .filter((item) => item.sessions > 0)
          .map((item) => getWeekdayWorkoutIndex(item.date));

        const backendStreak =
          typeof apiData.workout?.streakDays === "number"
            ? apiData.workout.streakDays
            : typeof apiData.streakDays === "number"
              ? apiData.streakDays
              : typeof apiData.streak === "number"
                ? apiData.streak
                : 0;

        const latestWeight = apiData.body?.latestMeasurement?.weightKg;
        const calorieGoal =
          apiData.nutrition?.targets?.calories ??
          DEFAULT_NUTRITION_TARGETS.calories;
        const caloriesConsumed = apiData.nutrition?.consumed?.calories ?? 0;

        const workoutStatus =
          apiData.workout?.status ?? apiData.todayWorkoutStatus ?? "not_started";

        const completedCount =
          apiData.workout?.completedExercises ??
          apiData.completedExercises ??
          0;
        const totalExCount = Math.max(
          1,
          apiData.workout?.totalExercises ?? apiData.totalExercises ?? 6,
        );

        if (workoutStatus === "completed") {
          setIsWorkoutRunning(false);
          setWorkoutSeconds(0);
          setCompletedExercises(0);
          AsyncStorage.removeItem(ACTIVE_WORKOUT_STORAGE_KEY).catch(() => {});
        }

        setDashboard({
          workoutStatus,
          caloriesConsumed,
          calorieGoal,
          caloriesRemaining:
            apiData.nutrition?.caloriesRemaining ??
            Math.max(0, calorieGoal - caloriesConsumed),
          proteinConsumed: apiData.nutrition?.consumed?.protein ?? 0,
          proteinGoal:
            apiData.nutrition?.targets?.protein ??
            DEFAULT_NUTRITION_TARGETS.protein,
          carbsConsumed: apiData.nutrition?.consumed?.carbs ?? 0,
          carbsGoal:
            apiData.nutrition?.targets?.carbs ??
            DEFAULT_NUTRITION_TARGETS.carbs,
          fatsConsumed: apiData.nutrition?.consumed?.fats ?? 0,
          fatsGoal:
            apiData.nutrition?.targets?.fats ?? DEFAULT_NUTRITION_TARGETS.fats,
          waterLitres: (apiData.hydration?.consumedMl ?? 0) / 1000,
          waterGoalLitres: (apiData.hydration?.targetMl ?? 2500) / 1000,
          bodyWeight:
            typeof latestWeight === "number" && Number.isFinite(latestWeight)
              ? latestWeight
              : null,
          streakDays: backendStreak,
          completedExercises: completedCount,
          totalExercises: totalExCount,
          completedSets:
            apiData.workout?.completedSets ?? apiData.completedSets ?? 0,
          totalReps: apiData.workout?.totalReps ?? apiData.totalReps ?? 0,
          workoutDurationMinutes: apiData.workout?.durationMinutes ?? 0,
          caloriesBurned:
            apiData.workout?.caloriesBurned ?? apiData.workoutCalories ?? 0,
          lastWorkoutDate:
            apiData.workout?.lastWorkoutDate ?? apiData.lastWorkoutDate ?? null,
          activeDays: [...new Set(activeDays)],
        });
      } catch (error) {
        setDashboardError(
          error instanceof Error
            ? error.message
            : "Could not load dashboard data.",
        );
      } finally {
        setIsLoadingDashboard(false);
      }
    },
    [accessToken, isAuthenticated],
  );

  useDayChangeDetector((newDay) => {
    setWorkoutSeconds(0);
    setCompletedExercises(0);
    setIsWorkoutRunning(false);
    AsyncStorage.removeItem(ACTIVE_WORKOUT_STORAGE_KEY).catch(() => {});
    void loadDashboard(newDay);
  });

  useFocusEffect(
    useCallback(() => {
      if (isInitializing) return;
      let active = true;
      void getSavedWeightUnit().then((unit) => {
        if (active) setWeightUnit(unit);
      });
      void loadDashboard();
      return () => {
        active = false;
      };
    }, [isInitializing, loadDashboard]),
  );

  // Restore active workout timer across navigation/restart only if saved today
  useFocusEffect(
    useCallback(() => {
      let isMounted = true;

      async function restoreActiveWorkout() {
        try {
          const raw = await AsyncStorage.getItem(ACTIVE_WORKOUT_STORAGE_KEY);
          if (!raw) return;

          const saved = JSON.parse(raw) as {
            date?: string;
            isWorkoutRunning?: boolean;
            workoutSeconds?: number;
            lastTickTimestamp?: number;
            completedExercises?: number;
          };
          if (!isMounted) return;

          if (saved.date !== getLocalDateString()) {
            await AsyncStorage.removeItem(ACTIVE_WORKOUT_STORAGE_KEY);
            setIsWorkoutRunning(false);
            setWorkoutSeconds(0);
            setCompletedExercises(0);
            return;
          }

          if (saved.isWorkoutRunning && saved.lastTickTimestamp) {
            const elapsed = Math.max(
              0,
              Math.floor((Date.now() - saved.lastTickTimestamp) / 1000),
            );
            setWorkoutSeconds((saved.workoutSeconds || 0) + elapsed);
            setIsWorkoutRunning(true);
          } else {
            setWorkoutSeconds(saved.workoutSeconds || 0);
            setIsWorkoutRunning(false);
          }

          if (typeof saved.completedExercises === "number") {
            setCompletedExercises(saved.completedExercises);
          }
        } catch (e) {
          console.warn("Failed to restore active workout:", e);
        }
      }

      void restoreActiveWorkout();

      return () => {
        isMounted = false;
      };
    }, []),
  );

  useEffect(() => {
    if (!isWorkoutRunning) return;

    const interval = setInterval(() => {
      setWorkoutSeconds((seconds) => {
        const next = seconds + 1;
        void persistWorkoutTimer(true, next, completedExercises);
        return next;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isWorkoutRunning, completedExercises, persistWorkoutTimer]);

  const toggleWorkoutTimer = async () => {
    if (dashboard.workoutStatus === "completed") {
      Alert.alert(
        "Workout Completed",
        "Today's workout session has already been completed. Starting a new session is available tomorrow.",
      );
      return;
    }

    const nextRunning = !isWorkoutRunning;

    if (nextRunning && accessToken) {
      try {
        const result = await startWorkoutSession(accessToken, {
          workoutDate: getLocalDateString(),
        });
        if (result.alreadyCompleted) {
          await AsyncStorage.removeItem(ACTIVE_WORKOUT_STORAGE_KEY);
          setIsWorkoutRunning(false);
          await loadDashboard();
          Alert.alert(
            "Workout Completed",
            "Today's workout session has already been completed.",
          );
          return;
        }
      } catch (e) {
        if (e instanceof ApiError && e.status === 409) {
          await AsyncStorage.removeItem(ACTIVE_WORKOUT_STORAGE_KEY);
          setIsWorkoutRunning(false);
          await loadDashboard();
          Alert.alert("Workout Completed", e.message);
          return;
        }
        console.warn("Failed to start workout session:", e);
      }
    }

    setIsWorkoutRunning(nextRunning);
    await persistWorkoutTimer(nextRunning, workoutSeconds, completedExercises);
  };

  const handleCompleteExercise = async () => {
    if (!accessToken) {
      Alert.alert("Login Required", "Please log in to record exercises.");
      return;
    }

    if (dashboard.workoutStatus === "completed") {
      Alert.alert(
        "Workout Completed",
        "Today's workout session is already completed.",
      );
      return;
    }

    const currentCount = Math.max(
      completedExercises,
      dashboard.completedExercises,
    );
    const nextCount = Math.min(dashboard.totalExercises, currentCount + 1);

    try {
      let exerciseName = `Exercise ${nextCount}`;
      let category = "Full Body";
      let targetReps = 10;
      let targetSetsCount = 1;
      try {
        const userPlan = await fetchWorkout(accessToken);
        if (
          userPlan &&
          Array.isArray(userPlan.plan) &&
          userPlan.plan.length > 0
        ) {
          const todayIdx = getWeekdayWorkoutIndex();
          const planDays = userPlan.plan as {
            weekdayIndex?: number;
            exercises?: {
              name?: string;
              muscle?: string;
              reps?: number;
              sets?: number;
            }[];
          }[];
          const todayPlanDay =
            planDays.find((d) => d?.weekdayIndex === todayIdx) ??
            planDays[todayIdx] ??
            planDays[0];
          const exList = todayPlanDay?.exercises || [];
          const targetEx = exList[currentCount];
          if (targetEx) {
            exerciseName = targetEx.name || exerciseName;
            category = targetEx.muscle || category;
            targetReps = targetEx.reps || targetReps;
            targetSetsCount = Math.max(1, targetEx.sets || 1);
          }
        }
      } catch {
        // Fallback to generic exercise details if plan fetch fails
      }

      const sets = Array.from({ length: targetSetsCount }, (_, idx) => ({
        setNumber: idx + 1,
        weightKg: 20,
        reps: targetReps,
        completed: true,
      }));

      await completeExercise(accessToken, {
        workoutDate: getLocalDateString(),
        exerciseName,
        category,
        reps: targetReps,
        weight: 20,
        durationSeconds: 90,
        sets,
      });

      setCompletedExercises(nextCount);
      await persistWorkoutTimer(isWorkoutRunning, workoutSeconds, nextCount);
      await loadDashboard();
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        await AsyncStorage.removeItem(ACTIVE_WORKOUT_STORAGE_KEY);
        setIsWorkoutRunning(false);
        await loadDashboard();
        Alert.alert("Session Completed", error.message);
        return;
      }
      console.warn("Failed to complete exercise:", error);
      Alert.alert(
        "Update Failed",
        error instanceof Error
          ? error.message
          : "Could not mark exercise complete.",
      );
    }
  };

  const handleSaveWorkoutSession = async () => {
    if (!accessToken) {
      Alert.alert(
        "Login Required",
        "Please log in to save your workout session.",
      );
      return;
    }

    if (isSavingSession) return;

    const durationMinutes = Math.max(1, Math.round(workoutSeconds / 60));
    const estimatedCalories = Math.round(durationMinutes * 7.5);

    setIsSavingSession(true);

    try {
      await completeSession(accessToken, {
        workoutDate: getLocalDateString(),
        durationMinutes,
        caloriesBurned: estimatedCalories,
      });

      await AsyncStorage.removeItem(ACTIVE_WORKOUT_STORAGE_KEY);
      setIsWorkoutRunning(false);
      setWorkoutSeconds(0);
      setCompletedExercises(0);

      await loadDashboard();

      Alert.alert(
        "Workout Saved",
        "Your workout session has been saved and added to your activity!",
      );
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        await AsyncStorage.removeItem(ACTIVE_WORKOUT_STORAGE_KEY);
        setIsWorkoutRunning(false);
        await loadDashboard();
        Alert.alert("Workout Already Completed", error.message);
      } else {
        console.warn("Failed to save workout session:", error);
        Alert.alert(
          "Save Failed",
          error instanceof Error
            ? error.message
            : "Could not save workout session. Please try again.",
        );
      }
    } finally {
      setIsSavingSession(false);
    }
  };

  const formatTime = (totalSeconds: number) => {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    if (hours > 0) {
      return [hours, minutes, seconds]
        .map((value) => String(value).padStart(2, "0"))
        .join(":");
    }

    return [minutes, seconds]
      .map((value) => String(value).padStart(2, "0"))
      .join(":");
  };

  const handleReset = async () => {
    setIsWorkoutRunning(false);
    setWorkoutSeconds(0);
    setCompletedExercises(0);
    try {
      await AsyncStorage.removeItem(ACTIVE_WORKOUT_STORAGE_KEY);
    } catch {
      // Ignore storage error
    }
  };

  const totalExercises = Math.max(1, dashboard.totalExercises);

  const displayedCompletedExercises = Math.max(
    completedExercises,
    dashboard.completedExercises,
  );

  const workoutProgress = Math.min(
    100,
    Math.round((displayedCompletedExercises / totalExercises) * 100),
  );

  const calorieProgress =
    dashboard.calorieGoal > 0
      ? (dashboard.caloriesConsumed / dashboard.calorieGoal) * 100
      : 0;

  const proteinProgress =
    dashboard.proteinGoal > 0
      ? (dashboard.proteinConsumed / dashboard.proteinGoal) * 100
      : 0;

  const carbsProgress =
    dashboard.carbsGoal > 0
      ? (dashboard.carbsConsumed / dashboard.carbsGoal) * 100
      : 0;

  const fatsProgress =
    dashboard.fatsGoal > 0
      ? (dashboard.fatsConsumed / dashboard.fatsGoal) * 100
      : 0;

  const waterProgress =
    dashboard.waterGoalLitres > 0
      ? (dashboard.waterLitres / dashboard.waterGoalLitres) * 100
      : 0;

  const todayIndex = getWeekdayWorkoutIndex();
  const weekDayLabels = ["M", "T", "W", "T", "F", "S", "S"];

  return (
    <View style={[styles.safeArea, { paddingTop: insets.top }]}>
      <StatusBar barStyle="light-content" />

      <ScrollView
        contentContainerStyle={[styles.container, { paddingBottom: bottomPadding }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>
              {user?.name
                ? `LET'S GET STRONGER, ${user.name.split(" ")[0].toUpperCase()}`
                : "YOUR FITNESS JOURNEY"}{" "}
              · {formatDisplayDate(getLocalDateString()).toUpperCase()}
            </Text>
            <Text style={styles.title}>
              {user?.name
                ? `Let's get stronger, ${user.name.split(" ")[0]}.`
                : "Let's get stronger."}
            </Text>
          </View>

          <NexFitLogo
            variant="emblem"
            size={30}
            withContainer
            style={styles.brandBadge}
          />
        </View>

        {dashboardError ? (
          <TouchableOpacity
            style={styles.errorBox}
            onPress={() => void loadDashboard()}
          >
            <Text style={styles.errorText}>
              Could not refresh dashboard. Tap to retry.
            </Text>
          </TouchableOpacity>
        ) : null}

        <View style={styles.heroCard}>
          <View style={styles.heroTop}>
            <View style={styles.heroHeadingContainer}>
              <Text style={styles.heroEyebrow}>TODAY&apos;S FOCUS</Text>
              <Text style={styles.heroTitle}>Show up. Get better.</Text>
            </View>

            <View
              style={[
                styles.liveBadge,
                isWorkoutRunning
                  ? styles.runningBadge
                  : dashboard.workoutStatus === "completed"
                    ? {
                        backgroundColor: COLORS.primaryMuted,
                        borderColor: COLORS.primaryBorder,
                        borderWidth: 1,
                      }
                    : dashboard.workoutStatus === "in_progress"
                      ? {
                          backgroundColor: "rgba(255, 173, 102, 0.2)",
                          borderColor: COLORS.accentAmber,
                          borderWidth: 1,
                        }
                      : null,
              ]}
            >
              <View
                style={[
                  styles.liveDot,
                  dashboard.workoutStatus === "in_progress" &&
                    !isWorkoutRunning && {
                      backgroundColor: COLORS.accentAmber,
                    },
                ]}
              />
              <Text
                style={[
                  styles.liveText,
                  dashboard.workoutStatus === "in_progress" &&
                    !isWorkoutRunning && { color: COLORS.accentAmber },
                ]}
              >
                {isWorkoutRunning
                  ? "ACTIVE"
                  : dashboard.workoutStatus === "completed"
                    ? "COMPLETED"
                    : dashboard.workoutStatus === "in_progress"
                      ? "IN PROGRESS"
                      : "READY"}
              </Text>
            </View>
          </View>

          <Text style={styles.heroDescription}>
            Every rep counts. Make today a step forward.
          </Text>

          <View style={styles.heroDivider} />

          <View style={styles.heroStats}>
            <View style={styles.heroStatItem}>
              <Text style={styles.heroStatValue}>
                {workoutSeconds > 0
                  ? formatTime(workoutSeconds)
                  : `${dashboard.workoutDurationMinutes}m`}
              </Text>
              <Text style={styles.heroStatLabel}>WORKOUT TIME</Text>
            </View>

            <View style={styles.heroStatItem}>
              <Text style={styles.heroStatValue}>
                {displayedCompletedExercises} / {totalExercises}
              </Text>
              <Text style={styles.heroStatLabel}>EXERCISES</Text>
            </View>

            <View style={styles.heroStatItem}>
              <Text style={styles.heroStatValue}>{dashboard.streakDays}</Text>
              <Text style={styles.heroStatLabel}>STREAK DAYS</Text>
            </View>
          </View>

          <View style={styles.secondaryStatsRow}>
            <View style={styles.heroStatItem}>
              <Text style={styles.secondaryStatValue}>
                {dashboard.completedSets}
              </Text>
              <Text style={styles.heroStatLabel}>SETS</Text>
            </View>

            <View style={styles.heroStatItem}>
              <Text style={styles.secondaryStatValue}>
                {dashboard.totalReps}
              </Text>
              <Text style={styles.heroStatLabel}>TOTAL REPS</Text>
            </View>

            <View style={styles.heroStatItem}>
              <Text style={styles.secondaryStatValue}>
                {dashboard.caloriesBurned || Math.round(workoutSeconds * 0.12)}
              </Text>
              <Text style={styles.heroStatLabel}>BURNED (KCAL)</Text>
            </View>

            <View style={styles.heroStatItem}>
              <Text
                style={[
                  styles.secondaryStatValue,
                  { fontSize: 12, textTransform: "uppercase" },
                ]}
              >
                {dashboard.lastWorkoutDate
                  ? formatDisplayDate(dashboard.lastWorkoutDate)
                  : "None"}
              </Text>
              <Text style={styles.heroStatLabel}>LAST WORKOUT</Text>
            </View>
          </View>

          <View style={styles.workoutProgressContainer}>
            <View style={styles.progressHeader}>
              <Text style={styles.progressLabel}>Workout progress</Text>
              <Text style={styles.progressPercent}>{workoutProgress}%</Text>
            </View>

            <ProgressBar progress={workoutProgress} />

            <Text style={styles.progressHint}>
              {displayedCompletedExercises} of {totalExercises} exercises
              completed
            </Text>
          </View>

          {dashboard.workoutStatus === "completed" && !isWorkoutRunning ? (
            <View style={styles.completedBanner}>
              <View style={styles.completedBannerBadge}>
                <Text style={styles.completedBannerCheck}>✓</Text>
              </View>
              <View style={styles.completedBannerTextWrap}>
                <Text style={styles.completedBannerTitle}>
                  TODAY&apos;S WORKOUT COMPLETED
                </Text>
                <Text style={styles.completedBannerSubtitle}>
                  Great work! Your session has been finished and saved.
                </Text>
              </View>
            </View>
          ) : (
            <>
              <TouchableOpacity
                activeOpacity={0.8}
                style={styles.primaryButton}
                onPress={() => void toggleWorkoutTimer()}
              >
                <Text style={styles.primaryButtonText}>
                  {isWorkoutRunning
                    ? "Ⅱ  PAUSE WORKOUT"
                    : "▶  START WORKOUT"}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                style={styles.secondaryButton}
                onPress={() => void handleCompleteExercise()}
                disabled={displayedCompletedExercises >= totalExercises}
              >
                <Text
                  style={[
                    styles.secondaryButtonText,
                    displayedCompletedExercises >= totalExercises &&
                      styles.disabledButtonText,
                  ]}
                >
                  {displayedCompletedExercises >= totalExercises
                    ? "✓  ALL EXERCISES COMPLETED"
                    : "+  COMPLETE EXERCISE"}
                </Text>
              </TouchableOpacity>

              {(workoutSeconds > 0 || displayedCompletedExercises > 0) && (
                <TouchableOpacity
                  activeOpacity={0.8}
                  style={styles.saveSessionButton}
                  onPress={() => void handleSaveWorkoutSession()}
                  disabled={isSavingSession}
                >
                  {isSavingSession ? (
                    <ActivityIndicator size="small" color={COLORS.primary} />
                  ) : (
                    <Text style={styles.saveSessionButtonText}>
                      FINISH &amp; SAVE SESSION
                    </Text>
                  )}
                </TouchableOpacity>
              )}

              <TouchableOpacity
                activeOpacity={0.7}
                style={styles.resetButton}
                onPress={() => void handleReset()}
              >
                <Text style={styles.resetButtonText}>RESET WORKOUT</Text>
              </TouchableOpacity>
            </>
          )}
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Daily nutrition</Text>
          <Text style={styles.sectionCaption}>YOUR TARGETS</Text>
        </View>

        <View style={styles.nutritionCard}>
          <View style={styles.calorieRow}>
            <View>
              <Text style={styles.cardLabel}>Calories consumed</Text>
              <View style={styles.valueRow}>
                <Text style={styles.calorieValue}>
                  {Math.round(dashboard.caloriesConsumed).toLocaleString()}
                </Text>
                <Text style={styles.unit}>kcal</Text>
              </View>
            </View>

            <View style={styles.targetBox}>
              <Text style={styles.targetLabel}>DAILY GOAL</Text>
              <Text style={styles.targetValue}>
                {Math.round(dashboard.calorieGoal).toLocaleString()} kcal
              </Text>
            </View>
          </View>

          <ProgressBar progress={calorieProgress} />

          <View style={styles.remainingRow}>
            <Text style={styles.remainingText}>
              {Math.round(Math.min(100, calorieProgress))}% completed
            </Text>
            <Text style={styles.remainingText}>
              {Math.max(
                0,
                Math.round(dashboard.caloriesRemaining),
              ).toLocaleString()}{" "}
              kcal remaining
            </Text>
          </View>

          <View style={styles.macroRow}>
            <View style={styles.macroItem}>
              <View
                style={[styles.macroDot, { backgroundColor: COLORS.primary }]}
              />
              <Text style={styles.macroLabel}>Protein</Text>
              <Text style={styles.macroValue}>
                {Math.round(dashboard.proteinConsumed)} /{" "}
                {Math.round(dashboard.proteinGoal)} g
              </Text>
              <ProgressBar progress={proteinProgress} />
            </View>

            <View style={styles.macroItem}>
              <View
                style={[styles.macroDot, { backgroundColor: COLORS.accentBlue }]}
              />
              <Text style={styles.macroLabel}>Carbs</Text>
              <Text style={styles.macroValue}>
                {Math.round(dashboard.carbsConsumed)} /{" "}
                {Math.round(dashboard.carbsGoal)} g
              </Text>
              <ProgressBar
                progress={carbsProgress}
                color={COLORS.accentBlue}
              />
            </View>

            <View style={styles.macroItem}>
              <View
                style={[
                  styles.macroDot,
                  { backgroundColor: COLORS.accentAmber },
                ]}
              />
              <Text style={styles.macroLabel}>Fats</Text>
              <Text style={styles.macroValue}>
                {Math.round(dashboard.fatsConsumed)} /{" "}
                {Math.round(dashboard.fatsGoal)} g
              </Text>
              <ProgressBar
                progress={fatsProgress}
                color={COLORS.accentAmber}
              />
            </View>
          </View>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Daily essentials</Text>
        </View>

        <View style={styles.essentialsRow}>
          <View style={styles.essentialCard}>
            <FeatureIcon
              name="water"
              size={22}
              containerSize={38}
              style={styles.essentialIcon}
            />
            <Text style={styles.cardLabel}>Water intake</Text>
            <Text style={styles.essentialValue}>
              {dashboard.waterLitres.toFixed(1)} L
            </Text>
            <Text style={styles.detail}>
              Goal: {dashboard.waterGoalLitres.toFixed(1)} L
            </Text>
            <ProgressBar progress={waterProgress} />
          </View>

          <View style={styles.essentialCard}>
            <FeatureIcon
              name="weight"
              size={22}
              containerSize={38}
              style={styles.essentialIcon}
            />
            <Text style={styles.cardLabel}>Body weight</Text>
            <Text style={styles.essentialValue}>
              {dashboard.bodyWeight != null
                ? formatWeightValue(dashboard.bodyWeight, weightUnit)
                : `— ${weightUnit}`}
            </Text>
            <Text style={styles.detail}>
              {dashboard.bodyWeight != null
                ? "Latest recorded weight"
                : "No entry yet"}
            </Text>
            <Text style={styles.recordHint}>Track your progress</Text>
          </View>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>This week</Text>
          <Text style={styles.sectionCaption}>ACTIVITY</Text>
        </View>

        <View style={styles.weekCard}>
          <View style={styles.weekDays}>
            {weekDayLabels.map((day, index) => {
              const isActive =
                dashboard.activeDays.length > 0
                  ? dashboard.activeDays.includes(index)
                  : index === todayIndex;

              return (
                <View style={styles.dayItem} key={`${day}-${index}`}>
                  <View
                    style={[
                      styles.dayCircle,
                      isActive && styles.dayCircleActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayNumber,
                        isActive && styles.dayNumberActive,
                      ]}
                    >
                      {index + 1}
                    </Text>
                  </View>

                  <Text style={styles.dayLabel}>{day}</Text>
                </View>
              );
            })}
          </View>

          <Text style={styles.weekHint}>
            {isLoadingDashboard
              ? "Syncing your dashboard..."
              : "Your activity will appear here as you log workouts."}
          </Text>

          <TouchableOpacity
            onPress={() => void loadDashboard()}
            activeOpacity={0.75}
            style={styles.syncButton}
            disabled={isLoadingDashboard}
          >
            {isLoadingDashboard ? (
              <ActivityIndicator size="small" color={COLORS.primary} />
            ) : (
              <Text style={styles.syncButtonText}>↻ SYNC DASHBOARD</Text>
            )}
          </TouchableOpacity>
        </View>

        <Text style={styles.footer}>NEXFIT · BUILD YOUR BEST</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  container: {
    padding: SPACING.lg,
    paddingBottom: 36,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: SPACING.md,
    marginBottom: SPACING.xl,
  },
  greeting: {
    color: COLORS.primary,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 2,
    marginBottom: 8,
  },
  title: {
    color: COLORS.text,
    fontSize: TYPOGRAPHY.heading,
    fontWeight: "800",
    letterSpacing: -0.8,
  },
  brandBadge: {
    borderRadius: RADIUS.full,
  },
  heroCard: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.xxl,
  },
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  heroHeadingContainer: {
    flex: 1,
    paddingRight: SPACING.sm,
  },
  heroEyebrow: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.5,
    marginBottom: 8,
  },
  heroTitle: {
    color: COLORS.text,
    fontSize: 19,
    fontWeight: "800",
  },
  liveBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.primaryMuted,
    borderRadius: RADIUS.full,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  runningBadge: {
    backgroundColor: COLORS.successSurface,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.primary,
  },
  liveText: {
    color: COLORS.primary,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1,
  },
  heroDescription: {
    color: COLORS.textSecondary,
    fontSize: TYPOGRAPHY.body,
    marginTop: 14,
    lineHeight: 22,
  },
  heroDivider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: SPACING.xl,
  },
  heroStats: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  heroStatItem: {
    flex: 1,
  },
  heroStatValue: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: "800",
    marginBottom: 6,
  },
  secondaryStatsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.06)",
    paddingTop: 10,
  },
  secondaryStatValue: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
    marginBottom: 6,
  },
  heroStatLabel: {
    color: COLORS.textSecondary,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 0.8,
  },
  workoutProgressContainer: {
    marginTop: SPACING.xl,
  },
  progressHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: SPACING.sm,
  },
  progressLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "600",
  },
  progressPercent: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: "800",
  },
  progressHint: {
    color: COLORS.textSecondary,
    fontSize: 10,
    marginTop: SPACING.sm,
  },
  completedBanner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.primaryMuted,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginTop: SPACING.lg,
    gap: SPACING.md,
  },
  completedBannerBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  completedBannerCheck: {
    color: COLORS.background,
    fontSize: 18,
    fontWeight: "900",
  },
  completedBannerTextWrap: {
    flex: 1,
  },
  completedBannerTitle: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  completedBannerSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginTop: 2,
  },
  primaryButton: {
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.md,
    paddingVertical: 15,
    alignItems: "center",
    justifyContent: "center",
    marginTop: SPACING.xl,
  },
  primaryButtonText: {
    color: COLORS.background,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.7,
  },
  secondaryButton: {
    borderWidth: 1,
    borderColor: COLORS.primary,
    borderRadius: RADIUS.md,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: SPACING.md,
  },
  secondaryButtonText: {
    color: COLORS.primary,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.4,
  },
  disabledButtonText: {
    opacity: 0.65,
  },
  saveSessionButton: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.primary,
    borderRadius: RADIUS.md,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: SPACING.md,
  },
  saveSessionButtonText: {
    color: COLORS.primary,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.6,
  },
  resetButton: {
    paddingVertical: SPACING.md,
    alignItems: "center",
  },
  resetButtonText: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: SPACING.md,
  },
  sectionTitle: {
    color: COLORS.text,
    fontSize: TYPOGRAPHY.subheading,
    fontWeight: "800",
  },
  sectionCaption: {
    color: COLORS.textSecondary,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1,
  },
  nutritionCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    marginBottom: SPACING.xxl,
  },
  calorieRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: SPACING.lg,
  },
  cardLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 8,
  },
  valueRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 6,
  },
  calorieValue: {
    color: COLORS.text,
    fontSize: 32,
    fontWeight: "900",
    letterSpacing: -1,
  },
  unit: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "600",
  },
  targetBox: {
    alignItems: "flex-end",
  },
  targetLabel: {
    color: COLORS.textSecondary,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1,
    marginBottom: 6,
  },
  targetValue: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: "800",
  },
  progressTrack: {
    height: 6,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceElevated,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: RADIUS.full,
  },
  remainingRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 10,
    marginBottom: SPACING.xl,
  },
  remainingText: {
    color: COLORS.textSecondary,
    fontSize: 10,
  },
  macroRow: {
    flexDirection: "row",
    gap: 12,
  },
  macroItem: {
    flex: 1,
    gap: 7,
  },
  macroDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  macroLabel: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "600",
  },
  macroValue: {
    color: COLORS.text,
    fontSize: 11,
    fontWeight: "800",
    marginBottom: 2,
  },
  essentialsRow: {
    flexDirection: "row",
    gap: SPACING.md,
    marginBottom: SPACING.xxl,
  },
  essentialCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  essentialIcon: {
    marginBottom: 14,
  },
  essentialValue: {
    color: COLORS.text,
    fontSize: 25,
    fontWeight: "900",
    marginVertical: 3,
  },
  detail: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginBottom: 12,
  },
  recordHint: {
    color: COLORS.primary,
    fontSize: 10,
    fontWeight: "700",
    marginTop: 2,
  },
  weekCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
  },
  weekDays: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  dayItem: {
    alignItems: "center",
    gap: 8,
  },
  dayCircle: {
    width: 34,
    height: 34,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  dayCircleActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  dayNumber: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "700",
  },
  dayNumberActive: {
    color: COLORS.background,
  },
  dayLabel: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: "700",
  },
  weekHint: {
    color: COLORS.textSecondary,
    fontSize: 11,
    lineHeight: 18,
    marginTop: SPACING.lg,
  },
  syncButton: {
    paddingVertical: SPACING.md,
    alignItems: "center",
  },
  syncButtonText: {
    color: COLORS.primary,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  errorBox: {
    backgroundColor: COLORS.dangerSurface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.danger,
    padding: SPACING.md,
    marginBottom: SPACING.md,
  },
  errorText: {
    color: COLORS.danger,
    fontSize: 12,
  },
  footer: {
    color: COLORS.textSecondary,
    textAlign: "center",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 2,
    marginTop: SPACING.xxl,
  },
});
