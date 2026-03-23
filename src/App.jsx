import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import MainLayout from './layouts/MainLayout';
import Dashboard from './pages/Dashboard/Dashboard';
import AuthPage from './pages/Auth/AuthPage';
import CompliancePage from './pages/Compliance/CompliancePage';
import SettingsPage from './pages/Settings/SettingsPage';
import FundsPage from './pages/Funds/FundsPage';
import MilestonesPage from './pages/Milestones/MilestonesPage';
import DisputesPage from './pages/Disputes/DisputesPage';
import ContractsPage from './pages/Contracts/ContractsPage';
import PrivateRoute from './authentication/PrivateRoute';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { auth, db } from './services/firebase';
import { loginSuccess, logout } from './authentication/authSlice';
import { doc, getDoc, setDoc, onSnapshot, serverTimestamp } from 'firebase/firestore';
// UAParser loaded dynamically
import axios from 'axios';

const RootRedirect = () => {
  const { user } = useSelector((state) => state.auth);
  const isSupport = user?.email?.toLowerCase() === 'santhosh.pdkvcet@gmail.com' || user?.role === 'support';
  return isSupport ? <Navigate to="/disputes" replace /> : <Navigate to="/dashboard" replace />;
};

function App() {
  const dispatch = useDispatch();
  const sessionUnsubscribeRef = useRef(null);
  const [isInitializing, setIsInitializing] = useState(true);

  useEffect(() => {
    // Function to manage session tracking
    const trackSession = async (user) => {
      try {
        // 1. Get or Create Session ID
        let sessionId;
        try {
          sessionId = localStorage.getItem('device_session_id');
        } catch (e) {
          console.log("LS Access Error");
        }

        if (!sessionId) {
          sessionId = Date.now().toString(36) + Math.random().toString(36).substr(2);
          try {
            localStorage.setItem('device_session_id', sessionId);
          } catch (e) { /* ignore */ }
        }

        // 2. Get Device & IP Info
        let deviceName = 'Unknown Device';
        try {
          // Dynamic import to avoid bundle crash
          const module = await import('ua-parser-js');
          const UAParser = module.UAParser || module.default;
          if (UAParser) {
            const parser = new UAParser();
            const result = parser.getResult();
            const browser = result?.browser?.name || 'Unknown Browser';
            const os = result?.os?.name || 'Unknown OS';
            deviceName = `${browser} on ${os}`;
          }
        } catch (err) {
          console.log("UA Parser info unavailable, using fallback", err);
          // Fallback for text if parser fails
          if (navigator && navigator.userAgent) {
            if (navigator.userAgent.includes('Mobile')) deviceName = 'Mobile Device';
            else deviceName = 'Desktop Device';
          }
        }

        let ip = 'Unknown';
        try {
          const ipRes = await axios.get('https://api.ipify.org?format=json', { timeout: 2500 });
          ip = ipRes.data.ip;
        } catch (e) {
          // IP fetch failed or timed out, continue without it
        }

        const sessionRef = doc(db, 'users', user.uid, 'active_sessions', sessionId);

        // 3. Write Session to Firestore
        await setDoc(sessionRef, {
          device: deviceName,
          ip: ip,
          last_active: serverTimestamp(),
          status: 'Active',
          ua: navigator.userAgent
        }, { merge: true });

        // 4. Listen for Session Revocation
        if (sessionUnsubscribeRef.current) sessionUnsubscribeRef.current();

        sessionUnsubscribeRef.current = onSnapshot(sessionRef, (docSnap) => {
          if (!docSnap.exists()) {
            // Session deleted (revoked) from server side
            signOut(auth);
            dispatch(logout());
            localStorage.removeItem('token');
          }
        });

      } catch (error) {
        console.error("Session tracking error:", error);
      }
    };

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        // Initialize Session Tracking
        trackSession(user);

        try {
          const token = await user.getIdToken();
          // Fetch additional user details from Firestore
          const docRef = doc(db, "users", user.uid);
          const docSnap = await getDoc(docRef);

          let role = 'universal_user';
          let displayName = user.displayName || 'User';

          if (docSnap.exists()) {
            const data = docSnap.data();
            role = data.role_type || 'universal_user';
            // Prefer full_name from DB, then auth profile, then default
            displayName = data.full_name || user.displayName || 'User';
          }

          dispatch(loginSuccess({
            user: { ...user, uid: user.uid, email: user.email, role, displayName },
            token
          }));
        } catch (error) {
          console.error("Error fetching user data:", error);
        } finally {
          setIsInitializing(false);
        }
      } else {
        if (sessionUnsubscribeRef.current) sessionUnsubscribeRef.current();
        dispatch(logout());
        setIsInitializing(false);
      }
    });

    return () => {
      unsubscribe();
      if (sessionUnsubscribeRef.current) sessionUnsubscribeRef.current();
    };
  }, [dispatch]);

  if (isInitializing) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-slate-500 font-medium animate-pulse">Loading Application...</div>
      </div>
    );
  }

  return (
    <Router>
      <Routes>
        <Route path="/login" element={<AuthPage />} />

        {/* Protected Routes */}
        <Route element={<PrivateRoute />}>
          <Route element={<MainLayout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/" element={<RootRedirect />} />

            {/* Placeholders for other routes */}
            <Route path="/contracts" element={<ContractsPage />} />
            <Route path="/funds" element={<FundsPage />} />
            <Route path="/milestones" element={<MilestonesPage />} />
            <Route path="/disputes" element={<DisputesPage />} />
            <Route path="/compliance" element={<CompliancePage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
}

export default App;
