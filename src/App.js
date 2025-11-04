import './App.css';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import Feed from './pages/Feed';
import DonorBoard from './pages/DonorBoard';
import Chatbot from './pages/Chatbot';
import DiseaseHeatmap from './pages/DiseaseHeatmap';
import Auth from './pages/Auth';
import UserProfile from './pages/UserProfile';
import React, { useEffect, useState } from 'react';
import { auth } from './firebase';
import { onAuthStateChanged } from 'firebase/auth';

function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [loadingAuth, setLoadingAuth] = useState(true);

  useEffect(() => {
    // If Firebase auth is not initialized, skip auth check
    if (!auth) {
      console.warn('Firebase auth not initialized - proceeding without auth');
      setLoadingAuth(false);
      return;
    }

    let timeoutId;
    
    try {
      const unsubscribe = onAuthStateChanged(auth, (user) => {
        try {
          setCurrentUser(user);
          setLoadingAuth(false);
          if (timeoutId) clearTimeout(timeoutId);
        } catch (error) {
          console.error('Error updating auth state:', error);
          setLoadingAuth(false);
          if (timeoutId) clearTimeout(timeoutId);
        }
      });

      // Fallback timeout in case auth never resolves
      timeoutId = setTimeout(() => {
        console.warn('Auth state check timeout - proceeding anyway');
        setLoadingAuth(false);
      }, 3000);

      return () => {
        unsubscribe();
        if (timeoutId) clearTimeout(timeoutId);
      };
    } catch (error) {
      console.error('Error setting up auth listener:', error);
      setLoadingAuth(false);
      return () => {
        if (timeoutId) clearTimeout(timeoutId);
      };
    }
  }, []);

  if (loadingAuth) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-slate-600">Loading application...</div>
      </div>
    );
  }

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-slate-50">
        {currentUser && <Navbar />}
        <main className="max-w-7xl mx-auto px-4 py-6">
          <Routes>
            <Route path="/" element={currentUser ? <Feed /> : <Auth />} />
            <Route path="/donors" element={currentUser ? <DonorBoard /> : <Auth />} />
            <Route path="/chatbot" element={currentUser ? <Chatbot /> : <Auth />} />
            <Route path="/heatmap" element={currentUser ? <DiseaseHeatmap /> : <Auth />} />
            <Route path="/profile" element={currentUser ? <UserProfile /> : <Auth />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="*" element={currentUser ? <Feed /> : <Auth />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}

export default App;
