import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AppState, type AppStateStatus } from "react-native";

import { subscribeUnauthorized } from "../services/apiHttp";
import {
  getSecureItem,
  removeSecureItem,
  setSecureItem,
} from "../utils/secureStorage";

export interface AuthUser {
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
}

interface AuthContextValue {
  user: AuthUser | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  signIn: (token: string, user: AuthUser) => Promise<void>;
  signOut: () => Promise<void>;
  updateUser: (partialUser: Partial<AuthUser>) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function decodeBase64(str: string): string {
  if (typeof atob === "function") {
    return atob(str);
  }
  const globalObj = globalThis as unknown as {
    Buffer?: {
      from: (
        s: string,
        encoding: string,
      ) => { toString: (encoding: string) => string };
    };
  };
  if (globalObj.Buffer) {
    return globalObj.Buffer.from(str, "base64").toString("utf8");
  }
  return "";
}

function isTokenExpired(token: string): boolean {
  try {
    const parts = token.split(".");
    if (parts.length !== 3 || !parts[1]) return true;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const jsonPayload = decodeBase64(padded);
    if (!jsonPayload) return true;
    const payload = JSON.parse(jsonPayload) as { exp?: unknown };
    if (typeof payload.exp === "number") {
      return Date.now() >= payload.exp * 1000;
    }
    return false;
  } catch {
    return true;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const tokenRef = useRef<string | null>(null);
  tokenRef.current = accessToken;

  const clearPersistedSession = useCallback(async () => {
    setAccessToken(null);
    setUser(null);
    try {
      await removeSecureItem("accessToken");
      await AsyncStorage.removeItem("authUser");
    } catch (error) {
      console.warn("Failed to clear authentication from storage:", error);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function restoreAuthentication() {
      try {
        const storedToken = await getSecureItem("accessToken");
        const storedUser = await AsyncStorage.getItem("authUser");

        if (storedToken && storedUser) {
          if (isTokenExpired(storedToken)) {
            await removeSecureItem("accessToken");
            await AsyncStorage.removeItem("authUser");
            if (isMounted) {
              setAccessToken(null);
              setUser(null);
            }
          } else {
            const parsedUser = JSON.parse(storedUser) as AuthUser;
            if (isMounted) {
              setAccessToken(storedToken);
              setUser(parsedUser);
            }
          }
        }
      } catch (error) {
        console.warn("Failed to restore authentication from storage:", error);
      } finally {
        if (isMounted) {
          setIsInitializing(false);
        }
      }
    }

    restoreAuthentication();

    return () => {
      isMounted = false;
    };
  }, []);

  // Re-check persisted short-lived access token when app returns to foreground
  // and clear session automatically if an authenticated API returns 401.
  useEffect(() => {
    const unsubscribe = subscribeUnauthorized(() => {
      if (tokenRef.current) {
        void clearPersistedSession();
      }
    });

    const appStateSub = AppState.addEventListener(
      "change",
      (status: AppStateStatus) => {
        if (
          status === "active" &&
          tokenRef.current &&
          isTokenExpired(tokenRef.current)
        ) {
          void clearPersistedSession();
        }
      },
    );

    return () => {
      unsubscribe();
      appStateSub.remove();
    };
  }, [clearPersistedSession]);

  const signIn = useCallback(
    async (token: string, authenticatedUser: AuthUser) => {
      setAccessToken(token);
      setUser(authenticatedUser);

      try {
        await setSecureItem("accessToken", token);
        await AsyncStorage.setItem(
          "authUser",
          JSON.stringify(authenticatedUser),
        );
      } catch (error) {
        console.warn(
          "Failed to persist authentication to secure storage:",
          error,
        );
      }
    },
    [],
  );

  const signOut = useCallback(async () => {
    await clearPersistedSession();
  }, [clearPersistedSession]);

  const updateUser = useCallback(async (partialUser: Partial<AuthUser>) => {
    setUser((prevUser) => {
      if (!prevUser) return null;
      const updated = { ...prevUser, ...partialUser };
      AsyncStorage.setItem("authUser", JSON.stringify(updated)).catch((err) =>
        console.warn("Failed to persist updated user to storage:", err),
      );
      return updated;
    });
  }, []);

  const value = useMemo(
    () => ({
      user,
      accessToken,
      isAuthenticated: Boolean(accessToken && user),
      isInitializing,
      signIn,
      signOut,
      updateUser,
    }),
    [user, accessToken, isInitializing, signIn, signOut, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside an AuthProvider.");
  }

  return context;
}
