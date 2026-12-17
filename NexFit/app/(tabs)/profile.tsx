import AsyncStorage from "@react-native-async-storage/async-storage";
import { router, useFocusEffect, type Href } from "expo-router";
import {
  AlertCircle,
  Calendar,
  Eye,
  EyeOff,
  HelpCircle,
  Info,
  Lock,
  LogOut,
  Phone,
  Target,
  Trash2,
  Utensils,
} from "lucide-react-native";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { FeatureIcon } from "../../components/FeatureIcon";
import { NexFitLogo } from "../../components/NexFitLogo";
import { COLORS, LAYOUT, RADIUS, SPACING, TYPOGRAPHY } from "../../constants/theme";
import { useAuth } from "../../context/AuthContext";
import { deleteAccount } from "../../services/authApi";
import {
  fetchUserProfile,
  updateUserProfile,
  type UpdateUserProfileInput,
} from "../../services/userApi";
import {
  displayWeightToKg,
  kgToDisplayWeight,
  WEIGHT_UNITS_STORAGE_KEY,
  type WeightUnit,
} from "../../utils/weightUtils";

const FITNESS_GOALS = [
  {
    value: "fat_loss",
    label: "Fat Loss",
    desc: "Burn fat and improve conditioning",
  },
  {
    value: "muscle_gain",
    label: "Build Muscle",
    desc: "Hypertrophy and lean muscle growth",
  },
  {
    value: "strength",
    label: "Build Strength",
    desc: "Increase power and heavy lifting",
  },
  {
    value: "general_fitness",
    label: "General Fitness",
    desc: "Overall health and mobility",
  },
  {
    value: "endurance",
    label: "Endurance",
    desc: "Stamina and cardiovascular fitness",
  },
];

const EXPERIENCE_LEVELS = [
  {
    value: "beginner",
    label: "Beginner",
    desc: "New to training or returning",
  },
  {
    value: "intermediate",
    label: "Intermediate",
    desc: "Consistent training for 1-2 years",
  },
  {
    value: "advanced",
    label: "Advanced",
    desc: "Experienced lifter with 2+ years",
  },
];

const DIET_PREFERENCES = [
  {
    value: "vegetarian",
    label: "Vegetarian",
    desc: "Plant-based with dairy",
  },
  {
    value: "non_vegetarian",
    label: "Non-Vegetarian",
    desc: "Includes meat, poultry, fish",
  },
  { value: "vegan", label: "Vegan", desc: "Exclusively plant-based" },
  {
    value: "eggetarian",
    label: "Eggetarian",
    desc: "Vegetarian plus eggs",
  },
  {
    value: "other",
    label: "Other",
    desc: "Flexible or custom dietary choices",
  },
];

type SettingRowProps = {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  onPress?: () => void;
  danger?: boolean;
};

function SettingRow({
  title,
  subtitle,
  icon,
  onPress,
  danger = false,
}: SettingRowProps) {
  return (
    <TouchableOpacity
      style={styles.settingRow}
      activeOpacity={0.75}
      onPress={onPress}
    >
      <View style={[styles.settingIcon, danger && styles.dangerIcon]}>
        {icon}
      </View>

      <View style={styles.settingText}>
        <Text style={[styles.settingTitle, danger && styles.dangerText]}>
          {title}
        </Text>
        <Text style={styles.settingSubtitle}>{subtitle}</Text>
      </View>

      <Text style={styles.chevron}>›</Text>
    </TouchableOpacity>
  );
}

