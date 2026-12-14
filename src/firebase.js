
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyCsfny8NG2xh5nE7D4YqP4GWSUxHun9yvU",
  authDomain: "case-a-chocs-ee69d.firebaseapp.com",
  projectId: "case-a-chocs-ee69d",
  storageBucket: "case-a-chocs-ee69d.firebasestorage.app",
  messagingSenderId: "558822037255",
  appId: "1:558822037255:web:f1730b92d18936292dd7a2"
};

// Initialisation Firebase
const app = initializeApp(firebaseConfig);

// Services Firebase
export const auth = getAuth(app);
export const db = getFirestore(app);

export default app;
