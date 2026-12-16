import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { FeatureIcon } from "../../components/FeatureIcon";
import { COLORS, SPACING, RADIUS, TYPOGRAPHY } from "../../constants/theme";
import { useAuth } from "../../context/AuthContext";
import {
  createBodyMeasurement,
  fetchLatestBodyMeasurement,
  updateBodyMeasurement,
  type BodyMeasurement,
  type CreateBodyMeasurementInput,
} from "../../services/bodyMeasurementApi";
import {
  fetchWorkoutHistory,
  type WorkoutHistorySession,
} from "../../services/workoutHistoryApi";

const measurements = [
  { label: "Chest", placeholder: "e.g. 98" },
  { label: "Waist", placeholder: "e.g. 82" },
  { label: "Arms", placeholder: "e.g. 35" },
  { label: "Thighs", placeholder: "e.g. 55" },
];

type ProgressNotesMetadata = {
  goalWeight?: number | null;
  armsCm?: number | null;
  thighsCm?: number | null;
};

function getLocalDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseProgressNotes(notes?: string): ProgressNotesMetadata {
  if (!notes) return {};

  try {
    const parsed = JSON.parse(notes) as ProgressNotesMetadata;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed;
    }
  } catch {
    // Plain-text notes from earlier entries are safely ignored.
  }

  return {};
}

function extractHistoryItems(
  result: Awaited<ReturnType<typeof fetchWorkoutHistory>>,
): WorkoutHistorySession[] {
  if (Array.isArray(result.data)) return result.data;
  if (result.data && Array.isArray(result.data.sessions)) {
    return result.data.sessions;
  }
  if (Array.isArray(result.sessions)) return result.sessions;
  return [];
}

