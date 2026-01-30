import { initializeApp } from 'firebase/app';
import { getDatabase, ref, set, onValue, push, get } from 'firebase/database';

const firebaseConfig = {
  apiKey: "AIzaSyCxATXJYRCDHtgWJMw0bWKIVenkNFLazFw",
  authDomain: "seram-dashboard.firebaseapp.com",
  databaseURL: "https://seram-dashboard-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "seram-dashboard",
  storageBucket: "seram-dashboard.firebasestorage.app",
  messagingSenderId: "92160140517",
  appId: "1:92160140517:web:41bfd4fc872d0716a8a00c"
};

const app = initializeApp(firebaseConfig);
export const db = getDatabase(app);

// Fonctions simplifiées
export const saveData = (path, data) => {
  return set(ref(db, path), data);
};

export const loadData = (path, callback) => {
  const dataRef = ref(db, path);
  return onValue(dataRef, (snapshot) => {
    const data = snapshot.val();
    callback(data || null);
  });
};

export const addData = (path, data) => {
  return push(ref(db, path), data);
};

// Lecture unique (sans listener permanent) pour éviter les boucles
export const loadDataOnce = async (path) => {
  const dataRef = ref(db, path);
  const snapshot = await get(dataRef);
  return snapshot.val() || null;
};