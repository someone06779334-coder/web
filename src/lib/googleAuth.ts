import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  type Auth,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const SCOPES = [
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile',
];

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let authListenerBound = false;

// Keep Google OAuth access tokens strictly in JS memory — never in localStorage or sessionStorage.
let memoryAccessToken: string | null = null;

function ensureAuth(): Auth {
  if (!appInstance) {
    appInstance = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  }
  if (!authInstance) {
    authInstance = getAuth(appInstance);
  }
  if (!authListenerBound) {
    authListenerBound = true;
    onAuthStateChanged(authInstance, (user) => {
      if (!user) {
        memoryAccessToken = null;
      }
    });
  }
  return authInstance;
}

export interface GoogleSignInResult {
  accessToken: string;
  email: string | null;
  displayName: string | null;
}

export async function googleSignIn(): Promise<GoogleSignInResult> {
  const auth = ensureAuth();
  const provider = new GoogleAuthProvider();
  for (const scope of SCOPES) {
    provider.addScope(scope);
  }
  // Always prompt the user to choose which Gmail account to sign in with
  provider.setCustomParameters({ prompt: 'select_account' });

  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const accessToken = credential?.accessToken ?? null;

  if (!accessToken) {
    throw new Error('Google did not return an access token. Please try again.');
  }

  memoryAccessToken = accessToken;

  return {
    accessToken,
    email: result.user.email,
    displayName: result.user.displayName,
  };
}

export function getGoogleAccessToken(): string | null {
  return memoryAccessToken;
}

export async function googleSignOut(): Promise<void> {
  memoryAccessToken = null;
  if (!authInstance) return;
  try {
    await signOut(authInstance);
  } catch {
    // Ignore sign-out errors when already cleared
  }
}

export function friendlyGoogleAuthError(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err && typeof err.code === 'string'
      ? err.code
      : '';
  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Google sign-in was cancelled.';
    case 'auth/cancelled-popup-request':
      return 'Another sign-in window was already opened.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google sign-in window. Please allow popups and try again.';
    case 'auth/network-request-failed':
      return 'Network error while reaching Google. Please check your connection.';
    case 'auth/unauthorized-domain':
      return 'This domain is not allowed for Google sign-in yet.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using a different sign-in method.';
    default:
      if (err instanceof Error && err.message) return err.message;
      return 'Could not sign in with Google. Please try again.';
  }
}
