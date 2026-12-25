import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyDKldrmkqoyarQ60HwwwwmFNfNcIbKiNN8",
  authDomain: "iuranc10kc11b.firebaseapp.com",
  projectId: "iuranc10kc11b",
  storageBucket: "iuranc10kc11b.firebasestorage.app",
  messagingSenderId: "132687478249",
  appId: "1:132687478249:web:084261392d0ecc3696df78",
  measurementId: "G-6TJD3E54MW"
};

// Inisialisasi Firebase
const app = initializeApp(firebaseConfig);

// Export instance Firestore Database
export const db = getFirestore(app);