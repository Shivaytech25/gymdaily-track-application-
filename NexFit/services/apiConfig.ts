import { Platform } from "react-native";

const DEV_FALLBACK_URL = Platform.select({
  android: "http://10.0.2.2:5000/api",
  ios: "http://localhost:5000/api",
  default: "http://localhost:5000/api",
});

const configuredUrl = process.env.EXPO_PUBLIC_API_URL?.trim();

export const API_BASE_URL = (
  configuredUrl || (__DEV__ ? DEV_FALLBACK_URL : "")
).replace(/\/+$/, "");

/** Returns the configured API base URL or throws a clear configuration error. */
export function getApiBaseUrl(): string {
  if (!API_BASE_URL) {
    throw new Error(
      "NexFit API URL is not configured. Set EXPO_PUBLIC_API_URL in your environment.",
    );
  }

  return API_BASE_URL;
}
