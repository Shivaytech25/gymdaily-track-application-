import { useFocusEffect } from "expo-router";
import {
  Pencil,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Zap,
} from "lucide-react-native";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { FeatureIcon } from "../../components/FeatureIcon";
import { COLORS, LAYOUT, RADIUS, SPACING } from "../../constants/theme";
import {
  Exercise,
  findPlanDayIndex,
  FitnessLevel,
  generateWorkoutPlan,
  getExerciseLibrary,
  getWeekdayWorkoutIndex,
  PlanMode,
  WorkoutDay,
  WorkoutGoal,
  WorkoutLocation,
} from "../../constants/workouts";
import { useAuth } from "../../context/AuthContext";
import { ApiError } from "../../services/apiHttp";
import {
  createCustomExercise,
  CustomExerciseItem,
  deleteCustomExercise,
  fetchCustomExercises,
  fetchWorkout,
  saveWorkout,
  updateCustomExercise,
} from "../../services/workoutApi";
import {
  completeExercise as completeExerciseApi,
  completeSession as completeSessionApi,
  fetchWorkoutSessionsByDate,
  WorkoutSession,
} from "../../services/workoutSessionApi";
import {
  getLocalDateString,
  getWeekKey,
  useDayChangeDetector,
} from "../../utils/dateUtils";

const getScopedCompletionKey = (
  weekKey: string,
  dayId: string,
  exerciseId: string,
) => `${weekKey}:${dayId}:${exerciseId}`;

const pickTodaySession = (
  sessions: WorkoutSession[],
): WorkoutSession | null => {
  const nonCancelled = sessions.filter((s) => s.status !== "cancelled");
  return (
    nonCancelled.find((s) => s.status === "completed") ||
    nonCancelled[0] ||
    null
  );
};

const isExerciseCompletedInSession = (
  session: WorkoutSession | null,
  exercise: Exercise,
): boolean => {
  if (!session || session.status === "cancelled") return false;
  return (session.exercises || []).some((ex) => {
    const matchesId = Boolean(ex.exerciseId) && ex.exerciseId === exercise.id;
    const matchesName =
      ex.exerciseName.trim().toLowerCase() ===
      exercise.name.trim().toLowerCase();
    if (!matchesId && !matchesName) return false;
    return (
      Array.isArray(ex.sets) &&
      ex.sets.length > 0 &&
      ex.sets.every((s) => s.completed)
    );
  });
};

type Choice<T extends string> = {
  label: string;
  value: T;
  description?: string;
};

const GOALS: Choice<WorkoutGoal>[] = [
  {
    label: "Build Muscle",
    value: "muscle",
    description: "Build muscle and size",
  },
  {
    label: "Lose Fat",
    value: "fat",
    description: "Focus on activity and conditioning",
  },
  {
    label: "Build Strength",
    value: "strength",
    description: "Improve strength",
  },
  {
    label: "Stay Fit",
    value: "fitness",
    description: "Improve general fitness",
  },
];

const LEVELS: Choice<FitnessLevel>[] = [
  { label: "Beginner", value: "beginner" },
  { label: "Intermediate", value: "intermediate" },
  { label: "Advanced", value: "advanced" },
];

const LOCATIONS: Choice<WorkoutLocation>[] = [
  { label: "Gym", value: "gym", description: "Machines and weights" },
  { label: "Home", value: "home", description: "Bodyweight and dumbbells" },
];

const DAYS = [2, 3, 4, 5, 6, 7];
const DURATIONS = [20, 30, 45, 60, 90];