export default function ProfileScreen() {
  const { user, accessToken, signOut, updateUser } = useAuth();
  const insets = useSafeAreaInsets();
  const bottomPadding = LAYOUT.tabBarHeight + insets.bottom + SPACING.md;

  const [notifications, setNotifications] = useState(true);
  const [reminders, setReminders] = useState(true);
  const [units, setUnits] = useState<WeightUnit>("kg");
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [showDeletePassword, setShowDeletePassword] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const [activeModal, setActiveModal] = useState<
    "details" | "goal" | "level" | "schedule" | "diet" | null
  >(null);
  const [isSaving, setIsSaving] = useState(false);

  const [formName, setFormName] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formHeight, setFormHeight] = useState("");
  const [formWeight, setFormWeight] = useState("");
  const [formTargetWeight, setFormTargetWeight] = useState("");

  useEffect(() => {
    async function loadLocalPrefs() {
      try {
        const [savedNotifs, savedReminders, savedUnits] = await Promise.all([
          AsyncStorage.getItem("@nexfit_notifications"),
          AsyncStorage.getItem("@nexfit_reminders"),
          AsyncStorage.getItem(WEIGHT_UNITS_STORAGE_KEY),
        ]);
        if (savedNotifs !== null) setNotifications(savedNotifs === "true");
        if (savedReminders !== null) setReminders(savedReminders === "true");
        if (savedUnits === "kg" || savedUnits === "lb") setUnits(savedUnits);
      } catch (e) {
        console.warn("Could not load local preferences:", e);
      }
    }
    void loadLocalPrefs();
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!accessToken) return;
      let active = true;
      fetchUserProfile(accessToken)
        .then((profile) => {
          if (active && profile) {
            void updateUser(profile);
          }
        })
        .catch(() => {
          // Non-fatal sync
        });
      return () => {
        active = false;
      };
    }, [accessToken, updateUser]),
  );

  const handleToggleNotifications = async (val: boolean) => {
    setNotifications(val);
    try {
      await AsyncStorage.setItem("@nexfit_notifications", String(val));
    } catch {
      // Ignore storage error
    }
  };

  const handleToggleReminders = async (val: boolean) => {
    setReminders(val);
    try {
      await AsyncStorage.setItem("@nexfit_reminders", String(val));
    } catch {
      // Ignore storage error
    }
  };

  const handleSelectUnits = async (val: WeightUnit) => {
    setUnits(val);
    try {
      await AsyncStorage.setItem(WEIGHT_UNITS_STORAGE_KEY, val);
    } catch {
      // Ignore storage error
    }
  };

  const openDetailsModal = () => {
    setFormName(user?.name || "");
    setFormPhone(user?.phoneNumber || "");
    setFormHeight(user?.heightCm != null ? String(user.heightCm) : "");
    setFormWeight(
      user?.currentWeightKg != null
        ? String(kgToDisplayWeight(user.currentWeightKg, units))
        : "",
    );
    setFormTargetWeight(
      user?.targetWeightKg != null
        ? String(kgToDisplayWeight(user.targetWeightKg, units))
        : "",
    );
    setActiveModal("details");
  };

  const handleSaveDetails = async () => {
    if (!formName.trim() || formName.trim().length < 2) {
      Alert.alert(
        "Invalid Name",
        "Please enter a valid name (at least 2 characters).",
      );
      return;
    }

    const updates: UpdateUserProfileInput = {
      name: formName.trim(),
    };

    if (formPhone.trim()) {
      const cleaned = formPhone.trim().replace(/[\s\-()]/g, "");
      const indianRegex = /^(?:\+91|91|0)?[6-9]\d{9}$/;
      const internationalRegex = /^\+?[1-9]\d{6,14}$/;
      if (!indianRegex.test(cleaned) && !internationalRegex.test(cleaned)) {
        Alert.alert(
          "Invalid Phone",
          "Please enter a valid phone number (10-digit Indian number or international format).",
        );
        return;
      }
      updates.phoneNumber = cleaned;
    } else {
      updates.phoneNumber = "";
    }

    if (formHeight.trim()) {
      const h = Number(formHeight);
      if (!Number.isFinite(h) || h < 50 || h > 300) {
        Alert.alert("Invalid Height", "Height must be between 50 and 300 cm.");
        return;
      }
      updates.heightCm = h;
    } else {
      updates.heightCm = null;
    }

    if (formWeight.trim()) {
      const parsedW = Number(formWeight);
      const weightKg = Number.isFinite(parsedW)
        ? displayWeightToKg(parsedW, units)
        : NaN;
      if (!Number.isFinite(weightKg) || weightKg < 20 || weightKg > 500) {
        Alert.alert(
          "Invalid Weight",
          units === "lb"
            ? "Current weight must be between 44 and 1102 lb."
            : "Current weight must be between 20 and 500 kg.",
        );
        return;
      }
      updates.currentWeightKg = weightKg;
    } else {
      updates.currentWeightKg = null;
    }

    if (formTargetWeight.trim()) {
      const parsedTw = Number(formTargetWeight);
      const targetKg = Number.isFinite(parsedTw)
        ? displayWeightToKg(parsedTw, units)
        : NaN;
      if (!Number.isFinite(targetKg) || targetKg < 20 || targetKg > 500) {
        Alert.alert(
          "Invalid Target Weight",
          units === "lb"
            ? "Target weight must be between 44 and 1102 lb."
            : "Target weight must be between 20 and 500 kg.",
        );
        return;
      }
      updates.targetWeightKg = targetKg;
    } else {
      updates.targetWeightKg = null;
    }

    if (!accessToken) {
      Alert.alert("Session Required", "Please log in to save your profile.");
      return;
    }

    setIsSaving(true);
    try {
      const updated = await updateUserProfile(accessToken, updates);
      await updateUser(updated);
      setActiveModal(null);
      Alert.alert("Profile Updated", "Your personal details have been saved.");
    } catch (err) {
      Alert.alert(
        "Save Failed",
        err instanceof Error ? err.message : "Could not update profile.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveSetting = async (
    field: keyof UpdateUserProfileInput,
    value: string | number,
  ) => {
    if (!accessToken) {
      Alert.alert("Session Required", "Please log in to save your profile.");
      return;
    }

    setIsSaving(true);
    try {
      const updated = await updateUserProfile(accessToken, { [field]: value });
      await updateUser(updated);
      setActiveModal(null);
    } catch (err) {
      Alert.alert(
        "Save Failed",
        err instanceof Error ? err.message : "Could not update setting.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    router.replace("/login");
  };

  const openDeleteModal = () => {
    setDeletePassword("");
    setShowDeletePassword(false);
    setDeleteError("");
    setDeleteModalVisible(true);
  };

  const closeDeleteModal = () => {
    if (isDeletingAccount) return;
    setDeletePassword("");
    setDeleteError("");
    setDeleteModalVisible(false);
  };

  const handleConfirmDeleteAccount = async () => {
    if (!accessToken) {
      setDeleteError("Your session has expired. Please sign in again.");
      return;
    }

    if (!deletePassword) {
      setDeleteError("Enter your current password to confirm deletion.");
      return;
    }

    try {
      setIsDeletingAccount(true);
      setDeleteError("");

      const message = await deleteAccount(accessToken, deletePassword);

      setDeletePassword("");
      setDeleteModalVisible(false);
      await signOut();
      router.replace("/login");
      Alert.alert("Account deleted", message);
    } catch (err) {
      setDeleteError(
        err instanceof Error
          ? err.message
          : "Unable to delete your account right now. Please try again.",
      );
    } finally {
      setIsDeletingAccount(false);
    }
  };

  const displayName = user?.name || "NexFit Member";
  const displayEmail = user?.email || "Complete your profile to get started";
  const avatarInitial = displayName.trim().charAt(0).toUpperCase() || "N";

  const completionItems = [
    Boolean(user?.name),
    Boolean(user?.fitnessGoal),
    Boolean(user?.experienceLevel),
    Boolean(user?.workoutDaysPerWeek),
    Boolean(user?.dietPreference),
    Boolean(user?.heightCm),
    Boolean(user?.currentWeightKg),
    Boolean(user?.targetWeightKg),
  ];
  const filledCount = completionItems.filter(Boolean).length;
  const completionPercentage = Math.round(
    (filledCount / completionItems.length) * 100,
  );

  const formatGoalSubtitle = () => {
    const found = FITNESS_GOALS.find((g) => g.value === user?.fitnessGoal);
    return found ? found.label : "Strength, muscle gain, fat loss";
  };

  const formatLevelSubtitle = () => {
    const found = EXPERIENCE_LEVELS.find(
      (l) => l.value === user?.experienceLevel,
    );
    return found ? found.label : "Set your experience level";
  };

  const formatScheduleSubtitle = () => {
    return user?.workoutDaysPerWeek
      ? `${user.workoutDaysPerWeek} training days per week`
      : "Choose your training days";
  };

  const formatDietSubtitle = () => {
    const found = DIET_PREFERENCES.find(
      (d) => d.value === user?.dietPreference,
    );
    return found ? found.label : "Vegetarian, non-vegetarian, other";
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView
        style={styles.screen}
        contentContainerStyle={[styles.content, { paddingBottom: bottomPadding }]}
        showsVerticalScrollIndicator={false}
      >
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>YOUR ACCOUNT</Text>
          <Text style={styles.heading}>Profile</Text>
        </View>

        <TouchableOpacity style={styles.editButton} onPress={openDetailsModal}>
          <Text style={styles.editButtonText}>EDIT</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.profileCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{avatarInitial}</Text>
        </View>

        <View style={styles.profileInfo}>
          <Text style={styles.name}>{displayName}</Text>
          <Text style={styles.email}>{displayEmail}</Text>
          {user?.phoneNumber ? (
            <View style={styles.phoneRow}>
              <Phone size={12} color={COLORS.primary} />
              <Text style={styles.phoneText}>{user.phoneNumber}</Text>
            </View>
          ) : null}

          <View style={styles.memberBadge}>
            <View style={styles.onlineDot} />
            <Text style={styles.memberBadgeText}>FREE MEMBER</Text>
          </View>
        </View>
      </View>

      <View style={styles.completionCard}>
        <View style={styles.completionHeader}>
          <Text style={styles.sectionTitle}>Profile completion</Text>
          <Text style={styles.completionPercent}>{completionPercentage}%</Text>
        </View>

        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              { width: `${completionPercentage}%` },
            ]}
          />
        </View>

        <Text style={styles.helperText}>
          {completionPercentage < 100
            ? "Add your details to personalize your training experience."
            : "Great job! Your profile is complete and optimized."}
        </Text>

        {completionPercentage < 100 && (
          <TouchableOpacity
            style={styles.completeButton}
            onPress={openDetailsModal}
          >
            <Text style={styles.completeButtonText}>Complete profile →</Text>
          </TouchableOpacity>
        )}
      </View>

      <Text style={styles.sectionHeading}>TRAINING PREFERENCES</Text>

      <View style={styles.card}>
        <SettingRow
          icon={<Target size={19} color={COLORS.primary} />}
          title="Fitness goals"
          subtitle={formatGoalSubtitle()}
          onPress={() => setActiveModal("goal")}
        />

        <View style={styles.separator} />

        <SettingRow
          icon={<FeatureIcon name="workout" size={20} bare />}
          title="Training experience"
          subtitle={formatLevelSubtitle()}
          onPress={() => setActiveModal("level")}
        />

        <View style={styles.separator} />

        <SettingRow
          icon={<Calendar size={19} color={COLORS.primary} />}
          title="Workout schedule"
          subtitle={formatScheduleSubtitle()}
          onPress={() => setActiveModal("schedule")}
        />

        <View style={styles.separator} />

        <SettingRow
          icon={<Utensils size={19} color={COLORS.primary} />}
          title="Diet preferences"
          subtitle={formatDietSubtitle()}
          onPress={() => setActiveModal("diet")}
        />
      </View>

      <View style={styles.sectionHeaderRow}>
        <Text style={[styles.sectionHeading, styles.sectionHeadingInline]}>
          APP PREFERENCES
        </Text>
        <FeatureIcon name="settings" size={16} containerSize={26} />
      </View>

      <View style={styles.card}>
        <View style={styles.preferenceRow}>
          <View style={styles.preferenceText}>
            <Text style={styles.settingTitle}>Notifications</Text>
            <Text style={styles.settingSubtitle}>
              Workout and progress updates
            </Text>
          </View>

          <Switch
            value={notifications}
            onValueChange={(v) => void handleToggleNotifications(v)}
            trackColor={{
              false: COLORS.border,
              true: COLORS.primary,
            }}
            thumbColor={COLORS.white}
          />
        </View>

        <View style={styles.separator} />

        <View style={styles.preferenceRow}>
          <View style={styles.preferenceText}>
            <Text style={styles.settingTitle}>Workout reminders</Text>
            <Text style={styles.settingSubtitle}>
              Remind me to stay consistent
            </Text>
          </View>

          <Switch
            value={reminders}
            onValueChange={(v) => void handleToggleReminders(v)}
            trackColor={{
              false: COLORS.border,
              true: COLORS.primary,
            }}
            thumbColor={COLORS.white}
          />
        </View>

        <View style={styles.separator} />

        <View style={styles.unitsRow}>
          <View style={styles.preferenceText}>
            <Text style={styles.settingTitle}>Weight units</Text>
            <Text style={styles.settingSubtitle}>
              Choose your preferred measurement
            </Text>
          </View>

          <View style={styles.unitSelector}>
            <TouchableOpacity
              style={[
                styles.unitOption,
                units === "kg" && styles.unitOptionActive,
              ]}
              onPress={() => void handleSelectUnits("kg")}
            >
              <Text
                style={[
                  styles.unitText,
                  units === "kg" && styles.unitTextActive,
                ]}
              >
                KG
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.unitOption,
                units === "lb" && styles.unitOptionActive,
              ]}
              onPress={() => void handleSelectUnits("lb")}
            >
              <Text
                style={[
                  styles.unitText,
                  units === "lb" && styles.unitTextActive,
                ]}
              >
                LB
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <Text style={styles.sectionHeading}>ACCOUNT & PRIVACY</Text>

      <View style={styles.card}>
        <SettingRow
          icon={<Lock size={19} color={COLORS.primary} />}
          title="Privacy & data"
          subtitle="Account deletion policy & instructions"
          onPress={() => router.push("/delete-account" as Href)}
        />

        <View style={styles.separator} />

        <SettingRow
          icon={<HelpCircle size={19} color={COLORS.primary} />}
          title="Help & support"
          subtitle="Get help with NexFit"
          onPress={() =>
            Alert.alert(
              "Help & Support",
              "Need assistance? Email support@shivaytechinnovation.com or reach out from your account settings.",
            )
          }
        />

        <View style={styles.separator} />

        <SettingRow
          icon={<Info size={19} color={COLORS.primary} />}
          title="About NexFit"
          subtitle="Version 1.0.0"
          onPress={() =>
            Alert.alert(
              "About NexFit",
              "NexFit v1.0.0\nHigh-performance fitness and habit tracking.",
            )
          }
        />

        <View style={styles.separator} />

        <SettingRow
          icon={<Trash2 size={19} color={COLORS.danger} />}
          title="Delete account"
          subtitle="Permanently delete your account and all data"
          danger
          onPress={openDeleteModal}
        />

        <View style={styles.separator} />

        <SettingRow
          icon={<LogOut size={19} color={COLORS.danger} />}
          title="Sign out"
          subtitle="Sign out of your account"
          danger
          onPress={() => void handleSignOut()}
        />
      </View>

      <View style={styles.footerLogoWrap}>
        <NexFitLogo variant="emblem" size={28} />
        <Text style={styles.footerBrand}>NEXFIT</Text>
      </View>
      <Text style={styles.footerText}>BUILT FOR YOUR NEXT LEVEL.</Text>

      <View style={{ height: SPACING.xxl }} />

      <Modal
        visible={deleteModalVisible}
        transparent
        animationType="fade"
        onRequestClose={closeDeleteModal}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <View style={styles.modalCard}>
            <View style={styles.modalHeaderRow}>
              <View style={styles.modalDangerBadge}>
                <Trash2 size={20} color={COLORS.danger} />
              </View>
              <View style={styles.modalHeaderText}>
                <Text style={styles.modalEyebrow}>PERMANENT ACTION</Text>
                <Text style={styles.modalTitle}>Delete NexFit account?</Text>
              </View>
            </View>

            <Text style={styles.modalDescription}>
              This will permanently delete{" "}
              <Text style={styles.modalAccountEmail}>{displayEmail}</Text> and
              cannot be undone. Once deleted, you will not be able to recover
              your account or sign back in.
            </Text>

            <View style={styles.modalListBox}>
              <Text style={styles.modalListTitle}>
                DATA PERMANENTLY ERASED:
              </Text>
              <Text style={styles.modalListItem}>
                &bull; Profile, email address, and fitness preferences
              </Text>
              <Text style={styles.modalListItem}>
                &bull; Workout plans and logged workout sessions
              </Text>
              <Text style={styles.modalListItem}>
                &bull; Nutrition, calories, and water intake logs
              </Text>
              <Text style={styles.modalListItem}>
                &bull; Body weight, measurements, and achievements
              </Text>
            </View>

            <Text style={styles.modalInputLabel}>
              CONFIRM WITH CURRENT PASSWORD
            </Text>
            <View style={styles.modalInputWrap}>
              <Lock size={17} color={COLORS.textSecondary} />
              <TextInput
                style={styles.modalInput}
                placeholder="Enter your password"
                placeholderTextColor={COLORS.textMuted}
                value={deletePassword}
                onChangeText={setDeletePassword}
                secureTextEntry={!showDeletePassword}
                autoCapitalize="none"
                autoCorrect={false}
                editable={!isDeletingAccount}
                returnKeyType="done"
                onSubmitEditing={() => void handleConfirmDeleteAccount()}
              />
              <Pressable
                onPress={() => setShowDeletePassword((current) => !current)}
                hitSlop={10}
                disabled={isDeletingAccount}
                accessibilityLabel={
                  showDeletePassword ? "Hide password" : "Show password"
                }
              >
                {showDeletePassword ? (
                  <EyeOff size={18} color={COLORS.textSecondary} />
                ) : (
                  <Eye size={18} color={COLORS.textSecondary} />
                )}
              </Pressable>
            </View>

            {deleteError ? (
              <View style={styles.modalErrorRow}>
                <AlertCircle size={16} color={COLORS.danger} />
                <Text style={styles.modalErrorText}>{deleteError}</Text>
              </View>
            ) : null}

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[
                  styles.modalCancelButton,
                  isDeletingAccount && styles.modalButtonDisabled,
                ]}
                onPress={closeDeleteModal}
                disabled={isDeletingAccount}
                activeOpacity={0.8}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.modalDeleteButton,
                  (isDeletingAccount || !deletePassword) &&
                    styles.modalButtonDisabled,
                ]}
                onPress={() => void handleConfirmDeleteAccount()}
                disabled={isDeletingAccount || !deletePassword}
                activeOpacity={0.85}
              >
                {isDeletingAccount ? (
                  <ActivityIndicator color={COLORS.white} />
                ) : (
                  <Text style={styles.modalDeleteText}>
                    Permanently Delete
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Profile Details Edit Modal */}
      <Modal
        visible={activeModal === "details"}
        animationType="slide"
        transparent
        onRequestClose={() => setActiveModal(null)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.editModalOverlay}
        >
          <View style={[styles.editModalContainer, { maxHeight: "88%" }]}>
            <Text style={styles.editModalTitle}>Edit Profile</Text>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={styles.editInputLabel}>Full Name</Text>
              <TextInput
                style={styles.editModalInput}
                value={formName}
                onChangeText={setFormName}
                placeholder="Your name"
                placeholderTextColor={COLORS.textSecondary}
              />

              <Text style={styles.editInputLabel}>Phone Number (Optional)</Text>
              <TextInput
                style={styles.editModalInput}
                value={formPhone}
                onChangeText={setFormPhone}
                placeholder="e.g. +91 9876543210"
                placeholderTextColor={COLORS.textSecondary}
                keyboardType="phone-pad"
              />

              <Text style={styles.editInputLabel}>Height (cm)</Text>
              <TextInput
                style={styles.editModalInput}
                value={formHeight}
                onChangeText={setFormHeight}
                placeholder="e.g. 175"
                placeholderTextColor={COLORS.textSecondary}
                keyboardType="numeric"
              />

              <Text style={styles.editInputLabel}>Current Weight ({units})</Text>
              <TextInput
                style={styles.editModalInput}
                value={formWeight}
                onChangeText={setFormWeight}
                placeholder={units === "lb" ? "e.g. 165" : "e.g. 75"}
                placeholderTextColor={COLORS.textSecondary}
                keyboardType="decimal-pad"
              />

              <Text style={styles.editInputLabel}>Target Weight ({units})</Text>
              <TextInput
                style={styles.editModalInput}
                value={formTargetWeight}
                onChangeText={setFormTargetWeight}
                placeholder={units === "lb" ? "e.g. 155" : "e.g. 70"}
                placeholderTextColor={COLORS.textSecondary}
                keyboardType="decimal-pad"
              />

              <View style={styles.editModalActions}>
                <TouchableOpacity
                  style={styles.editModalCancelBtn}
                  onPress={() => setActiveModal(null)}
                  disabled={isSaving}
                >
                  <Text style={styles.modalCancelText}>Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.editModalSaveBtn}
                  onPress={() => void handleSaveDetails()}
                  disabled={isSaving}
                >
                  {isSaving ? (
                    <ActivityIndicator size="small" color={COLORS.black} />
                  ) : (
                    <Text style={styles.editModalSaveText}>Save Changes</Text>
                  )}
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Fitness Goal Selection Modal */}
      <Modal
        visible={activeModal === "goal"}
        animationType="slide"
        transparent
        onRequestClose={() => setActiveModal(null)}
      >
        <View style={styles.editModalOverlay}>
          <View style={styles.editModalContainer}>
            <Text style={styles.editModalTitle}>Select Fitness Goal</Text>
            {FITNESS_GOALS.map((goal) => (
              <TouchableOpacity
                key={goal.value}
                style={[
                  styles.optionCard,
                  user?.fitnessGoal === goal.value && styles.optionCardActive,
                ]}
                onPress={() => void handleSaveSetting("fitnessGoal", goal.value)}
                disabled={isSaving}
              >
                <Text
                  style={[
                    styles.optionLabel,
                    user?.fitnessGoal === goal.value &&
                      styles.optionLabelActive,
                  ]}
                >
                  {goal.label}
                </Text>
                <Text style={styles.optionDesc}>{goal.desc}</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              style={styles.editModalCloseBtn}
              onPress={() => setActiveModal(null)}
            >
              <Text style={styles.modalCancelText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Training Experience Modal */}
      <Modal
        visible={activeModal === "level"}
        animationType="slide"
        transparent
        onRequestClose={() => setActiveModal(null)}
      >
        <View style={styles.editModalOverlay}>
          <View style={styles.editModalContainer}>
            <Text style={styles.editModalTitle}>Training Experience</Text>
            {EXPERIENCE_LEVELS.map((lvl) => (
              <TouchableOpacity
                key={lvl.value}
                style={[
                  styles.optionCard,
                  user?.experienceLevel === lvl.value &&
                    styles.optionCardActive,
                ]}
                onPress={() =>
                  void handleSaveSetting("experienceLevel", lvl.value)
                }
                disabled={isSaving}
              >
                <Text
                  style={[
                    styles.optionLabel,
                    user?.experienceLevel === lvl.value &&
                      styles.optionLabelActive,
                  ]}
                >
                  {lvl.label}
                </Text>
                <Text style={styles.optionDesc}>{lvl.desc}</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              style={styles.editModalCloseBtn}
              onPress={() => setActiveModal(null)}
            >
              <Text style={styles.modalCancelText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Workout Schedule Modal */}
      <Modal
        visible={activeModal === "schedule"}
        animationType="slide"
        transparent
        onRequestClose={() => setActiveModal(null)}
      >
        <View style={styles.editModalOverlay}>
          <View style={styles.editModalContainer}>
            <Text style={styles.editModalTitle}>Training Days Per Week</Text>
            <View style={styles.scheduleRow}>
              {[1, 2, 3, 4, 5, 6, 7].map((num) => (
                <TouchableOpacity
                  key={num}
                  style={[
                    styles.scheduleNumberBox,
                    user?.workoutDaysPerWeek === num &&
                      styles.scheduleNumberBoxActive,
                  ]}
                  onPress={() =>
                    void handleSaveSetting("workoutDaysPerWeek", num)
                  }
                  disabled={isSaving}
                >
                  <Text
                    style={[
                      styles.scheduleNumberText,
                      user?.workoutDaysPerWeek === num &&
                        styles.scheduleNumberTextActive,
                    ]}
                  >
                    {num}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.helperTextCentered}>
              Select how many days you aim to work out each week.
            </Text>
            <TouchableOpacity
              style={styles.editModalCloseBtn}
              onPress={() => setActiveModal(null)}
            >
              <Text style={styles.modalCancelText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Diet Preferences Modal */}
      <Modal
        visible={activeModal === "diet"}
        animationType="slide"
        transparent
        onRequestClose={() => setActiveModal(null)}
      >
        <View style={styles.editModalOverlay}>
          <View style={styles.editModalContainer}>
            <Text style={styles.editModalTitle}>Diet Preference</Text>
            {DIET_PREFERENCES.map((diet) => (
              <TouchableOpacity
                key={diet.value}
                style={[
                  styles.optionCard,
                  user?.dietPreference === diet.value &&
                    styles.optionCardActive,
                ]}
                onPress={() =>
                  void handleSaveSetting("dietPreference", diet.value)
                }
                disabled={isSaving}
              >
                <Text
                  style={[
                    styles.optionLabel,
                    user?.dietPreference === diet.value &&
                      styles.optionLabelActive,
                  ]}
                >
                  {diet.label}
                </Text>
                <Text style={styles.optionDesc}>{diet.desc}</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity
              style={styles.editModalCloseBtn}
              onPress={() => setActiveModal(null)}
            >
              <Text style={styles.modalCancelText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    padding: SPACING.lg,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: SPACING.xl,
  },
  eyebrow: {
    color: COLORS.primary,
    fontSize: TYPOGRAPHY.caption,
    fontWeight: "800",
    letterSpacing: 2,
    marginBottom: 7,
  },
  heading: {
    color: COLORS.text,
    fontSize: TYPOGRAPHY.title,
    fontWeight: "800",
  },
  editButton: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.full,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  editButtonText: {
    color: COLORS.primary,
    fontSize: TYPOGRAPHY.caption,
    fontWeight: "800",
    letterSpacing: 1,
  },
  profileCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.md,
  },
  avatar: {
    width: 68,
    height: 68,
    borderRadius: 24,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
    marginRight: SPACING.md,
  },
  avatarText: {
    fontSize: 32,
    fontWeight: "900",
    color: COLORS.black,
  },
  profileInfo: {
    flex: 1,
  },
  name: {
    color: COLORS.text,
    fontSize: 19,
    fontWeight: "800",
    marginBottom: 5,
  },
  email: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginBottom: 10,
  },
  memberBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    backgroundColor: COLORS.surfaceElevated,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
  },
  onlineDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.primary,
    marginRight: 6,
  },
  memberBadgeText: {
    color: COLORS.primary,
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1,
  },
  completionCard: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    marginBottom: SPACING.xxl,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  completionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: SPACING.md,
  },
  sectionTitle: {
    color: COLORS.text,
    fontSize: TYPOGRAPHY.body,
    fontWeight: "700",
  },
  completionPercent: {
    color: COLORS.primary,
    fontSize: TYPOGRAPHY.body,
    fontWeight: "900",
  },
  progressTrack: {
    height: 7,
    backgroundColor: COLORS.border,
    borderRadius: RADIUS.full,
    overflow: "hidden",
    marginBottom: SPACING.md,
  },
  progressFill: {
    width: "25%",
    height: "100%",
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.full,
  },
  helperText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 18,
  },
  completeButton: {
    alignSelf: "flex-start",
    marginTop: SPACING.md,
    paddingVertical: 8,
  },
  completeButtonText: {
    color: COLORS.primary,
    fontSize: TYPOGRAPHY.body,
    fontWeight: "800",
  },
  sectionHeading: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.5,
    marginBottom: SPACING.md,
    marginLeft: 3,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    paddingHorizontal: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.xxl,
  },
  settingRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 15,
  },
  settingIcon: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
    marginRight: SPACING.md,
  },
  dangerIcon: {
    backgroundColor: COLORS.dangerSurface,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: SPACING.md,
  },
  sectionHeadingInline: {
    marginBottom: 0,
  },
  footerLogoWrap: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  settingText: {
    flex: 1,
  },
  settingTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 5,
  },
  settingSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 11,
    lineHeight: 16,
  },
  chevron: {
    color: COLORS.textSecondary,
    fontSize: 25,
    marginLeft: SPACING.sm,
  },
  dangerText: {
    color: COLORS.danger,
  },
  separator: {
    height: 1,
    backgroundColor: COLORS.border,
    marginLeft: 54,
  },
  preferenceRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 17,
  },
  preferenceText: {
    flex: 1,
    paddingRight: SPACING.md,
  },
  unitsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 17,
  },
  unitSelector: {
    flexDirection: "row",
    backgroundColor: COLORS.surfaceElevated,
    padding: 4,
    borderRadius: RADIUS.md,
  },
  unitOption: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
  },
  unitOptionActive: {
    backgroundColor: COLORS.primary,
  },
  unitText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: "800",
  },
  unitTextActive: {
    color: COLORS.black,
  },
  footerBrand: {
    color: COLORS.textSecondary,
    textAlign: "center",
    fontSize: 18,
    fontWeight: "900",
    letterSpacing: 5,
  },
  footerText: {
    color: COLORS.textSecondary,
    textAlign: "center",
    fontSize: 9,
    letterSpacing: 2,
    marginTop: 6,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(5, 10, 12, 0.82)",
    justifyContent: "center",
    padding: SPACING.lg,
  },
  modalCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.xl,
    maxWidth: 440,
    width: "100%",
    alignSelf: "center",
  },
  modalHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.md,
    marginBottom: SPACING.md,
  },
  modalDangerBadge: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.dangerSurface,
    borderWidth: 1,
    borderColor: "#6E2B31",
    alignItems: "center",
    justifyContent: "center",
  },
  modalHeaderText: {
    flex: 1,
  },
  modalEyebrow: {
    color: COLORS.danger,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.5,
    marginBottom: 3,
  },
  modalTitle: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: "800",
  },
  modalDescription: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 20,
    marginBottom: SPACING.md,
  },
  modalAccountEmail: {
    color: COLORS.text,
    fontWeight: "700",
  },
  modalListBox: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    marginBottom: SPACING.lg,
    gap: 5,
  },
  modalListTitle: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.2,
    marginBottom: 2,
  },
  modalListItem: {
    color: COLORS.secondary,
    fontSize: 12,
    lineHeight: 18,
  },
  modalInputLabel: {
    color: COLORS.secondary,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.2,
    marginBottom: 8,
  },
  modalInputWrap: {
    minHeight: 50,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  modalInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 14,
    paddingVertical: 12,
  },
  modalErrorRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    marginTop: SPACING.sm,
  },
  modalErrorText: {
    flex: 1,
    color: COLORS.danger,
    fontSize: 12,
    lineHeight: 18,
  },
  modalActions: {
    flexDirection: "row",
    gap: SPACING.md,
    marginTop: SPACING.xl,
  },
  modalCancelButton: {
    flex: 1,
    minHeight: 46,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
  },
  modalCancelText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
  },
  modalDeleteButton: {
    flex: 1.3,
    minHeight: 46,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.danger,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: SPACING.md,
  },
  modalDeleteText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: "900",
  },
  modalButtonDisabled: {
    opacity: 0.55,
  },
  phoneRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 4,
  },
  phoneText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: "600",
  },
  editModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.75)",
    justifyContent: "flex-end",
  },
  editModalContainer: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: RADIUS.xl,
    borderTopRightRadius: RADIUS.xl,
    padding: SPACING.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  editModalTitle: {
    color: COLORS.text,
    fontSize: TYPOGRAPHY.heading,
    fontWeight: "800",
    marginBottom: SPACING.lg,
  },
  editInputLabel: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 6,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  editModalInput: {
    backgroundColor: COLORS.surfaceElevated,
    color: COLORS.text,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    fontSize: TYPOGRAPHY.body,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.md,
  },
  editModalActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: SPACING.md,
    marginTop: SPACING.md,
  },
  editModalCancelBtn: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  editModalSaveBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: RADIUS.full,
    alignItems: "center",
    justifyContent: "center",
    minWidth: 120,
  },
  editModalSaveText: {
    color: COLORS.black,
    fontSize: 13,
    fontWeight: "900",
  },
  optionCard: {
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: SPACING.sm,
  },
  optionCardActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryMuted,
  },
  optionLabel: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "800",
    marginBottom: 4,
  },
  optionLabelActive: {
    color: COLORS.primary,
  },
  optionDesc: {
    color: COLORS.textSecondary,
    fontSize: 11,
  },
  editModalCloseBtn: {
    alignSelf: "center",
    marginTop: SPACING.md,
    padding: SPACING.sm,
  },
  scheduleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginVertical: SPACING.md,
  },
  scheduleNumberBox: {
    width: 42,
    height: 48,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  scheduleNumberBoxActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  scheduleNumberText: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
  },
  scheduleNumberTextActive: {
    color: COLORS.black,
  },
  helperTextCentered: {
    color: COLORS.textSecondary,
    fontSize: 12,
    textAlign: "center",
    marginTop: SPACING.sm,
  },
});
