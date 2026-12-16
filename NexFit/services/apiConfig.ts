const LOCAL_LAN_FALLBACK_URL = "http://10.169.253.62:5000/api";

const configuredUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
const allowLocalFallback =
  __DEV__ || process.env.EXPO_PUBLIC_ALLOW_LOCAL_FALLBACK === "true";

const resolvedUrl = configuredUrl
  ? configuredUrl
  : allowLocalFallback
    ? LOCAL_LAN_FALLBACK_URL
    : "";

export const API_BASE_URL = resolvedUrl.replace(/\/+$/, "");

/** Returns the configured API base URL or throws a clear configuration error. */
export function getApiBaseUrl(): string {
  if (!API_BASE_URL) {
    throw new Error(
      "NexFit production API URL is not configured. Set a public HTTPS EXPO_PUBLIC_API_URL in your build environment.",
    );
  }

  return API_BASE_URL;
}
