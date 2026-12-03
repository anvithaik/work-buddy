import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { env } from "./env";

// Connects the browser to OUR Firebase project (the web app registered with </>).
const firebaseApp =
  getApps().length > 0
    ? getApp() // already started (e.g. after hot reload) — reuse it
    : initializeApp({
        apiKey: env.NEXT_PUBLIC_FIREBASE_API_KEY,
        authDomain: env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
        projectId: env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
        appId: env.NEXT_PUBLIC_FIREBASE_APP_ID,
        storageBucket: env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
        messagingSenderId: env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
      });

// Firebase Authentication — handles passwords, Google sign-in and email verification.
export const auth = getAuth(firebaseApp);

export const googleProvider = new GoogleAuthProvider();
// Always show the account chooser, so people can pick the right Google account.
googleProvider.setCustomParameters({ prompt: "select_account" });
