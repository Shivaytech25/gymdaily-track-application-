import { useState } from "react";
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
import { router, type Href } from "expo-router";
import {
  AlertCircle,
  Calendar,
  Eye,
  EyeOff,
  HelpCircle,
  Info,
  Lock,
  LogOut,
  Target,
  Trash2,
  Utensils,
} from "lucide-react-native";

import { FeatureIcon } from "../../components/FeatureIcon";
import { NexFitLogo } from "../../components/NexFitLogo";
import { COLORS, RADIUS, SPACING, TYPOGRAPHY } from "../../constants/theme";
import { useAuth } from "../../context/AuthContext";
import { deleteAccount } from "../../services/authApi";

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
  const { user, accessToken, signOut } = useAuth();

  const [notifications, setNotifications] = useState(true);
  const [reminders, setReminders] = useState(true);
  const [units, setUnits] = useState<"kg" | "lb">("kg");
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [showDeletePassword, setShowDeletePassword] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const showComingSoon = (feature: string) => {
    Alert.alert(
      feature,
      "This feature will be connected to your NexFit account in a future update.",
    );
  };

  // Sign out and redirect to login
  const handleSignOut = () => {
    signOut();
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
      signOut();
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

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>YOUR ACCOUNT</Text>
          <Text style={styles.heading}>Profile</Text>
        </View>

        <TouchableOpacity
          style={styles.editButton}
          onPress={() => showComingSoon("Edit profile")}
        >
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

          <View style={styles.memberBadge}>
            <View style={styles.onlineDot} />
            <Text style={styles.memberBadgeText}>FREE MEMBER</Text>
          </View>
        </View>
      </View>

      <View style={styles.completionCard}>
        <View style={styles.completionHeader}>
          <Text style={styles.sectionTitle}>Profile completion</Text>
          <Text style={styles.completionPercent}>25%</Text>
        </View>

        <View style={styles.progressTrack}>
          <View style={styles.progressFill} />
        </View>

        <Text style={styles.helperText}>
          Add your details to personalize your training experience.
        </Text>

        <TouchableOpacity
          style={styles.completeButton}
          onPress={() => showComingSoon("Complete your profile")}
        >
          <Text style={styles.completeButtonText}>Complete profile →</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionHeading}>TRAINING PREFERENCES</Text>

      <View style={styles.card}>
        <SettingRow
          icon={<Target size={19} color={COLORS.primary} />}
          title="Fitness goals"
          subtitle="Strength, muscle gain, fat loss"
          onPress={() => showComingSoon("Fitness goals")}
        />

        <View style={styles.separator} />

        <SettingRow
          icon={<FeatureIcon name="workout" size={20} bare />}
          title="Training experience"
          subtitle="Set your experience level"
          onPress={() => showComingSoon("Training experience")}
        />

        <View style={styles.separator} />

        <SettingRow
          icon={<Calendar size={19} color={COLORS.primary} />}
          title="Workout schedule"
          subtitle="Choose your training days"
          onPress={() => showComingSoon("Workout schedule")}
        />

        <View style={styles.separator} />

        <SettingRow
          icon={<Utensils size={19} color={COLORS.primary} />}
          title="Diet preferences"
          subtitle="Vegetarian, non-vegetarian, other"
          onPress={() => showComingSoon("Diet preferences")}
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
            onValueChange={setNotifications}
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
            onValueChange={setReminders}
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
              onPress={() => setUnits("kg")}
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
              onPress={() => setUnits("lb")}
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
          onPress={() => showComingSoon("Help & support")}
        />

        <View style={styles.separator} />

        <SettingRow
          icon={<Info size={19} color={COLORS.primary} />}
          title="About NexFit"
          subtitle="Version 1.0.0"
          onPress={() => showComingSoon("About NexFit")}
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
          onPress={handleSignOut}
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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    padding: SPACING.lg,
    paddingTop: 58,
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
});
