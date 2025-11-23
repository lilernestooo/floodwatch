// Import the initializeApp function from the Firebase app SDK
import { initializeApp } from "https://www.gstatic.com/firebasejs/9.6.1/firebase-app.js";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyDXe5e67NFKDAvseE_aFC7Ljzd5vNlFGWs",
  authDomain: "floodguardv3.firebaseapp.com",
  databaseURL: "https://floodguardv3-default-rtdb.firebaseio.com",
  projectId: "floodguardv3",
  storageBucket: "floodguardv3.firebasestorage.app",
  messagingSenderId: "790295676853",
  appId: "1:790295676853:web:22ead07b92b7e8b8a03bfc",
  measurementId: "G-SXTL752J4X"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Export both config and app so different pages (admin/index/auth) can reuse without re-initializing
export { app, firebaseConfig };
