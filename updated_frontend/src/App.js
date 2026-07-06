import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Home from './common/Home';
import Login from './common/Login';
import Register from './common/Register';
import DashboardRouter from './dashboard/DashboardRouter';

export default function App() {
  const [session, setSession] = useState(() => JSON.parse(localStorage.getItem('veggieloop_session') || 'null'));
  const user = session?.user || session;
  const role = String(user?.role || '').toLowerCase();
  const validRole = ['admin', 'provider', 'buyer', 'worker', 'fertilizer_manager'].includes(role);
  const validWorker = role !== 'worker' || (['driver', 'helper'].includes(String(user?.sub_role || '').toLowerCase()) && user?.is_active !== false);
  const approvedSession = session && validRole && validWorker;
  useEffect(() => {
    const expire = () => setSession(null);
    window.addEventListener('veggieloop-session-expired', expire);
    return () => window.removeEventListener('veggieloop-session-expired', expire);
  }, []);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home session={session} onSession={setSession} />} />
        <Route path="/login" element={<Login onSession={setSession} />} />
        <Route path="/register" element={<Register onSession={setSession} />} />
        <Route path="/app" element={approvedSession ? role === 'buyer' ? <Navigate to="/" replace /> : <DashboardRouter session={session} onSession={setSession} /> : <Navigate to="/login" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
