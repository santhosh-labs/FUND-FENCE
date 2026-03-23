// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

// Validated Firebase configuration
const firebaseConfig = {
    apiKey: "AIzaSyDS3Wby6lN3O4WSjHxe5VeAca2YSi_x7Ck",
    authDomain: "fund-fence-santhosh.firebaseapp.com",
    projectId: "fund-fence-santhosh",
    storageBucket: "fund-fence-santhosh.firebasestorage.app",
    messagingSenderId: "277680735397",
    appId: "1:277680735397:web:fcd5943d7bc8c5bde0b94c",
    measurementId: "G-R3MW56M9DQ"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

export { app, analytics, auth, db, storage };
