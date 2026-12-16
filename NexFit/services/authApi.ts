import { getApiBaseUrl } from "./apiConfig";
import { ApiError, notifyUnauthorized } from "./apiHttp";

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

  if (response.status === 401) {
    notifyUnauthorized();
  }

  const result = (await response
    .json()
    .catch(() => null)) as DeleteAccountResponse | null;

  if (!result || typeof result !== "object") {
    throw new ApiError(
      "Server returned an invalid response. Please try again.",
      response.status,
    );
  }

  if (!response.ok || result.success === false) {
    throw new ApiError(
      result.message || "Unable to delete your account right now.",
      response.status,
      result,
    );
  }

  return (
    result.message ||
    "Your NexFit account and all associated data have been permanently deleted."
  );
}
