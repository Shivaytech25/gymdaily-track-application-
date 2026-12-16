import { getApiBaseUrl } from "./apiConfig";

interface DeleteAccountResponse {
  success?: boolean;
  message?: string;
}

/**
 * Permanently deletes the authenticated user's NexFit account and all
 * associated records after verifying their current password.
 */
export async function deleteAccount(
  token: string,
  password: string,
): Promise<string> {
  const response = await fetch(`${getApiBaseUrl()}/auth/account`, {
    method: "DELETE",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ password }),
  });

  const result = (await response
    .json()
    .catch(() => null)) as DeleteAccountResponse | null;

  if (!result || typeof result !== "object") {
    throw new Error("Server returned an invalid response. Please try again.");
  }

  if (!response.ok || result.success === false) {
    throw new Error(
      result.message || "Unable to delete your account right now.",
    );
  }

  return (
    result.message ||
    "Your NexFit account and all associated data have been permanently deleted."
  );
}
