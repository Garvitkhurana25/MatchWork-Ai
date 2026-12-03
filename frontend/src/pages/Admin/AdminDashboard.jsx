import { useState } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { LogOut, ShieldCheck } from 'lucide-react';
import { logout } from '../../store/slices/authSlice';
import OverviewPanel from '../../components/admin/OverviewPanel';
import ModerationTable from '../../components/admin/ModerationTable';
import ReportsPanel from '../../components/admin/ReportsPanel';

const TABS = [
  ['overview', 'Overview'], ['users', 'Users'], ['projects', 'Jobs'],
  ['bids', 'Bids'], ['payments', 'Transactions'], ['reports', 'Reports'],
];

export default function AdminDashboard() {
  const [tab, setTab] = useState('overview');
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const signOut = () => {
    dispatch(logout());
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2 text-lg font-bold text-gray-900">
            <ShieldCheck className="text-indigo-600" /> MatchWork-AI Admin
          </div>
          <button onClick={signOut} className="inline-flex items-center gap-2 text-sm text-gray-600 hover:text-red-600">
            <LogOut size={16} /> Logout
          </button>
        </div>
        <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4">
          {TABS.map(([id, label]) => (
            <button key={id} onClick={() => setTab(id)}
              className={`whitespace-nowrap border-b-2 px-4 py-2 text-sm font-medium ${tab === id ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-800'}`}>
              {label}
            </button>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-7xl p-4">
        {tab === 'overview' && <OverviewPanel />}
        {tab === 'reports' && <ReportsPanel />}
        {!['overview', 'reports'].includes(tab) && <ModerationTable key={tab} kind={tab} />}
      </main>
    </div>
  );
}