export default function ProgressScreen() {
  const { user, accessToken } = useAuth();

  const [weight, setWeight] = useState("");
  const [goalWeight, setGoalWeight] = useState("");
  const [savedWeight, setSavedWeight] = useState("");
  const [savedGoal, setSavedGoal] = useState("");
  const [values, setValues] = useState<Record<string, string>>({});
  const [latestMeasurement, setLatestMeasurement] =
    useState<BodyMeasurement | null>(null);
  const [activeDates, setActiveDates] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const userTargetWeight = user?.targetWeightKg;

  const loadProgress = useCallback(async () => {
    if (!accessToken) {
      setLoading(false);
      setError("Please log in to view your progress.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const [latest, historyResult] = await Promise.all([
        fetchLatestBodyMeasurement(accessToken),
        fetchWorkoutHistory(accessToken),
      ]);

      setLatestMeasurement(latest);

      const meta = parseProgressNotes(latest?.notes);
      const current =
        latest?.weightKg != null ? String(latest.weightKg) : "";
      const goalValue = meta.goalWeight ?? userTargetWeight ?? null;
      const goal = goalValue != null ? String(goalValue) : "";

      setWeight(current);
      setGoalWeight(goal);
      setSavedWeight(current);
      setSavedGoal(goal);

      setValues({
        Chest: latest?.chestCm != null ? String(latest.chestCm) : "",
        Waist: latest?.waistCm != null ? String(latest.waistCm) : "",
        Arms: meta.armsCm != null ? String(meta.armsCm) : "",
        Thighs: meta.thighsCm != null ? String(meta.thighsCm) : "",
      });

      const history = extractHistoryItems(historyResult);
      const dates = history
        .map((item) => {
          const rawDate =
            item.workoutDate ?? item.completedAt ?? item.date ?? item.createdAt;
          if (!rawDate) return null;

          const parsed = new Date(rawDate);
          return Number.isNaN(parsed.getTime()) ? null : parsed.toDateString();
        })
        .filter((value): value is string => value !== null);

      setActiveDates([...new Set(dates)]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not load progress from the server.",
      );
    } finally {
      setLoading(false);
    }
  }, [accessToken, userTargetWeight]);

  useEffect(() => {
    void Promise.resolve().then(() => loadProgress());
  }, [loadProgress]);

  async function saveProgress() {
    if (!accessToken) {
      Alert.alert("Login required", "Please log in first.");
      return;
    }

    const current = Number(weight);
    const goal = Number(goalWeight);

    if (!weight.trim() || !Number.isFinite(current) || current <= 0 || current > 500) {
      Alert.alert(
        "Invalid weight",
        "Enter a valid current weight between 0 and 500 kg.",
      );
      return;
    }

    if (goalWeight.trim() && (!Number.isFinite(goal) || goal <= 0 || goal > 500)) {
      Alert.alert("Invalid target", "Enter a valid target weight.");
      return;
    }

    const parsedValues: Record<string, number> = {};

    for (const item of measurements) {
      const value = values[item.label]?.trim();

      if (!value) continue;

      const numberValue = Number(value);

      if (!Number.isFinite(numberValue) || numberValue <= 0) {
        Alert.alert(
          "Invalid measurement",
          `Enter a valid ${item.label.toLowerCase()} measurement.`,
        );
        return;
      }

      parsedValues[item.label] = numberValue;
    }

    const notesMetadata: ProgressNotesMetadata = {
      ...(goalWeight.trim() ? { goalWeight: goal } : {}),
      ...(parsedValues.Arms !== undefined ? { armsCm: parsedValues.Arms } : {}),
      ...(parsedValues.Thighs !== undefined
        ? { thighsCm: parsedValues.Thighs }
        : {}),
    };

    const payload: CreateBodyMeasurementInput = {
      weightKg: current,
      ...(parsedValues.Chest !== undefined
        ? { chestCm: parsedValues.Chest }
        : {}),
      ...(parsedValues.Waist !== undefined
        ? { waistCm: parsedValues.Waist }
        : {}),
      ...(Object.keys(notesMetadata).length > 0
        ? { notes: JSON.stringify(notesMetadata) }
        : {}),
    };

    setSaving(true);
    setError("");

    try {
      const todayKey = getLocalDateKey();
      const latestDayKey = latestMeasurement?.measuredAt
        ? getLocalDateKey(new Date(latestMeasurement.measuredAt))
        : null;

      let savedRecord: BodyMeasurement | null = null;

      if (latestMeasurement && latestDayKey === todayKey) {
        savedRecord = await updateBodyMeasurement(
          accessToken,
          latestMeasurement._id,
          payload,
        );
      } else {
        savedRecord = await createBodyMeasurement(accessToken, {
          ...payload,
          measuredAt: new Date().toISOString(),
        });
      }

      if (savedRecord) {
        setLatestMeasurement(savedRecord);
      }

      setSavedWeight(String(current));
      setSavedGoal(goalWeight.trim() ? String(goal) : "");

      Alert.alert("Success", "Your progress has been saved.");
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Unable to save progress.";

      setError(message);
      Alert.alert("Save failed", message);
    } finally {
      setSaving(false);
    }
  }

  const today = new Date();
  const mondayOffset = (today.getDay() + 6) % 7;

  const week = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today);
    date.setDate(today.getDate() - mondayOffset + index);
    return date;
  });

  const weekCount = week.filter((date) =>
    activeDates.includes(date.toDateString()),
  ).length;

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <StatusBar barStyle="light-content" />

      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.eyebrow}>SMALL STEPS. BIG CHANGES.</Text>
        <Text style={styles.title}>Your progress</Text>
        <Text style={styles.subtitle}>
          Measure what matters. Celebrate consistency.
        </Text>

        {loading && (
          <View style={styles.statusCard}>
            <ActivityIndicator color={COLORS.primary} />
            <Text style={styles.helperText}>Loading live progress...</Text>
          </View>
        )}

        {!!error && (
          <View style={styles.statusCard}>
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity style={styles.retryButton} onPress={loadProgress}>
              <Text style={styles.buttonText}>Retry API</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View>
              <Text style={styles.cardLabel}>CURRENT BODY WEIGHT</Text>
              <View style={styles.weightRow}>
                <Text style={styles.weightValue}>{savedWeight || "—"}</Text>
                <Text style={styles.weightUnit}>kg</Text>
              </View>
            </View>
            <FeatureIcon name="weight" size={24} containerSize={42} />
          </View>

          <View style={styles.divider} />

          <Text style={styles.cardLabel}>TARGET WEIGHT</Text>
          <Text style={styles.goalValue}>
            {savedGoal ? `${savedGoal} kg` : "Not set"}
          </Text>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Weight & goals</Text>
          <Text style={styles.sectionMeta}>KG</Text>
        </View>

        <View style={styles.formCard}>
          <Text style={styles.inputLabel}>Current weight</Text>
          <View style={styles.inputContainer}>
            <TextInput
              value={weight}
              onChangeText={setWeight}
              placeholder="Enter current weight"
              placeholderTextColor={COLORS.textSecondary}
              keyboardType="decimal-pad"
              style={styles.input}
            />
            <Text style={styles.inputUnit}>kg</Text>
          </View>

          <Text style={styles.inputLabel}>Target weight</Text>
          <View style={styles.inputContainer}>
            <TextInput
              value={goalWeight}
              onChangeText={setGoalWeight}
              placeholder="Enter target weight"
              placeholderTextColor={COLORS.textSecondary}
              keyboardType="decimal-pad"
              style={styles.input}
            />
            <Text style={styles.inputUnit}>kg</Text>
          </View>

          <TouchableOpacity
            style={styles.saveButton}
            onPress={saveProgress}
            disabled={saving}
            activeOpacity={0.85}
          >
            {saving ? (
              <ActivityIndicator color={COLORS.background} />
            ) : (
              <Text style={styles.buttonText}>Save progress</Text>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Body measurements</Text>
          <Text style={styles.sectionMeta}>CM</Text>
        </View>

        <View style={styles.measurementCard}>
          <Text style={styles.measurementIntro}>
            Track changes beyond the scale.
          </Text>

          {measurements.map((item) => (
            <View key={item.label} style={styles.measurementRow}>
              <Text style={styles.measurementLabel}>{item.label}</Text>
              <View style={styles.measurementInputWrap}>
                <TextInput
                  value={values[item.label] ?? ""}
                  onChangeText={(value) =>
                    setValues((old) => ({
                      ...old,
                      [item.label]: value,
                    }))
                  }
                  placeholder={item.placeholder}
                  placeholderTextColor={COLORS.textSecondary}
                  keyboardType="decimal-pad"
                  style={styles.measurementInput}
                />
                <Text style={styles.inputUnit}>cm</Text>
              </View>
            </View>
          ))}

          <Text style={styles.helperText}>
            Save progress above to submit all measurements.
          </Text>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Weekly consistency</Text>
          <Text style={styles.sectionMeta}>THIS WEEK</Text>
        </View>

        <View style={styles.weekCard}>
          <View style={styles.heroTopRow}>
            <View>
              <Text style={styles.weekValue}>{weekCount} / 7</Text>
              <Text style={styles.weekDescription}>active days logged</Text>
            </View>
            <FeatureIcon name="progress" size={22} containerSize={40} />
          </View>

          <View style={styles.weekDays}>
            {week.map((date, index) => {
              const active = activeDates.includes(date.toDateString());

              return (
                <View key={date.toDateString()} style={styles.dayItem}>
                  <View
                    style={[styles.dayCircle, active && styles.activeDayCircle]}
                  >
                    <Text
                      style={[
                        styles.dayNumber,
                        active && styles.activeDayNumber,
                      ]}
                    >
                      {active ? "✓" : "—"}
                    </Text>
                  </View>
                  <Text style={styles.dayLabel}>
                    {["M", "T", "W", "T", "F", "S", "S"][index]}
                  </Text>
                </View>
              );
            })}
          </View>

          <Text style={styles.helperText}>
            Activity comes from the workout-history API.
          </Text>
        </View>

        <View style={styles.privacyCard}>
          <Text style={styles.privacyTitle}>Your progress, your privacy</Text>
          <Text style={styles.privacyText}>
            Requests use your signed-in account token. Your backend must
            authorize each request for the current user.
          </Text>
        </View>

        <Text style={styles.footer}>NEXFIT · PROGRESS OVER PERFECTION</Text>
      </ScrollView>
    </SafeAreaView>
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
  eyebrow: {
    color: COLORS.primary,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 2,
    marginTop: SPACING.md,
    marginBottom: 8,
  },
  title: {
    color: COLORS.text,
    fontSize: TYPOGRAPHY.heading,
    fontWeight: "900",
    letterSpacing: -0.7,
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: TYPOGRAPHY.body,
    lineHeight: 21,
    marginTop: 8,
    marginBottom: SPACING.xl,
  },
  statusCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    marginBottom: SPACING.lg,
    alignItems: "center",
    gap: SPACING.sm,
  },
  errorText: {
    color: COLORS.danger,
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
  },
  retryButton: {
    minHeight: 40,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: SPACING.lg,
  },
  heroCard: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.xl,
    marginBottom: SPACING.xxl,
  },
  heroTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  cardLabel: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
    marginBottom: 9,
  },
  weightRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 7,
  },
  weightValue: {
    color: COLORS.text,
    fontSize: 40,
    fontWeight: "900",
  },
  weightUnit: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: "800",
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: SPACING.lg,
  },
  goalValue: {
    color: COLORS.text,
    fontSize: 17,
    fontWeight: "800",
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: SPACING.md,
  },
  sectionTitle: {
    color: COLORS.text,
    fontSize: TYPOGRAPHY.subheading,
    fontWeight: "800",
  },
  sectionMeta: {
    color: COLORS.textSecondary,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1,
  },
  formCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    marginBottom: SPACING.xxl,
  },
  inputLabel: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 9,
    marginTop: SPACING.sm,
  },
  inputContainer: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    marginBottom: SPACING.md,
  },
  input: {
    flex: 1,
    color: COLORS.text,
    fontSize: 14,
    paddingVertical: 12,
  },
  inputUnit: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "700",
  },
  saveButton: {
    minHeight: 47,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
    marginTop: SPACING.md,
  },
  buttonText: {
    color: COLORS.background,
    fontSize: 13,
    fontWeight: "900",
  },
  helperText: {
    color: COLORS.textSecondary,
    fontSize: 10,
    lineHeight: 16,
    marginTop: SPACING.md,
  },
  measurementCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    marginBottom: SPACING.xxl,
  },
  measurementIntro: {
    color: COLORS.textSecondary,
    fontSize: 11,
    lineHeight: 18,
    marginBottom: SPACING.md,
  },
  measurementRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  measurementLabel: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
  },
  measurementInputWrap: {
    width: 120,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
  },
  measurementInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 12,
    paddingVertical: 10,
  },
  weekCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    marginBottom: SPACING.xl,
  },
  weekValue: {
    color: COLORS.primary,
    fontSize: 25,
    fontWeight: "900",
  },
  weekDescription: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginTop: 5,
    marginBottom: SPACING.xl,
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
    width: 33,
    height: 33,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  activeDayCircle: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  dayNumber: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "700",
  },
  activeDayNumber: {
    color: COLORS.background,
  },
  dayLabel: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: "700",
  },
  privacyCard: {
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
  },
  privacyTitle: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: "800",
    marginBottom: 8,
  },
  privacyText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    lineHeight: 18,
  },
  footer: {
    color: COLORS.textSecondary,
    textAlign: "center",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.5,
    marginTop: SPACING.xxl,
  },
});
