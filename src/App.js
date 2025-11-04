import logo from './logo.svg';
import './App.css';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import Feed from './pages/Feed';
import DonorBoard from './pages/DonorBoard';
import Chatbot from './pages/Chatbot';
import MapView from './pages/MapView';
import Auth from './pages/Auth';
import UserProfile from './pages/UserProfile';
import React, { useEffect, useState } from 'react';
import { auth } from './firebase';
import { onAuthStateChanged } from 'firebase/auth';

function App() {
  const [currentUser, setCurrentUser] = useState(undefined); // undefined = loading, null = guest

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => setCurrentUser(user));
    return () => unsub();
  }, []);

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <main className="max-w-6xl mx-auto px-4 py-6">
          {currentUser === undefined ? (
            <div className="text-slate-600">Loading...</div>
          ) : currentUser ? (
            <Routes>
              <Route path="/" element={<Feed />} />
              <Route path="/donors" element={<DonorBoard />} />
              <Route path="/chatbot" element={<Chatbot />} />
              <Route path="/map" element={<MapView />} />
              <Route path="/auth" element={<Auth />} />
              <Route path="/profile" element={<UserProfile />} />
            </Routes>
          ) : (
            <Routes>
              <Route path="/" element={<Auth />} />
              <Route path="*" element={<Auth />} />
            </Routes>
          )}
        </main>
      </div>
    </BrowserRouter>
  );
}

export default App;
