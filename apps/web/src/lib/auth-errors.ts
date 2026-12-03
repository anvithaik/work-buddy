import { FirebaseError } from "firebase/app";
import { ApiError } from "./api";

// Turns any login/register error into a translation key under "auth.errors".
// Unknown errors are logged to the console (no silent errors) and shown as "generic".
export function authErrorKey(error: unknown): string {
  if (error instanceof FirebaseError) {
    switch (error.code) {
      case "auth/invalid-credential":
      case "auth/wrong-password":
      case "auth/user-not-found":
      case "auth/invalid-email":
        return "invalidCredential";
      case "auth/email-already-in-use":
        return "emailInUse";
      case "auth/weak-password":
        return "weakPassword";
      case "auth/too-many-requests":
        return "tooManyRequests";
      case "auth/network-request-failed":
        return "network";
      case "auth/popup-closed-by-user":
      case "auth/cancelled-popup-request":
        return "popupClosed";
      case "auth/popup-blocked":
        return "popupBlocked";
    }
  }
  if (error instanceof ApiError && error.isNetworkError) {
    return "network";
  }
  console.error("[auth] Unexpected error:", error);
  return "generic";
}