export default function WorkoutsScreen() {
  const { accessToken, isInitializing } = useAuth();
  const insets = useSafeAreaInsets();
  const bottomPadding = LAYOUT.tabBarHeight + insets.bottom + SPACING.md;

  const [goal, setGoal] = useState<WorkoutGoal>("muscle");
  const [level, setLevel] = useState<FitnessLevel>("beginner");
  const [location, setLocation] = useState<WorkoutLocation>("gym");
  const [days, setDays] = useState(4);
  const [duration, setDuration] = useState(45);
  const [mode, setMode] = useState<PlanMode>("automatic");

  const [plan, setPlan] = useState<WorkoutDay[] | null>(null);
  const [activeDay, setActiveDay] = useState(() => getWeekdayWorkoutIndex());
  const [completed, setCompleted] = useState<string[]>([]);
  const [showLibrary, setShowLibrary] = useState(false);

  const [customExercises, setCustomExercises] = useState<CustomExerciseItem[]>(
    [],
  );
  const [showCustomModal, setShowCustomModal] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customMuscle, setCustomMuscle] = useState("Full Body");
  const [customSets, setCustomSets] = useState("3");
  const [customReps, setCustomReps] = useState("10");
  const [customDurationSec, setCustomDurationSec] = useState("");
  const [editingCustomId, setEditingCustomId] = useState<string | null>(null);
  const [isSavingCustom, setIsSavingCustom] = useState(false);

  const [todayWeekday, setTodayWeekday] = useState(() =>
    getWeekdayWorkoutIndex(),
  );
  const [currentWeekKey, setCurrentWeekKey] = useState(() => getWeekKey());
  const [todaySession, setTodaySession] = useState<WorkoutSession | null>(null);
  const [syncingExerciseIds, setSyncingExerciseIds] = useState<string[]>([]);
  const [isCompletingSession, setIsCompletingSession] = useState(false);

  const [isLoadingWorkout, setIsLoadingWorkout] = useState(true);
  const [isSavingWorkout, setIsSavingWorkout] = useState(false);
  const [workoutLoaded, setWorkoutLoaded] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");

  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initialLoadFinished = useRef(false);

  const standardLibrary = useMemo(() => getExerciseLibrary(), []);

  const preferences = {
    goal,
    level,
    location,
    daysPerWeek: days,
    durationMinutes: duration,
    mode,
  };

  const currentDay = plan?.[activeDay];
  const todayPlanIndex = useMemo(
    () => (plan ? findPlanDayIndex(plan, todayWeekday) : 0),
    [plan, todayWeekday],
  );

  const isDayToday = useCallback(
    (day: WorkoutDay, dayIndex?: number): boolean => {
      if (typeof day.weekdayIndex === "number") {
        return day.weekdayIndex === todayWeekday;
      }
      return dayIndex === todayPlanIndex;
    },
    [todayWeekday, todayPlanIndex],
  );

  useDayChangeDetector((newDay) => {
    const nextWeekday = getWeekdayWorkoutIndex(newDay);
    setTodayWeekday(nextWeekday);
    setCurrentWeekKey(getWeekKey(newDay));
    setTodaySession(null);
    setActiveDay((prev) => (plan ? findPlanDayIndex(plan, nextWeekday) : prev));
  });

  useEffect(() => {
    if (isInitializing) return;
    let cancelled = false;

    async function loadSavedWorkout() {
      if (!accessToken) {
        setIsLoadingWorkout(false);
        setWorkoutLoaded(true);
        initialLoadFinished.current = true;
        setSaveMessage("Log in to save your workout plan.");
        return;
      }

      setIsLoadingWorkout(true);

      try {
        const saved = await fetchWorkout(accessToken);

        if (cancelled) return;

        if (saved) {
          const p = saved.preferences;
          const savedPlan = Array.isArray(saved.plan)
            ? (saved.plan as WorkoutDay[])
            : [];

          if (p) {
            setGoal((p.goal || "muscle") as WorkoutGoal);
            setLevel((p.level || "beginner") as FitnessLevel);
            setLocation((p.location || "gym") as WorkoutLocation);
            setDays(Number(p.daysPerWeek) || 7);
            setDuration(Number(p.duration) || 45);
            setMode((p.mode || "automatic") as PlanMode);
          }

          const hasOldArrangement = savedPlan.some(
            (d) =>
              (d.title === "Day 1" && d.focus === "Upper Body") ||
              (d.title === "Day 2" && d.focus === "Lower Body") ||
              d.title === "Day 0",
          );

          const todayIdx = getWeekdayWorkoutIndex();
          setTodayWeekday(todayIdx);
          setCurrentWeekKey(getWeekKey());

          const resolvedPlan =
            hasOldArrangement || savedPlan.length === 0
              ? generateWorkoutPlan({
                  goal: (p?.goal || "muscle") as WorkoutGoal,
                  level: (p?.level || "beginner") as FitnessLevel,
                  location: (p?.location || "gym") as WorkoutLocation,
                  daysPerWeek: Number(p?.daysPerWeek) || 7,
                  durationMinutes: Number(p?.duration) || 45,
                  mode: (p?.mode || "automatic") as PlanMode,
                })
              : savedPlan;

          setPlan(resolvedPlan);
          setActiveDay(findPlanDayIndex(resolvedPlan, todayIdx));
          setCompleted(
            Array.isArray(saved.completedExercises)
              ? saved.completedExercises
              : [],
          );
          setSaveMessage("Your saved plan is ready.");
        } else {
          setTodaySession(null);
        }

        try {
          const userCustoms = await fetchCustomExercises(accessToken);
          if (!cancelled) setCustomExercises(userCustoms);
        } catch (e) {
          console.warn("Could not load custom exercises:", e);
        }

        try {
          const todaySessions = await fetchWorkoutSessionsByDate(
            accessToken,
            getLocalDateString(),
          );
          if (!cancelled) {
            setTodaySession(
              Array.isArray(todaySessions)
                ? pickTodaySession(todaySessions)
                : null,
            );
          }
        } catch {
          // Non-fatal sync check
        }
      } catch (error) {
        if (!cancelled) {
          setSaveMessage(
            error instanceof Error
              ? error.message
              : "Could not load your saved plan.",
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoadingWorkout(false);
          setWorkoutLoaded(true);
          initialLoadFinished.current = true;
        }
      }
    }

    initialLoadFinished.current = false;
    void loadSavedWorkout();

    return () => {
      cancelled = true;
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [accessToken, isInitializing]);

  useFocusEffect(
    useCallback(() => {
      if (!initialLoadFinished.current || !accessToken) return;
      let active = true;

      const todayIdx = getWeekdayWorkoutIndex();
      setTodayWeekday(todayIdx);
      setCurrentWeekKey(getWeekKey());

      void fetchWorkoutSessionsByDate(accessToken, getLocalDateString())
        .then((sessions) => {
          if (active && Array.isArray(sessions)) {
            setTodaySession(pickTodaySession(sessions));
          }
        })
        .catch(() => {
          // Non-fatal focus refresh
        });

      return () => {
        active = false;
      };
    }, [accessToken]),
  );

  useEffect(() => {
    if (
      !workoutLoaded ||
      !initialLoadFinished.current ||
      !accessToken ||
      !plan
    ) {
      return;
    }

    if (plan.length === 0) return;

    if (saveTimer.current) clearTimeout(saveTimer.current);

    saveTimer.current = setTimeout(async () => {
      setIsSavingWorkout(true);
      setSaveMessage("");

      try {
        await saveWorkout(
          accessToken,
          {
            goal,
            level,
            location,
            daysPerWeek: days,
            duration,
            mode,
          },
          plan,
          completed,
        );

        setSaveMessage("All changes saved.");
      } catch (error) {
        setSaveMessage(
          error instanceof Error ? error.message : "Could not save changes.",
        );
      } finally {
        setIsSavingWorkout(false);
      }
    }, 700);

    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [
    accessToken,
    workoutLoaded,
    plan,
    completed,
    goal,
    level,
    location,
    days,
    duration,
    mode,
  ]);

  const updateCurrentDay = (updatedDay: WorkoutDay) => {
    setPlan((previous) =>
      previous
        ? previous.map((day, index) => (index === activeDay ? updatedDay : day))
        : previous,
    );
  };

  const generatePlan = () => {
    const generated = generateWorkoutPlan(preferences);

    if (generated.every((day) => day.exercises.length === 0)) {
      Alert.alert(
        "No exercises found",
        "Try a different goal or training location.",
      );
      return;
    }

    const todayIdx = getWeekdayWorkoutIndex();
    setPlan(generated);
    setActiveDay(findPlanDayIndex(generated, todayIdx));
    // Preserve completed exercises so history is never wiped by regenerating
    setShowLibrary(false);
    setSaveMessage("Saving your plan...");
  };

  const handleOpenAddCustomExercise = () => {
    setEditingCustomId(null);
    setCustomName("");
    setCustomMuscle("Full Body");
    setCustomSets("3");
    setCustomReps("10");
    setCustomDurationSec("60");
    setShowCustomModal(true);
  };

  const handleEditCustomExercise = (ex: CustomExerciseItem) => {
    setEditingCustomId(ex._id);
    setCustomName(ex.name);
    setCustomMuscle(ex.muscle || "Full Body");
    setCustomSets(String(ex.sets || 3));
    setCustomReps(String(ex.reps || 10));
    setCustomDurationSec(
      ex.durationSeconds ? String(ex.durationSeconds) : "",
    );
    setShowCustomModal(true);
  };

  const handleSaveCustomExercise = async () => {
    if (!accessToken) {
      Alert.alert(
        "Login Required",
        "Please log in to manage custom exercises.",
      );
      return;
    }

    const trimmed = customName.trim();
    if (!trimmed) {
      Alert.alert("Required", "Please enter an exercise name.");
      return;
    }

    const parsedSets = Number(customSets);
    const parsedReps = Number(customReps);
    const parsedDuration = customDurationSec.trim()
      ? Number(customDurationSec)
      : undefined;

    if (!parsedSets || parsedSets < 1 || !parsedReps || parsedReps < 1) {
      Alert.alert(
        "Invalid Input",
        "Please enter valid sets and repetitions.",
      );
      return;
    }

    setIsSavingCustom(true);
    try {
      if (editingCustomId) {
        const updated = await updateCustomExercise(
          accessToken,
          editingCustomId,
          {
            name: trimmed,
            muscle: customMuscle,
            category: customMuscle,
            sets: parsedSets,
            reps: parsedReps,
            durationSeconds: parsedDuration,
          },
        );

        setCustomExercises((prev) =>
          prev.map((item) => (item._id === editingCustomId ? updated : item)),
        );

        if (currentDay) {
          const updatedExercises = currentDay.exercises.map((item) =>
            item.id === `custom-${editingCustomId}`
              ? {
                  ...item,
                  name: updated.name,
                  muscle: updated.muscle,
                  sets: updated.sets,
                  reps: updated.reps,
                }
              : item,
          );
          updateCurrentDay({ ...currentDay, exercises: updatedExercises });
        }
      } else {
        const created = await createCustomExercise(accessToken, {
          name: trimmed,
          muscle: customMuscle,
          category: customMuscle,
          sets: parsedSets,
          reps: parsedReps,
          durationSeconds: parsedDuration,
        });

        setCustomExercises((prev) => [created, ...prev]);

        if (currentDay) {
          const newExercise: Exercise = {
            id: `custom-${created._id}`,
            name: created.name,
            muscle: created.muscle,
            equipment: created.equipment || ["Custom"],
            goals: ["muscle", "fat", "strength", "fitness"],
            locations: ["gym", "home"],
            sets: created.sets,
            reps: created.reps,
            restSeconds: 60,
          };
          updateCurrentDay({
            ...currentDay,
            exercises: [...currentDay.exercises, newExercise],
          });
        }
      }

      setShowCustomModal(false);
      setEditingCustomId(null);

      try {
        const refreshed = await fetchCustomExercises(accessToken);
        if (Array.isArray(refreshed)) {
          setCustomExercises(refreshed);
        }
      } catch (refreshErr) {
        console.warn("Could not refresh custom exercises:", refreshErr);
      }
    } catch (e) {
      Alert.alert(
        "Error",
        e instanceof Error ? e.message : "Failed to save custom exercise.",
      );
    } finally {
      setIsSavingCustom(false);
    }
  };

  const handleDeleteCustomExercise = (exId: string, exName: string) => {
    if (!accessToken) return;

    Alert.alert(
      "Delete Custom Exercise",
      `Are you sure you want to delete "${exName}"?\n\nPreviously completed workout history will not be affected.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteCustomExercise(accessToken, exId);
              setCustomExercises((prev) =>
                prev.filter((item) => item._id !== exId),
              );
              if (currentDay) {
                const filtered = currentDay.exercises.filter(
                  (item) => item.id !== `custom-${exId}`,
                );
                updateCurrentDay({ ...currentDay, exercises: filtered });
              }
              const refreshed = await fetchCustomExercises(accessToken);
              if (Array.isArray(refreshed)) {
                setCustomExercises(refreshed);
              }
            } catch (e) {
              Alert.alert(
                "Error",
                e instanceof Error
                  ? e.message
                  : "Failed to delete custom exercise.",
              );
            }
          },
        },
      ],
    );
  };

  const addExercise = (exercise: Exercise) => {
    if (!currentDay) return;

    if (currentDay.exercises.some((item) => item.id === exercise.id)) {
      Alert.alert(
        "Already added",
        "This exercise is already in today's workout.",
      );
      return;
    }

    updateCurrentDay({
      ...currentDay,
      exercises: [...currentDay.exercises, { ...exercise }],
    });

    setShowLibrary(false);
  };

  const removeExercise = (id: string) => {
    if (!currentDay) return;

    const exercise = currentDay.exercises.find((item) => item.id === id);
    if (
      exercise &&
      accessToken &&
      isDayToday(currentDay, activeDay) &&
      isExerciseCompletedInSession(todaySession, exercise)
    ) {
      Alert.alert(
        "Exercise Synced",
        "This exercise is already completed in today's workout session and stays locked to preserve your history.",
      );
      return;
    }

    updateCurrentDay({
      ...currentDay,
      exercises: currentDay.exercises.filter((item) => item.id !== id),
    });

    const scopedKey = getScopedCompletionKey(currentWeekKey, currentDay.id, id);
    setCompleted((previous) =>
      previous.filter((item) => item !== scopedKey),
    );
  };

  const isExerciseDoneForDay = useCallback(
    (day: WorkoutDay, exercise: Exercise, dayIndex?: number): boolean => {
      if (accessToken && isDayToday(day, dayIndex)) {
        return isExerciseCompletedInSession(todaySession, exercise);
      }
      const scopedKey = getScopedCompletionKey(
        currentWeekKey,
        day.id,
        exercise.id,
      );
      return completed.includes(scopedKey);
    },
    [accessToken, isDayToday, todaySession, currentWeekKey, completed],
  );

  const toggleExercise = async (id: string) => {
    if (!currentDay) return;

    const exercise = currentDay.exercises.find((item) => item.id === id);
    if (!exercise) return;

    const viewingToday = isDayToday(currentDay, activeDay);
    const scopedKey = getScopedCompletionKey(currentWeekKey, currentDay.id, id);
    const currentlyDone = isExerciseDoneForDay(currentDay, exercise, activeDay);

    if (currentlyDone) {
      if (accessToken && viewingToday) {
        Alert.alert(
          todaySession?.status === "completed"
            ? "Session Completed"
            : "Exercise Synced",
          todaySession?.status === "completed"
            ? "Today's workout session is already completed and saved to your history. Completed exercises cannot be unchecked."
            : "This exercise has already been synced to today's workout session and cannot be unchecked from the checklist.",
        );
        return;
      }

      setCompleted((previous) => previous.filter((item) => item !== scopedKey));
      return;
    }

    if (!accessToken || !viewingToday) {
      setCompleted((previous) =>
        previous.includes(scopedKey) ? previous : [...previous, scopedKey],
      );
      return;
    }

    if (todaySession?.status === "completed") {
      Alert.alert(
        "Session Completed",
        "Today's workout session is already completed and saved to your history.",
      );
      return;
    }

    if (syncingExerciseIds.includes(id) || isCompletingSession) {
      return;
    }

    setSyncingExerciseIds((prev) => [...prev, id]);
    try {
      const setsCount = exercise.sets || 3;
      const repsCount = exercise.reps || 10;
      const result = await completeExerciseApi(accessToken, {
        exerciseId: exercise.id,
        exerciseName: exercise.name,
        category: exercise.muscle,
        machineName: exercise.muscle,
        workoutDate: getLocalDateString(),
        durationSeconds: setsCount * 90,
        sets: Array.from({ length: setsCount }).map((_, idx) => ({
          setNumber: idx + 1,
          weightKg: 20,
          reps: repsCount,
          completed: true,
        })),
        reps: repsCount * setsCount,
        weight: 20,
      });

      const updatedSession = result.session;
      setTodaySession(updatedSession);
      setCompleted((previous) =>
        previous.includes(scopedKey) ? previous : [...previous, scopedKey],
      );

      const allPlanExercisesCompleted =
        currentDay.exercises.length > 0 &&
        currentDay.exercises.every((ex) =>
          isExerciseCompletedInSession(updatedSession, ex),
        );
      const allSessionSetsCompleted =
        updatedSession.exercises.length > 0 &&
        updatedSession.exercises.every(
          (ex) =>
            Array.isArray(ex.sets) &&
            ex.sets.length > 0 &&
            ex.sets.every((s) => s.completed),
        );

      if (
        allPlanExercisesCompleted &&
        allSessionSetsCompleted &&
        updatedSession.status !== "completed"
      ) {
        setIsCompletingSession(true);
        try {
          const completedSession = await completeSessionApi(accessToken, {
            sessionId: updatedSession._id,
            workoutDate: getLocalDateString(),
            durationMinutes: Math.max(15, currentDay.exercises.length * 8),
          });
          setTodaySession(completedSession);
        } finally {
          setIsCompletingSession(false);
        }
      }
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        Alert.alert("Session Completed", e.message);
        try {
          const sessions = await fetchWorkoutSessionsByDate(
            accessToken,
            getLocalDateString(),
          );
          if (Array.isArray(sessions)) {
            setTodaySession(pickTodaySession(sessions));
          }
        } catch {
          // Ignore refresh failure
        }
      } else {
        Alert.alert(
          "Sync Failed",
          e instanceof Error
            ? e.message
            : "Could not sync completed exercise. Please try again.",
        );
      }
    } finally {
      setSyncingExerciseIds((prev) => prev.filter((item) => item !== id));
    }
  };

  const updateExercise = (
    exerciseId: string,
    field: "sets" | "reps",
    amount: number,
  ) => {
    if (!currentDay) return;

    updateCurrentDay({
      ...currentDay,
      exercises: currentDay.exercises.map((exercise) => {
        return exercise.id === exerciseId
          ? { ...exercise, [field]: Math.max(1, exercise[field] + amount) }
          : exercise;
      }),
    });
  };

  const dayCompleted = currentDay
    ? currentDay.exercises.filter((exercise) =>
        isExerciseDoneForDay(currentDay, exercise, activeDay),
      ).length
    : 0;

  const totalExercises =
    plan?.reduce((total, day) => total + day.exercises.length, 0) ?? 0;

  const totalCompleted =
    plan?.reduce(
      (sum, day, idx) =>
        sum +
        day.exercises.filter((exercise) =>
          isExerciseDoneForDay(day, exercise, idx),
        ).length,
      0,
    ) ?? 0;

  const renderChoices = <T extends string>(
    choices: Choice<T>[],
    value: T,
    onChange: (next: T) => void,
  ) => (
    <View style={styles.choiceList}>
      {choices.map((choice) => {
        const active = value === choice.value;

        return (
          <Pressable
            key={choice.value}
            onPress={() => onChange(choice.value)}
            style={[styles.choiceCard, active && styles.choiceActive]}
          >
            <View style={styles.choiceText}>
              <Text style={[styles.choiceTitle, active && styles.activeText]}>
                {choice.label}
              </Text>
              {choice.description ? (
                <Text style={styles.mutedText}>{choice.description}</Text>
              ) : null}
            </View>
            <View style={[styles.radio, active && styles.radioActive]}>
              {active ? <View style={styles.radioDot} /> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );

  const renderNumbers = (
    values: number[],
    selected: number,
    onChange: (next: number) => void,
    suffix: string,
  ) => (
    <View style={styles.numberRow}>
      {values.map((item) => {
        const active = selected === item;

        return (
          <Pressable
            key={item}
            onPress={() => onChange(item)}
            style={[styles.numberCard, active && styles.choiceActive]}
          >
            <Text style={[styles.numberValue, active && styles.activeText]}>
              {item}
            </Text>
            <Text style={[styles.numberSuffix, active && styles.activeText]}>
              {suffix}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );

  if (isLoadingWorkout) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <StatusBar barStyle="light-content" />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.mutedText}>Loading your workout...</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar barStyle="light-content" />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: bottomPadding },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.eyebrow}>NEXFIT TRAINING</Text>
          <Text style={styles.title}>
            {plan ? "Your workout plan" : "Build your plan."}
          </Text>
          <Text style={styles.subtitle}>
            {plan
              ? "Your routine, your rules. Customize it anytime."
              : "Choose your preferences to get started."}
          </Text>

          {plan ? (
            <View style={styles.saveStatus}>
              {isSavingWorkout ? (
                <ActivityIndicator size="small" color={COLORS.primary} />
              ) : (
                <View
                  style={[
                    styles.statusDot,
                    saveMessage.includes("Could not") && styles.statusDotError,
                  ]}
                />
              )}
              <Text style={styles.saveStatusText}>
                {isSavingWorkout ? "Saving changes..." : saveMessage}
              </Text>
            </View>
          ) : null}
        </View>

        {!plan ? (
          <>
            <View style={styles.banner}>
              <View style={styles.bannerIconWrap}>
                <Zap size={20} color={COLORS.primary} />
              </View>
              <View style={styles.bannerContent}>
                <Text style={styles.bannerTitle}>Made for your goals</Text>
                <Text style={styles.mutedText}>
                  Select your preferences. NexFit will recommend a plan you can
                  customize.
                </Text>
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>01. What&apos;s your goal?</Text>
              {renderChoices(GOALS, goal, setGoal)}
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>02. Experience level</Text>
              {renderChoices(LEVELS, level, setLevel)}
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>03. Where do you train?</Text>
              {renderChoices(LOCATIONS, location, setLocation)}
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>04. Days per week</Text>
              {renderNumbers(DAYS, days, setDays, "days")}
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>05. Session duration</Text>
              {renderNumbers(DURATIONS, duration, setDuration, "min")}
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>06. Choose your approach</Text>

              <Pressable
                onPress={() => setMode("automatic")}
                style={[
                  styles.modeCard,
                  mode === "automatic" && styles.choiceActive,
                ]}
              >
                <View style={styles.modeIconWrap}>
                  <Sparkles size={19} color={COLORS.primary} />
                </View>
                <View style={styles.modeContent}>
                  <Text
                    style={[
                      styles.choiceTitle,
                      mode === "automatic" && styles.activeText,
                    ]}
                  >
                    Recommend a plan
                  </Text>
                  <Text style={styles.mutedText}>
                    Get a plan based on your preferences.
                  </Text>
                </View>
                <View
                  style={[
                    styles.radio,
                    mode === "automatic" && styles.radioActive,
                  ]}
                >
                  {mode === "automatic" ? (
                    <View style={styles.radioDot} />
                  ) : null}
                </View>
              </Pressable>

              <Pressable
                onPress={() => setMode("manual")}
                style={[
                  styles.modeCard,
                  mode === "manual" && styles.choiceActive,
                ]}
              >
                <View style={styles.modeIconWrap}>
                  <SlidersHorizontal size={19} color={COLORS.primary} />
                </View>
                <View style={styles.modeContent}>
                  <Text
                    style={[
                      styles.choiceTitle,
                      mode === "manual" && styles.activeText,
                    ]}
                  >
                    Build my own plan
                  </Text>
                  <Text style={styles.mutedText}>
                    Start with a suggested plan and edit exercises yourself.
                  </Text>
                </View>
                <View
                  style={[
                    styles.radio,
                    mode === "manual" && styles.radioActive,
                  ]}
                >
                  {mode === "manual" ? <View style={styles.radioDot} /> : null}
                </View>
              </Pressable>
            </View>

            <Pressable style={styles.primaryButton} onPress={generatePlan}>
              <Text style={styles.primaryButtonText}>
                {mode === "automatic"
                  ? "GENERATE MY PLAN"
                  : "CUSTOMIZE MY PLAN"}
              </Text>
              <Text style={styles.buttonArrow}>→</Text>
            </Pressable>
          </>
        ) : (
          <>
            <View style={styles.planHero}>
              <View style={styles.planHeroTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.eyebrow}>YOUR PERSONAL PLAN</Text>
                  <Text style={styles.planHeroTitle}>
                    {GOALS.find((item) => item.value === goal)?.label}
                  </Text>
                  <Text style={styles.mutedText}>
                    {level} • {location} • {duration} min
                  </Text>
                  <Text style={styles.mutedText}>
                    {days} training days per week
                  </Text>
                </View>
                <FeatureIcon
                  name="workout"
                  size={28}
                  containerSize={48}
                  style={styles.heroIconWrap}
                />
              </View>

              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${
                        currentDay && currentDay.exercises.length
                          ? (dayCompleted / currentDay.exercises.length) * 100
                          : 0
                      }%`,
                    },
                  ]}
                />
              </View>

              <Text style={styles.mutedText}>
                Today: {dayCompleted}/{currentDay?.exercises.length ?? 0}{" "}
                exercises completed
              </Text>
              <Text style={styles.totalProgress}>
                Overall: {totalCompleted}/{totalExercises} exercises completed
              </Text>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.dayRow}
            >
              {plan.map((day, index) => {
                const active = activeDay === index;

                return (
                  <Pressable
                    key={day.id}
                    onPress={() => {
                      setActiveDay(index);
                      setShowLibrary(false);
                    }}
                    style={[styles.dayChip, active && styles.dayChipActive]}
                  >
                    <Text
                      style={[styles.dayChipLabel, active && styles.activeText]}
                    >
                      {day.title}
                      {day.dayName ? ` · ${day.dayName.slice(0, 3)}` : ""}
                    </Text>
                    <Text
                      style={[styles.dayChipFocus, active && styles.activeText]}
                    >
                      {day.focus}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {currentDay ? (
              <>
                <View style={styles.exerciseHeader}>
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={styles.sectionTitle}>{currentDay.focus}</Text>
                    <Text style={styles.mutedText}>
                      {currentDay.exercises.length} exercises{" "}
                      {currentDay.dayName ? `· ${currentDay.dayName}` : ""}
                    </Text>
                  </View>

                  <View
                    style={{
                      flexDirection: "row",
                      gap: 6,
                      alignItems: "center",
                    }}
                  >
                    <TouchableOpacity
                      onPress={handleOpenAddCustomExercise}
                      style={styles.customAddBtn}
                    >
                      <Text style={styles.customAddBtnText}>+ MY EXERCISE</Text>
                    </TouchableOpacity>

                    <Pressable
                      onPress={() => setShowLibrary((previous) => !previous)}
                      style={styles.addButton}
                    >
                      <Text style={styles.addButtonText}>
                        {showLibrary ? "CLOSE" : "+ LIBRARY"}
                      </Text>
                    </Pressable>
                  </View>
                </View>

                {showLibrary ? (
                  <View style={styles.libraryCard}>
                    <View style={styles.libraryHeaderRow}>
                      <Text style={styles.libraryTitle}>Exercise Library</Text>
                      <TouchableOpacity
                        onPress={handleOpenAddCustomExercise}
                        style={styles.libraryAddCustomBtn}
                      >
                        <Text style={styles.libraryAddCustomBtnText}>
                          + ADD MY EXERCISE
                        </Text>
                      </TouchableOpacity>
                    </View>

                    {customExercises.length > 0 && (
                      <View style={{ marginBottom: 14 }}>
                        <Text
                          style={[
                            styles.statLabel,
                            {
                              color: COLORS.primary,
                              marginBottom: 8,
                              fontSize: 11,
                            },
                          ]}
                        >
                          MY CUSTOM EXERCISES
                        </Text>
                        {customExercises.map((cEx) => {
                          const isInToday = currentDay.exercises.some(
                            (item) => item.id === `custom-${cEx._id}`,
                          );
                          return (
                            <View
                              key={cEx._id}
                              style={[
                                styles.libraryItem,
                                styles.customLibraryItem,
                              ]}
                            >
                              <View style={{ flex: 1 }}>
                                <View
                                  style={{
                                    flexDirection: "row",
                                    alignItems: "center",
                                    gap: 6,
                                  }}
                                >
                                  <Text style={styles.choiceTitle}>
                                    {cEx.name}
                                  </Text>
                                  <View style={styles.customBadge}>
                                    <Text style={styles.customBadgeText}>
                                      CUSTOM
                                    </Text>
                                  </View>
                                </View>
                                <Text style={styles.mutedText}>
                                  {cEx.muscle} · {cEx.sets} sets × {cEx.reps}{" "}
                                  reps{" "}
                                  {cEx.durationSeconds
                                    ? `· ${cEx.durationSeconds}s`
                                    : ""}
                                </Text>
                              </View>
                              <View
                                style={{
                                  flexDirection: "row",
                                  alignItems: "center",
                                  gap: 6,
                                }}
                              >
                                <TouchableOpacity
                                  onPress={() => handleEditCustomExercise(cEx)}
                                  style={{ padding: 6 }}
                                  accessibilityLabel={`Edit ${cEx.name}`}
                                >
                                  <Pencil
                                    size={15}
                                    color={COLORS.textSecondary}
                                  />
                                </TouchableOpacity>
                                <TouchableOpacity
                                  onPress={() =>
                                    handleDeleteCustomExercise(
                                      cEx._id,
                                      cEx.name,
                                    )
                                  }
                                  style={{ padding: 6 }}
                                  accessibilityLabel={`Delete ${cEx.name}`}
                                >
                                  <Trash2 size={15} color={COLORS.danger} />
                                </TouchableOpacity>
                                {!isInToday ? (
                                  <TouchableOpacity
                                    onPress={() =>
                                      addExercise({
                                        id: `custom-${cEx._id}`,
                                        name: cEx.name,
                                        muscle: cEx.muscle,
                                        equipment: cEx.equipment || ["Custom"],
                                        goals: [
                                          "muscle",
                                          "fat",
                                          "strength",
                                          "fitness",
                                        ],
                                        locations: ["gym", "home"],
                                        sets: cEx.sets,
                                        reps: cEx.reps,
                                        restSeconds: 60,
                                      })
                                    }
                                    style={{ padding: 6 }}
                                  >
                                    <Text style={styles.addIcon}>+</Text>
                                  </TouchableOpacity>
                                ) : (
                                  <Text
                                    style={{
                                      color: COLORS.primary,
                                      fontSize: 11,
                                      fontWeight: "700",
                                    }}
                                  >
                                    ADDED
                                  </Text>
                                )}
                              </View>
                            </View>
                          );
                        })}
                      </View>
                    )}

                    <Text
                      style={[
                        styles.statLabel,
                        { marginBottom: 8, fontSize: 11 },
                      ]}
                    >
                      SYSTEM EXERCISES
                    </Text>
                    {standardLibrary
                      .filter((exercise) =>
                        exercise.locations.includes(location),
                      )
                      .filter(
                        (exercise) =>
                          !currentDay.exercises.some(
                            (item) => item.id === exercise.id,
                          ),
                      )
                      .map((exercise) => (
                        <Pressable
                          key={exercise.id}
                          onPress={() => addExercise(exercise)}
                          style={styles.libraryItem}
                        >
                          <View style={{ flex: 1 }}>
                            <Text style={styles.choiceTitle}>
                              {exercise.name}
                            </Text>
                            <Text style={styles.mutedText}>
                              {exercise.muscle}
                            </Text>
                          </View>
                          <Text style={styles.addIcon}>+</Text>
                        </Pressable>
                      ))}
                  </View>
                ) : null}

                {currentDay.exercises.map((exercise, index) => {
                  const isDone = isExerciseDoneForDay(
                    currentDay,
                    exercise,
                    activeDay,
                  );
                  const isSyncing = syncingExerciseIds.includes(exercise.id);
                  const isCustom = exercise.id.startsWith("custom-");
                  const customId = isCustom
                    ? exercise.id.replace("custom-", "")
                    : null;
                  const customItem = customId
                    ? customExercises.find((c) => c._id === customId)
                    : null;

                  return (
                    <View
                      key={exercise.id}
                      style={[
                        styles.exerciseCard,
                        isDone && styles.exerciseCardDone,
                        isCustom && { borderColor: COLORS.primaryBorder },
                      ]}
                    >
                      <View style={styles.exerciseTop}>
                        <View style={styles.exerciseNumber}>
                          <Text style={styles.exerciseNumberText}>
                            {String(index + 1).padStart(2, "0")}
                          </Text>
                        </View>

                        <View style={{ flex: 1 }}>
                          <View
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                              gap: 6,
                            }}
                          >
                            <Text style={styles.exerciseName}>
                              {exercise.name}
                            </Text>
                            {isCustom && (
                              <View style={styles.customBadge}>
                                <Text style={styles.customBadgeText}>
                                  CUSTOM
                                </Text>
                              </View>
                            )}
                          </View>
                          <Text style={styles.mutedText}>
                            {exercise.muscle}
                          </Text>
                        </View>

                        {isCustom && customItem && (
                          <View
                            style={{
                              flexDirection: "row",
                              alignItems: "center",
                              marginRight: 4,
                            }}
                          >
                            <TouchableOpacity
                              onPress={() =>
                                handleEditCustomExercise(customItem)
                              }
                              style={{ padding: 6 }}
                              accessibilityLabel={`Edit ${exercise.name}`}
                            >
                              <Pencil size={15} color={COLORS.textSecondary} />
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() =>
                                handleDeleteCustomExercise(
                                  customItem._id,
                                  customItem.name,
                                )
                              }
                              style={{ padding: 6 }}
                              accessibilityLabel={`Delete ${exercise.name}`}
                            >
                              <Trash2 size={15} color={COLORS.danger} />
                            </TouchableOpacity>
                          </View>
                        )}

                        <Pressable
                          onPress={() => void toggleExercise(exercise.id)}
                          disabled={isSyncing || isCompletingSession}
                          style={[
                            styles.checkbox,
                            isDone && styles.checkboxDone,
                            isSyncing && { opacity: 0.6 },
                          ]}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: isDone }}
                        >
                          {isSyncing ? (
                            <ActivityIndicator
                              size="small"
                              color={COLORS.primary}
                            />
                          ) : (
                            <Text style={styles.checkmark}>
                              {isDone ? "✓" : ""}
                            </Text>
                          )}
                        </Pressable>
                      </View>

                      <View style={styles.exerciseStats}>
                        <View style={styles.statBlock}>
                          <Text style={styles.statLabel}>SETS</Text>
                          <View style={styles.stepper}>
                            <Pressable
                              onPress={() =>
                                updateExercise(exercise.id, "sets", -1)
                              }
                              style={styles.stepButton}
                            >
                              <Text style={styles.stepButtonText}>−</Text>
                            </Pressable>
                            <Text style={styles.statValue}>
                              {exercise.sets}
                            </Text>
                            <Pressable
                              onPress={() =>
                                updateExercise(exercise.id, "sets", 1)
                              }
                              style={styles.stepButton}
                            >
                              <Text style={styles.stepButtonText}>+</Text>
                            </Pressable>
                          </View>
                        </View>

                        <View style={styles.statBlock}>
                          <Text style={styles.statLabel}>REPS</Text>
                          <View style={styles.stepper}>
                            <Pressable
                              onPress={() =>
                                updateExercise(exercise.id, "reps", -1)
                              }
                              style={styles.stepButton}
                            >
                              <Text style={styles.stepButtonText}>−</Text>
                            </Pressable>
                            <Text style={styles.statValue}>
                              {exercise.reps}
                            </Text>
                            <Pressable
                              onPress={() =>
                                updateExercise(exercise.id, "reps", 1)
                              }
                              style={styles.stepButton}
                            >
                              <Text style={styles.stepButtonText}>+</Text>
                            </Pressable>
                          </View>
                        </View>

                        <Pressable
                          onPress={() => removeExercise(exercise.id)}
                          style={styles.removeButton}
                        >
                          <Text style={styles.removeButtonText}>REMOVE</Text>
                        </Pressable>
                      </View>
                    </View>
                  );
                })}

                {currentDay.exercises.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <Text style={styles.emptyTitle}>No exercises yet</Text>
                    <Text style={styles.mutedText}>
                      Tap + MY EXERCISE or + LIBRARY to add exercises for this
                      day.
                    </Text>
                  </View>
                ) : null}
              </>
            ) : null}

            <Pressable
              style={styles.secondaryButton}
              onPress={() => {
                Alert.alert(
                  "Regenerate plan?",
                  "This will update your workout plan recommendations while keeping your workout history intact.",
                  [
                    { text: "Cancel", style: "cancel" },
                    { text: "Regenerate", onPress: generatePlan },
                  ],
                );
              }}
            >
              <Text style={styles.secondaryButtonText}>REGENERATE PLAN</Text>
            </Pressable>

            <Pressable
              style={styles.textButton}
              onPress={() => {
                setPlan(null);
                setShowLibrary(false);
              }}
            >
              <Text style={styles.textButtonText}>← EDIT PREFERENCES</Text>
            </Pressable>
          </>
        )}

        <Text style={styles.footerText}>
          TRAIN SMART. STAY CONSISTENT. GET STRONGER.
        </Text>
      </ScrollView>

      <Modal
        visible={showCustomModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowCustomModal(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalOverlay}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {editingCustomId ? "Edit Custom Exercise" : "Add My Exercise"}
              </Text>
              <TouchableOpacity
                onPress={() => setShowCustomModal(false)}
                style={{ padding: 4 }}
              >
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={styles.fieldLabel}>EXERCISE NAME *</Text>
              <TextInput
                style={styles.textInput}
                placeholder="e.g. Incline Dumbbell Press"
                placeholderTextColor={COLORS.textSecondary}
                value={customName}
                onChangeText={setCustomName}
              />

              <Text style={styles.fieldLabel}>MUSCLE GROUP / CATEGORY</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={{ marginBottom: 14 }}
              >
                {[
                  "Chest",
                  "Back",
                  "Legs",
                  "Shoulders",
                  "Arms",
                  "Core",
                  "Full Body",
                ].map((m) => (
                  <TouchableOpacity
                    key={m}
                    onPress={() => setCustomMuscle(m)}
                    style={[
                      styles.muscleChip,
                      customMuscle === m && styles.muscleChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.muscleChipText,
                        customMuscle === m && styles.muscleChipTextActive,
                      ]}
                    >
                      {m}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <View style={{ flexDirection: "row", gap: 12, marginBottom: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>SETS *</Text>
                  <TextInput
                    style={styles.textInput}
                    keyboardType="numeric"
                    placeholder="3"
                    placeholderTextColor={COLORS.textSecondary}
                    value={customSets}
                    onChangeText={setCustomSets}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>REPS *</Text>
                  <TextInput
                    style={styles.textInput}
                    keyboardType="numeric"
                    placeholder="10"
                    placeholderTextColor={COLORS.textSecondary}
                    value={customReps}
                    onChangeText={setCustomReps}
                  />
                </View>
              </View>

              <Text style={styles.fieldLabel}>
                ESTIMATED DURATION (SECONDS)
              </Text>
              <TextInput
                style={styles.textInput}
                keyboardType="numeric"
                placeholder="e.g. 60 (optional)"
                placeholderTextColor={COLORS.textSecondary}
                value={customDurationSec}
                onChangeText={setCustomDurationSec}
              />

              <TouchableOpacity
                style={[
                  styles.primaryButton,
                  { marginHorizontal: 0, marginTop: 18, marginBottom: 10 },
                ]}
                onPress={() => void handleSaveCustomExercise()}
                disabled={isSavingCustom}
              >
                {isSavingCustom ? (
                  <ActivityIndicator size="small" color={COLORS.background} />
                ) : (
                  <Text style={styles.primaryButtonText}>
                    {editingCustomId ? "UPDATE EXERCISE" : "SAVE MY EXERCISE"}
                  </Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    paddingBottom: 35,
  },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  header: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.lg,
    paddingBottom: SPACING.md,
  },
  eyebrow: {
    color: COLORS.primary,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 2,
    marginBottom: 10,
  },
  title: {
    color: COLORS.text,
    fontSize: 31,
    fontWeight: "900",
    letterSpacing: -0.7,
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: 13,
    marginTop: 7,
    lineHeight: 19,
  },
  saveStatus: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginTop: 12,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.primary,
  },
  statusDotError: {
    backgroundColor: COLORS.danger,
  },
  saveStatusText: {
    color: COLORS.textSecondary,
    fontSize: 11,
  },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: SPACING.lg,
    padding: SPACING.md,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  bannerIconWrap: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 13,
  },
  bannerContent: {
    flex: 1,
  },
  bannerTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800",
    marginBottom: 5,
  },
  section: {
    marginHorizontal: SPACING.lg,
    marginTop: 25,
  },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "800",
  },
  mutedText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 4,
  },
  choiceList: {
    gap: 9,
    marginTop: 12,
  },
  choiceCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 15,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  choiceActive: {
    borderColor: COLORS.primary,
  },
  choiceText: {
    flex: 1,
  },
  choiceTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "700",
  },
  activeText: {
    color: COLORS.primary,
  },
  radio: {
    width: 21,
    height: 21,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 12,
  },
  radioActive: {
    borderColor: COLORS.primary,
  },
  radioDot: {
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: COLORS.primary,
  },
  numberRow: {
    flexDirection: "row",
    gap: 7,
    marginTop: 12,
  },
  numberCard: {
    flex: 1,
    minHeight: 58,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  numberValue: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800",
  },
  numberSuffix: {
    color: COLORS.textSecondary,
    fontSize: 9,
    marginTop: 3,
  },
  modeCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 15,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginTop: 10,
  },
  modeIconWrap: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  modeContent: {
    flex: 1,
  },
  primaryButton: {
    marginHorizontal: SPACING.lg,
    marginTop: 26,
    minHeight: 56,
    paddingHorizontal: 18,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  primaryButtonText: {
    color: COLORS.background,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.8,
  },
  buttonArrow: {
    color: COLORS.background,
    fontSize: 22,
    fontWeight: "800",
    marginLeft: 12,
  },
  planHero: {
    marginHorizontal: SPACING.lg,
    padding: SPACING.lg,
    borderRadius: RADIUS.lg,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  planHeroTop: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
  },
  planHeroTitle: {
    color: COLORS.text,
    fontSize: 24,
    fontWeight: "900",
    marginBottom: 5,
  },
  heroIconWrap: {
    marginLeft: 10,
  },
  progressTrack: {
    height: 7,
    backgroundColor: COLORS.background,
    borderRadius: 10,
    overflow: "hidden",
    marginBottom: 8,
  },
  progressFill: {
    height: "100%",
    backgroundColor: COLORS.primary,
    borderRadius: 10,
  },
  totalProgress: {
    color: COLORS.primary,
    fontSize: 11,
    fontWeight: "700",
    marginTop: 7,
  },
  dayRow: {
    paddingHorizontal: SPACING.lg,
    paddingTop: 20,
    paddingBottom: 5,
    gap: 9,
  },
  dayChip: {
    minWidth: 105,
    padding: 12,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  dayChipActive: {
    borderColor: COLORS.primary,
  },
  dayChipLabel: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "800",
  },
  dayChipFocus: {
    color: COLORS.textSecondary,
    fontSize: 10,
    marginTop: 5,
  },
  exerciseHeader: {
    marginHorizontal: SPACING.lg,
    marginTop: 23,
    marginBottom: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  customAddBtn: {
    paddingHorizontal: 11,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primaryMuted,
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  customAddBtnText: {
    color: COLORS.primary,
    fontSize: 10,
    fontWeight: "900",
  },
  addButton: {
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  addButtonText: {
    color: COLORS.primary,
    fontSize: 11,
    fontWeight: "900",
  },
  libraryCard: {
    marginHorizontal: SPACING.lg,
    marginBottom: 12,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  libraryHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  libraryTitle: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: "800",
  },
  libraryAddCustomBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.primary,
  },
  libraryAddCustomBtnText: {
    color: COLORS.background,
    fontSize: 10,
    fontWeight: "900",
  },
  libraryItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  customLibraryItem: {
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primaryMuted,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 10,
    marginBottom: 6,
  },
  customBadge: {
    backgroundColor: COLORS.primaryMuted,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
  },
  customBadgeText: {
    color: COLORS.primary,
    fontSize: 9,
    fontWeight: "900",
  },
  addIcon: {
    color: COLORS.primary,
    fontSize: 24,
    fontWeight: "700",
    paddingHorizontal: 8,
  },
  exerciseCard: {
    marginHorizontal: SPACING.lg,
    marginBottom: 12,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  exerciseCardDone: {
    borderColor: COLORS.primary,
  },
  exerciseTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  exerciseNumber: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.background,
  },
  exerciseNumberText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: "900",
  },
  exerciseName: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "800",
  },
  checkbox: {
    width: 28,
    height: 28,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxDone: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  checkmark: {
    color: COLORS.background,
    fontSize: 17,
    fontWeight: "900",
  },
  exerciseStats: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 17,
    paddingTop: 13,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  statBlock: {
    marginRight: 18,
  },
  statLabel: {
    color: COLORS.textSecondary,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1,
    marginBottom: 6,
  },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  stepButton: {
    width: 24,
    height: 24,
    borderRadius: 8,
    backgroundColor: COLORS.background,
    alignItems: "center",
    justifyContent: "center",
  },
  stepButtonText: {
    color: COLORS.primary,
    fontSize: 17,
    fontWeight: "800",
  },
  statValue: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "800",
  },
  removeButton: {
    marginLeft: "auto",
    paddingVertical: 8,
    paddingHorizontal: 5,
  },
  removeButtonText: {
    color: COLORS.danger,
    fontSize: 9,
    fontWeight: "900",
  },
  emptyCard: {
    marginHorizontal: SPACING.lg,
    padding: SPACING.lg,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surface,
    alignItems: "center",
  },
  emptyTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
  },
  secondaryButton: {
    marginHorizontal: SPACING.lg,
    marginTop: 20,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  secondaryButtonText: {
    color: COLORS.text,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.8,
  },
  textButton: {
    alignItems: "center",
    padding: 17,
  },
  textButtonText: {
    color: COLORS.primary,
    fontSize: 11,
    fontWeight: "800",
  },
  footerText: {
    textAlign: "center",
    color: COLORS.textSecondary,
    fontSize: 9,
    letterSpacing: 1.1,
    marginTop: 23,
    marginHorizontal: SPACING.lg,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.75)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: RADIUS.lg,
    borderTopRightRadius: RADIUS.lg,
    padding: SPACING.lg,
    maxHeight: "85%",
    borderTopWidth: 1,
    borderColor: COLORS.border,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: SPACING.md,
  },
  modalTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: "900",
    letterSpacing: -0.3,
  },
  modalCloseText: {
    color: COLORS.textSecondary,
    fontSize: 18,
    fontWeight: "700",
  },
  fieldLabel: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
    marginBottom: 6,
    marginTop: 6,
  },
  textInput: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: COLORS.text,
    fontSize: 14,
  },
  muscleChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginRight: 8,
  },
  muscleChipActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryMuted,
  },
  muscleChipText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "700",
  },
  muscleChipTextActive: {
    color: COLORS.primary,
  },
});
