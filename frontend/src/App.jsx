import React, { useEffect, useState } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import AuthPage from './pages/AuthPage';
import { authApi, API_URL } from './services/api';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import LandingPage from './pages/LandingPage';
import AnalyzePage from './pages/AnalyzePage';
import ReviewPage from './pages/ReviewPage';
import ResultsPage from './pages/ResultsPage';
import MedicinePage from './pages/MedicinePage';
import ProfilePage from './pages/ProfilePage';
import LetterPage from './pages/LetterPage';

export default function App() {
  const [user, setUser] = useState(undefined);
  const [serverDown, setServerDown] = useState(false);
  const [dark, setDark] = useState(() => localStorage.getItem('theme') ? localStorage.getItem('theme') === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches);
  useEffect(() => { document.documentElement.classList.toggle('dark', dark); localStorage.setItem('theme', dark ? 'dark' : 'light'); }, [dark]);
  const { pathname } = useLocation();
  useEffect(() => {
    authApi.me().then((r) => setUser(r.data.data)).catch((e) => { setUser(null); setServerDown(!e.response); });
  }, []);
  const gated = pathname !== '/' && user === null;
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar user={user} dark={dark} onToggleTheme={() => setDark(!dark)} onSignOut={() => authApi.logout().finally(() => { window.location.href = '/'; })} />
      {serverDown && <p role="alert" className="bg-red-50 p-3 text-center text-sm text-red-700">Cannot reach the BillLens server at {API_URL}. Start the backend and check VITE_API_BASE_URL.</p>}
      <main className="flex-1">
        {user === undefined && pathname !== '/' ? <p className="p-8 text-center text-slate-600">Checking your session…</p> : gated ? <AuthPage onAuth={setUser} /> : (
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/medicines" element={<MedicinePage />} />
          <Route path="/profile" element={user ? <ProfilePage user={user} dark={dark} onToggleTheme={() => setDark(!dark)} /> : null} />
          <Route path="/analyze" element={<AnalyzePage />} />
          <Route path="/audit/:id/review" element={<ReviewPage />} />
          <Route path="/audit/:id/results" element={<ResultsPage />} />
          <Route path="/audit/:id/letter" element={<LetterPage />} />
        </Routes>
        )}
      </main>
      <Footer />
    </div>
  );
}
