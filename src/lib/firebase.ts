import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAnalytics, isSupported } from 'firebase/analytics';
import {
  getAuth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInAnonymously,
  sendPasswordResetEmail,
  sendEmailVerification,
  signOut,
  onAuthStateChanged,
  updateProfile,
  User
} from 'firebase/auth';
import {
  getDatabase,
  ref,
  onValue,
  set,
  push,
  remove,
  get,
  update
} from 'firebase/database';

export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyAcKesRk8iFyqujPMns85Pa7ZdIYnNDRX0",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "lula-farm.firebaseapp.com",
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL || "https://lula-farm-default-rtdb.firebaseio.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "lula-farm",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "lula-farm.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "520609837152",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:520609837152:web:1fd7880a04795228559305",
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || "G-0QK19PYJY2"
};

// Initialize Firebase safely
export const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
export const auth = getAuth(app);
export const rtdb = getDatabase(app, firebaseConfig.databaseURL);

// Initialize analytics safely if in browser environment
export let analytics: any = null;
if (typeof window !== 'undefined') {
  isSupported().then(supported => {
    if (supported) {
      analytics = getAnalytics(app);
    }
  }).catch(() => {});
}

export {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInAnonymously,
  sendPasswordResetEmail,
  sendEmailVerification,
  signOut,
  onAuthStateChanged,
  updateProfile,
  ref,
  onValue,
  set,
  push,
  remove,
  get,
  update
};
export type { User };
