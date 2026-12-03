import { NavLink, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { LogOut } from 'lucide-react';
import { logout } from '../../store/slices/authSlice';
import { getStoredUser } from '../freelancer/helpers';

export default function ClientLayout({ children, actions }) {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const user = getStoredUser();

  const handleLogout = () => {
    if (window.confirm('Are you sure you want to logout?')) {
      dispatch(logout());
      navigate('/', { replace: true });
    }
  };

  return (
    <div className="min-h-screen bg-[#f4f5f7] text-gray-900 font-sans antialiased">
      <header className="bg-[#1f2229] text-white px-4 sm:px-6 lg:px-10 py-4 flex justify-between items-center shadow-md sticky top-0 z-30">
        <div className="flex items-center gap-8 min-w-0">
          <h1 className="text-lg sm:text-xl font-bold tracking-tight text-blue-400 whitespace-nowrap">
            MatchWork-AI <span className="hidden sm:inline text-xs text-gray-400 font-normal ml-2">| Client Portal</span>
          </h1>
          <nav className="hidden md:flex gap-6 text-sm font-medium">
            <NavLink
              to="/client-dashboard"
              className={({ isActive }) => (isActive ? 'text-blue-400' : 'text-gray-300 hover:text-blue-400 transition')}
            >
              My projects
            </NavLink>
            <NavLink
              to="/client-profile"
              className={({ isActive }) => (isActive ? 'text-blue-400' : 'text-gray-300 hover:text-blue-400 transition')}
            >
              Company profile
            </NavLink>
          </nav>
        </div>
        <div className="flex items-center gap-4 sm:gap-6">
          <div className="text-right hidden sm:block">
            <span className="block text-xs text-gray-400">Client account</span>
            <span className="text-sm font-semibold text-white">{user?.username || 'Client'}</span>
          </div>
          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-bold px-4 py-2 rounded-lg transition shadow-sm cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            Logout
          </button>
        </div>
      </header>
      {actions}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">{children}</main>
    </div>
  );
}
