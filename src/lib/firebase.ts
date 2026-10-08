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
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || ''
};

const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
  firebaseConfig.projectId &&
  firebaseConfig.databaseURL &&
  firebaseConfig.databaseURL.startsWith('http')
);

let appInstance: any = null;
let authInstance: any = { currentUser: null };
let rtdbInstance: any = {};

if (isFirebaseConfigured) {
  try {
    appInstance = !getApps().length ? initializeApp(firebaseConfig) : getApp();
    authInstance = getAuth(appInstance);
    rtdbInstance = getDatabase(appInstance, firebaseConfig.databaseURL);
  } catch (err) {
    console.warn('[Firebase] Initialization skipped or failed, using local fallback:', err);
  }
}

export const app = appInstance;
export const auth = authInstance;
export const rtdb = rtdbInstance;

export const signInWithEmailAndPassword: typeof fbSignInWithEmailAndPassword = ((
  authArg: any,
  email: string,
  password: string
) => {
  if (!isFirebaseConfigured || !appInstance) {
    const mockUser = {
      uid: 'local-user-' + btoa(email).replace(/[^a-zA-Z0-9]/g, '').slice(0, 10),
      email,
      displayName: email.split('@')[0],
      emailVerified: true,
      reload: async () => {}
    };
    authInstance.currentUser = mockUser;
    return Promise.resolve({ user: mockUser } as any);
  }
  return fbSignInWithEmailAndPassword(authArg, email, password);
}) as any;

export const createUserWithEmailAndPassword: typeof fbCreateUserWithEmailAndPassword = ((
  authArg: any,
  email: string,
  password: string
) => {
  if (!isFirebaseConfigured || !appInstance) {
    const mockUser = {
      uid: 'local-user-' + Date.now(),
      email,
      displayName: email.split('@')[0],
      emailVerified: true,
      reload: async () => {}
    };
    authInstance.currentUser = mockUser;
    return Promise.resolve({ user: mockUser } as any);
  }
  return fbCreateUserWithEmailAndPassword(authArg, email, password);
}) as any;

export const signInAnonymously: typeof fbSignInAnonymously = ((authArg: any) => {
  if (!isFirebaseConfigured || !appInstance) {
    return Promise.reject(new Error('Firebase not configured — using local storage fallback'));
  }
  return fbSignInAnonymously(authArg);
}) as any;

export const sendPasswordResetEmail: typeof fbSendPasswordResetEmail = ((authArg: any, email: string) => {
  if (!isFirebaseConfigured || !appInstance) {
    return Promise.resolve();
  }
  return fbSendPasswordResetEmail(authArg, email);
}) as any;

export const sendEmailVerification: typeof fbSendEmailVerification = ((userArg: any) => {
  if (!isFirebaseConfigured || !appInstance) {
    return Promise.resolve();
  }
  return fbSendEmailVerification(userArg);
}) as any;

export const signOut: typeof fbSignOut = ((authArg: any) => {
  if (!isFirebaseConfigured || !appInstance) {
    authInstance.currentUser = null;
    return Promise.resolve();
  }
  return fbSignOut(authArg);
}) as any;

export const onAuthStateChanged: typeof fbOnAuthStateChanged = ((authArg: any, nextOrObserver: any) => {
  if (!isFirebaseConfigured || !appInstance) {
    const cb = typeof nextOrObserver === 'function' ? nextOrObserver : nextOrObserver?.next;
    const timer = setTimeout(() => {
      cb?.(authInstance.currentUser || null);
    }, 0);
    return () => clearTimeout(timer);
  }
  return fbOnAuthStateChanged(authArg, nextOrObserver);
}) as any;

export const updateProfile: typeof fbUpdateProfile = ((userArg: any, profile: any) => {
  if (!isFirebaseConfigured || !appInstance) {
    if (userArg && profile) {
      Object.assign(userArg, profile);
    }
    return Promise.resolve();
  }
  return fbUpdateProfile(userArg, profile);
}) as any;

export const ref: typeof fbRef = ((dbArg: any, path?: string) => {
  if (!isFirebaseConfigured || !appInstance) {
    const key = path ? path.split('/').filter(Boolean).pop() || null : null;
    return { key, path: path || '' } as any;
  }
  return fbRef(dbArg, path);
}) as any;

export const onValue: typeof fbOnValue = ((queryArg: any, callback: any, cancelCallback?: any) => {
  if (!isFirebaseConfigured || !appInstance) {
    const timer = setTimeout(() => {
      if (queryArg?.path === '.info/connected') {
        callback?.({ val: () => false, exists: () => true });
      }
    }, 0);
    return () => clearTimeout(timer);
  }
  return fbOnValue(queryArg, callback, cancelCallback);
}) as any;

export const set: typeof fbSet = ((refArg: any, value: any) => {
  if (!isFirebaseConfigured || !appInstance) {
    return Promise.resolve();
  }
  return fbSet(refArg, value);
}) as any;

export const push: typeof fbPush = ((refArg: any, value?: any) => {
  if (!isFirebaseConfigured || !appInstance) {
    const key = 'local-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
    const mockRef = { key, path: `${refArg?.path || ''}/${key}` };
    return Object.assign(Promise.resolve(mockRef), mockRef) as any;
  }
  return fbPush(refArg, value);
}) as any;

export const remove: typeof fbRemove = ((refArg: any) => {
  if (!isFirebaseConfigured || !appInstance) {
    return Promise.resolve();
  }
  return fbRemove(refArg);
}) as any;

export const get: typeof fbGet = ((queryArg: any) => {
  if (!isFirebaseConfigured || !appInstance) {
    return Promise.resolve({ exists: () => false, val: () => null } as any);
  }
  return fbGet(queryArg);
}) as any;

export const update: typeof fbUpdate = ((refArg: any, values: any) => {
  if (!isFirebaseConfigured || !appInstance) {
    return Promise.resolve();
  }
  return fbUpdate(refArg, values);
}) as any;

export type { User };
