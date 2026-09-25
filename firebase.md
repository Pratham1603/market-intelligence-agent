// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyDmdNvNjz74cd4Bo2niTRTEy-vorcCdXs8",
  authDomain: "market-intelligence-2145e.firebaseapp.com",
  projectId: "market-intelligence-2145e",
  storageBucket: "market-intelligence-2145e.firebasestorage.app",
  messagingSenderId: "566078927291",
  appId: "1:566078927291:web:ecffbc13e785796d3bd49e",
  measurementId: "G-5TV7DMKYT4"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);