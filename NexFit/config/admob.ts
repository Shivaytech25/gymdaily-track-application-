import { Platform } from "react-native";
import { TestIds } from "react-native-google-mobile-ads";

/**
 * Google AdMob Centralized Configuration
 *
 * NOTE:
 * - In development mode (__DEV__ === true), Google Test IDs are ALWAYS used.
 * - In production, custom AdMob ad unit IDs can be supplied via environment variables
 *   (e.g., EXPO_PUBLIC_ADMOB_BANNER_ID, EXPO_PUBLIC_ADMOB_INTERSTITIAL_ID).
 *   If not supplied, it safely defaults to Google Test IDs to prevent app crashes or invalid requests.
 */

// Official Google AdMob Test Identifiers (verified against react-native-google-mobile-ads TestIds)
export const GOOGLE_TEST_IDS = {
  androidAppId: "ca-app-pub-3940256099942544~3347511713",
  bannerAdUnitId: TestIds.ADAPTIVE_BANNER || TestIds.BANNER,
  interstitialAdUnitId: TestIds.INTERSTITIAL,
};

export interface AdMobConfig {
  isDev: boolean;
  androidAppId: string;
  bannerAdUnitId: string;
  interstitialAdUnitId: string;
  flags: {
    interstitialEnabled: boolean;
    bannerEnabled: boolean;
  };
  policy: {
    interstitialCooldownMs: number; // Minimum time between consecutive interstitials (frequency cap)
  };
}

/**
 * Determine whether test mode is active.
 *
 * Test mode is strictly enforced if:
 * 1. Running in local development mode (__DEV__ === true), OR
 * 2. Running in an EAS Preview build (EXPO_PUBLIC_APP_ENV === 'preview'), OR
 * 3. Explicitly enabled via EXPO_PUBLIC_TEST_ADS === 'true'.
 *
 * Production ad unit IDs MUST NEVER be used when isTestMode is true.
 */
export const isTestMode: boolean =
  __DEV__ ||
  process.env.EXPO_PUBLIC_APP_ENV === "preview" ||
  process.env.EXPO_PUBLIC_TEST_ADS === "true";

// Production Ad Unit IDs loaded from environment variables (fallback to test IDs if empty)
const PROD_BANNER_ID =
  process.env.EXPO_PUBLIC_ADMOB_BANNER_ID || GOOGLE_TEST_IDS.bannerAdUnitId;
const PROD_INTERSTITIAL_ID =
  process.env.EXPO_PUBLIC_ADMOB_INTERSTITIAL_ID ||
  GOOGLE_TEST_IDS.interstitialAdUnitId;

export const ADMOB_CONFIG: AdMobConfig = {
  isDev: isTestMode,
  // Always use official Google test identifiers in test mode (Dev or EAS Preview)
  androidAppId: GOOGLE_TEST_IDS.androidAppId,
  bannerAdUnitId: isTestMode ? GOOGLE_TEST_IDS.bannerAdUnitId : PROD_BANNER_ID,
  interstitialAdUnitId: isTestMode
    ? GOOGLE_TEST_IDS.interstitialAdUnitId
    : PROD_INTERSTITIAL_ID,
  flags: {
    // Phase 4: Banners are active on Dashboard, Nutrition, and History
    bannerEnabled: true,
    // Phase 5: Interstitials are initially disabled by feature flag as required
    interstitialEnabled: false,
  },
  policy: {
    // 60-second cooldown between interstitial impressions
    interstitialCooldownMs: 60 * 1000,
  },
};

/**
 * Helper to get the active banner ad unit ID.
 * Always returns official Google test ad unit ID in test/preview mode.
 */
export function getBannerAdUnitId(): string {
  if (isTestMode) {
    return GOOGLE_TEST_IDS.bannerAdUnitId;
  }
  if (Platform.OS !== "android") {
    return PROD_BANNER_ID;
  }
  return ADMOB_CONFIG.bannerAdUnitId;
}

/**
 * Helper to get the active interstitial ad unit ID.
 * Always returns official Google test ad unit ID in test/preview mode.
 */
export function getInterstitialAdUnitId(): string {
  if (isTestMode) {
    return GOOGLE_TEST_IDS.interstitialAdUnitId;
  }
  if (Platform.OS !== "android") {
    return PROD_INTERSTITIAL_ID;
  }
  return ADMOB_CONFIG.interstitialAdUnitId;
}
