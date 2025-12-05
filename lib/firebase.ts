import AsyncStorage from "@react-native-async-storage/async-storage";
import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth, initializeAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-expect-error The React Native build of Firebase Auth provides this helper
import { getReactNativePersistence } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyAYkbTvcNU136H3vzQWHyMvp5wd_oufyGg",
  authDomain: "kahimvoting.firebaseapp.com",
  projectId: "kahimvoting",
  storageBucket: "kahimvoting.firebasestorage.app",
  messagingSenderId: "818948797328",
  appId: "1:818948797328:web:c01548b4c86903b761f915",
};

const firebaseAppInstance = getApps().length ? getApp() : initializeApp(firebaseConfig);

let firebaseAuthInstance;

try {
  firebaseAuthInstance = initializeAuth(firebaseAppInstance, {
    persistence: getReactNativePersistence(AsyncStorage),
  });
} catch (_error) {
  firebaseAuthInstance = getAuth(firebaseAppInstance);
}

export const firebaseApp = firebaseAppInstance;
export const firebaseAuth = firebaseAuthInstance;
export const firebaseDb = getFirestore(firebaseAppInstance);

export type FirebaseApp = typeof firebaseApp;
export type FirebaseAuth = typeof firebaseAuth;
export type FirebaseDb = typeof firebaseDb;
