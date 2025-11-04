import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { initializeFirestore, getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: process.env.REACT_APP_FIREBASE_API_KEY,
  authDomain: process.env.REACT_APP_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.REACT_APP_FIREBASE_PROJECT_ID,
  storageBucket: process.env.REACT_APP_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.REACT_APP_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.REACT_APP_FIREBASE_APP_ID,
  measurementId: process.env.REACT_APP_FIREBASE_MEASUREMENT_ID,
};

// Validate Firebase configuration
if (!firebaseConfig.apiKey || !firebaseConfig.authDomain || !firebaseConfig.projectId) {
  console.error('Firebase configuration is missing. Please check your .env file.');
  console.error('Required environment variables:');
  console.error('- REACT_APP_FIREBASE_API_KEY');
  console.error('- REACT_APP_FIREBASE_AUTH_DOMAIN');
  console.error('- REACT_APP_FIREBASE_PROJECT_ID');
  console.error('- REACT_APP_FIREBASE_STORAGE_BUCKET');
  console.error('- REACT_APP_FIREBASE_MESSAGING_SENDER_ID');
  console.error('- REACT_APP_FIREBASE_APP_ID');
}

let app;
let db;
let auth;
let storage;

try {
  // Check if required config is present before initializing
  if (firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId) {
    app = initializeApp(firebaseConfig);

    // Initialize Firestore - use standard initialization
    // If experimental long-polling causes issues, fall back to standard getFirestore
    try {
      // Try standard initialization first (better compatibility)
      db = getFirestore(app);
    } catch (dbError) {
      console.error('Firestore initialization error:', dbError);
      // If standard fails, try with long-polling as fallback
      try {
        db = initializeFirestore(app, {
          experimentalForceLongPolling: true,
        });
      } catch (fallbackError) {
        console.error('Firestore long-polling initialization also failed:', fallbackError);
        db = null;
      }
    }
    
    auth = getAuth(app);
    
    // Initialize Storage
    try {
      storage = getStorage(app);
    } catch (storageError) {
      console.error('Storage initialization error:', storageError);
      storage = null;
    }
  } else {
    console.warn('Firebase config incomplete - Firebase features will be disabled');
    app = null;
    db = null;
    auth = null;
    storage = null;
  }
} catch (error) {
  console.error('Firebase initialization error:', error);
  // Create fallback objects to prevent app crash
  app = null;
  db = null;
  auth = null;
  storage = null;
}

export { db, auth, storage };

