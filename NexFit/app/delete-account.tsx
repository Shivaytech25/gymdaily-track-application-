import { router } from "expo-router";
import { ArrowLeft, Mail, ShieldAlert, Trash2 } from "lucide-react-native";
import React from "react";
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { NexFitLogo } from "../components/NexFitLogo";
import { COLORS, RADIUS, SPACING, TYPOGRAPHY } from "../constants/theme";

const CONTACT_EMAIL = "support@shivaytechinnovation.com";

export default function DeleteAccountInfoScreen() {
  const insets = useSafeAreaInsets();

  const handleEmailPress = () => {
    const subject = encodeURIComponent("NexFit Account Deletion Request");
    void Linking.openURL(`mailto:${CONTACT_EMAIL}?subject=${subject}`);
  };

  return (
    <View style={[styles.safeArea, { paddingTop: insets.top }]}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: SPACING.xxxl + insets.bottom },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Pressable
          style={styles.backButton}
          onPress={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace("/login");
            }
          }}
        >
          <ArrowLeft size={18} color={COLORS.secondary} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>

        <View style={styles.header}>
          <NexFitLogo variant="emblem" size={38} withContainer />
          <View style={styles.headerText}>
            <Text style={styles.eyebrow}>NEXFIT &bull; FITNESS TRACKER</Text>
            <Text style={styles.title}>Account &amp; Data Deletion</Text>
          </View>
        </View>

        <Text style={styles.subtitle}>
          Official account deletion instructions for NexFit
          (com.shivaytechinnovation.NexFit), developed by ShivayTech Innovation.
        </Text>

        <View style={styles.card}>
          <View style={styles.cardTitleRow}>
            <Trash2 size={18} color={COLORS.primary} />
            <Text style={styles.cardTitle}>
              Option 1: Delete Inside the NexFit App
            </Text>
          </View>
          <Text style={styles.bodyText}>
            1. Open NexFit and sign in to your account.{"\n"}
            2. Open the Profile tab.{"\n"}
            3. Under Account &amp; Privacy, tap Delete account.{"\n"}
            4. Enter your current password and confirm permanent deletion.
          </Text>
          <View style={styles.warningBox}>
            <ShieldAlert size={16} color={COLORS.danger} />
            <Text style={styles.warningText}>
              In-app deletion is immediate and permanent. All associated records
              are erased and cannot be recovered.
            </Text>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardTitleRow}>
            <Mail size={18} color={COLORS.primary} />
            <Text style={styles.cardTitle}>
              Option 2: Request Deletion via Email
            </Text>
          </View>
          <Text style={styles.bodyText}>
            If you uninstalled the app or cannot sign in, email our support team
            to request deletion:
          </Text>

          <Pressable style={styles.emailButton} onPress={handleEmailPress}>
            <Mail size={16} color={COLORS.background} />
            <Text style={styles.emailButtonText}>{CONTACT_EMAIL}</Text>
          </Pressable>

          <Text style={styles.sectionLabel}>REQUIRED IDENTIFICATION</Text>
          <Text style={styles.bodyText}>
            &bull; Your registered NexFit email address (send from that address
            when possible){"\n"}
            &bull; Your full name on your NexFit profile{"\n"}
            &bull; Clear confirmation requesting permanent account deletion
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Permanently Deleted Data</Text>
          <Text style={styles.bodyText}>
            &bull; Account profile (name, email, hashed password, user ID,
            preferences){"\n"}
            &bull; Workout plans and completed exercise progress{"\n"}
            &bull; Logged workout sessions, sets, reps, duration, and burned
            calories{"\n"}
            &bull; Nutrition logs, meals, food items, and calorie/macro targets
            {"\n"}
            &bull; Hydration / water intake logs and targets{"\n"}
            &bull; Body weight entries and body measurements{"\n"}
            &bull; Workout streaks and achievements
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>
            Timeline &amp; Retention Exceptions
          </Text>
          <Text style={styles.bodyText}>
            In-app deletion executes immediately. Verified email deletion
            requests are completed within 7 business days.{"\n\n"}
            NexFit does not collect payment or financial billing records.
            Limited non-profile technical logs (such as transient server/proxy
            access logs or encrypted database disaster-recovery snapshots, where
            maintained by hosting infrastructure) may be retained temporarily
            until automatic expiration or as required to comply with applicable
            law, fraud prevention, or security obligations.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    padding: SPACING.lg,
    paddingBottom: SPACING.xxxl,
    maxWidth: 760,
    width: "100%",
    alignSelf: "center",
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    alignSelf: "flex-start",
    marginBottom: SPACING.lg,
    paddingVertical: 4,
  },
  backText: {
    color: COLORS.secondary,
    fontSize: 14,
    fontWeight: "600",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.md,
    marginBottom: SPACING.md,
  },
  headerText: {
    flex: 1,
  },
  eyebrow: {
    color: COLORS.primary,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.8,
    marginBottom: 4,
  },
  title: {
    color: COLORS.text,
    fontSize: TYPOGRAPHY.heading,
    fontWeight: "800",
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: SPACING.xl,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    marginBottom: SPACING.lg,
    gap: SPACING.sm,
  },
  cardTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  cardTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
  },
  sectionLabel: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.4,
    marginTop: SPACING.sm,
  },
  bodyText: {
    color: COLORS.secondary,
    fontSize: 13,
    lineHeight: 21,
  },
  warningBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: COLORS.dangerSurface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: "#6E2B31",
    padding: SPACING.md,
    marginTop: 4,
  },
  warningText: {
    flex: 1,
    color: "#FFD5D5",
    fontSize: 12,
    lineHeight: 18,
  },
  emailButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.md,
    minHeight: 44,
    paddingHorizontal: SPACING.md,
    marginTop: 4,
  },
  emailButtonText: {
    color: COLORS.background,
    fontSize: 13,
    fontWeight: "800",
  },
});
