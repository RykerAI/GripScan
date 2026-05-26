import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './hooks/useAuth';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import ScanPage from './pages/ScanPage';
import ScanResultPage from './pages/ScanResultPage';
import ScansListPage from './pages/ScansListPage';
import ProductionsPage from './pages/ProductionsPage';
import EquipmentPage from './pages/EquipmentPage';
import LiveScanPage from './pages/LiveScanPage';
import LyricDecoderPage from './pages/LyricDecoderPage';
import LyricAnalysisPage from './pages/LyricAnalysisPage';
import { User } from './types';

function App() {
  const { user, loading, login, register, logout } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-grip-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-400">Loading GripScan...</p>
        </div>
      </div>
    );
  }

  // Public routes — accessible without authentication
  const publicPath = window.location.pathname;
  if (publicPath.startsWith('/lyrics')) {
    return (
      <Routes>
        <Route path="/lyrics" element={<LyricDecoderPage />} />
        <Route path="/lyrics/analysis" element={<LyricAnalysisPage />} />
        <Route path="*" element={<Navigate to="/lyrics" replace />} />
      </Routes>
    );
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage onLogin={login} />} />
        <Route path="/register" element={<RegisterPage onRegister={register} />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <Layout user={user} onLogout={logout}>
      <Routes>
        <Route path="/" element={<DashboardPage user={user} />} />
        <Route path="/scan" element={<ScanPage user={user} />} />
        <Route path="/live" element={<LiveScanPage user={user} />} />
        <Route path="/scans" element={<ScansListPage />} />
        <Route path="/scans/:id" element={<ScanResultPage user={user} />} />
        <Route path="/productions" element={<ProductionsPage user={user} />} />
        <Route path="/equipment" element={<EquipmentPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}

export default App;
