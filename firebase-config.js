import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBSU6bMvllsug55ciBFDGh3EW4vcZP5BWI",
  authDomain: "smart-thunder.firebaseapp.com",
  projectId: "smart-thunder",
  storageBucket: "smart-thunder.appspot.com",
  messagingSenderId: "317209823336",
  appId: "1:317209823336:web:1c32c2865b4c194b9678e7"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);