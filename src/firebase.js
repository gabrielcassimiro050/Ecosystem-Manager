// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getFirestore } from "firebase/firestore";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyAYLZyzFM3fvZ4M7kjOjDF4SrUEoS0N4LQ",
  authDomain: "food-chain-d0e0b.firebaseapp.com",
  projectId: "food-chain-d0e0b",
  storageBucket: "food-chain-d0e0b.firebasestorage.app",
  messagingSenderId: "545661714751",
  appId: "1:545661714751:web:2bed3ebecd767e3dda938a",
  measurementId: "G-1J9XCFXG6V"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);

// EXPORTAÇÃO CRUCIAL: É aqui que o App.jsx vai buscar o 'db'
export const db = getFirestore(app);