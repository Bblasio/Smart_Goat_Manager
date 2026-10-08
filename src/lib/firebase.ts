import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInWithEmailAndPassword as fbSignInWithEmailAndPassword,
  createUserWithEmailAndPassword as fbCreateUserWithEmailAndPassword,
  signInAnonymously as fbSignInAnonymously,
  sendPasswordResetEmail as fbSendPasswordResetEmail,
  sendEmailVerification as fbSendEmailVerification,
  signOut as fbSignOut,
  onAuthStateChanged as fbOnAuthStateChanged,
  updateProfile as fbUpdateProfile,
  User
} from 'firebase/auth';
import {
  getDatabase,
  ref as fbRef,
  onValue as fbOnValue,
  set as fbSet,
  push as fbPush,
  remove as fbRemove,
  get as fbGet,
  update as fbUpdate
} from 'firebase/database';

export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyAWI-FKRzV8kZna2qEUUMX4ddiswGF_LWA',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'goat-smart-farm.firebaseapp.com',
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL || 'https://goat-smart-farm-default-rtdb.firebaseio.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'goat-smart-farm',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'goat-smart-farm.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '308912834329',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:308912834329:web:b7b38370133b4fd346a788',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-SWG0F5HFJP'
};

export const isFirebaseConfigured = true;

export const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
export const auth = getAuth(app);
export const rtdb = getDatabase(app, firebaseConfig.databaseURL);

// Remove any legacy local mock session or unscoped shared record artifacts
try {
  localStorage.removeItem('sgm_backend_authorized_users_v1');
  localStorage.removeItem('sgm_active_authenticated_session_v1');
  localStorage.removeItem('sgm_is_demo');
  localStorage.removeItem('sgm_records_canonical');
  localStorage.removeItem('sgm_records_offline');
  localStorage.removeItem('sgm_records_usr-demo-farm');
  localStorage.removeItem('sgm_feeds');
  localStorage.removeItem('sgm_medications');
  localStorage.removeItem('sgm_kid_growth');
  localStorage.removeItem('sgm_fodder');
  localStorage.removeItem('sgm_mortalities');
  localStorage.removeItem('sgm_expenses');
} catch {
  // ignore
}

export const signInWithEmailAndPassword = fbSignInWithEmailAndPassword;
export const createUserWithEmailAndPassword = fbCreateUserWithEmailAndPassword;
export const signInAnonymously = fbSignInAnonymously;
export const sendPasswordResetEmail = fbSendPasswordResetEmail;
export const sendEmailVerification = fbSendEmailVerification;
export const signOut = fbSignOut;
export const onAuthStateChanged = fbOnAuthStateChanged;
export const updateProfile = fbUpdateProfile;

export const ref = fbRef;
export const onValue = fbOnValue;
export const set = fbSet;
export const push = fbPush;
export const remove = fbRemove;
export const get = fbGet;
export const update = fbUpdate;

export type { User };
