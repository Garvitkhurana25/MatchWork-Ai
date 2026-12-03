import { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { LayoutDashboard, Search, FileText, User, LogOut, Menu, X } from 'lucide-react';
import { logout } from '../../store/slices/authSlice';
import api from '../../store/api';
import { getStoredUser, mediaUrl, PROFILE_UPDATED_EVENT } from './helpers';

const NAV_ITEMS = [
  { to: '/freelancer-dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/freelancer-projects', label: 'Find projects', icon: Search },
  { to: '/freelancer-applications', label: 'My applications', icon: FileText },
  { to: '/freelancer-profile', label: 'Profile & resume', icon: User },
];

function NavItems({ onNavigate }) {
  return (
    <nav className="flex flex-col gap-1">
      {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
              isActive
                ? 'bg-blue-600 text-white'
                : 'text-gray-300 hover:bg-white/5 hover:text-white'
            }`
          }
        >
          <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}

export default function FreelancerLayout({ title, subtitle, actions, children }) {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const reduxUser = useSelector((state) => state.auth.user);
  const user = reduxUser || getStoredUser();
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileSummary, setProfileSummary] = useState(null);

  // Load the photo and display name for the sidebar, and refresh them when the profile page saves
  useEffect(() => {
    let cancelled = false;
    api
      .get('/auth/profile/')
      .then((response) => {
        if (!cancelled) setProfileSummary(response.data);
      })
      .catch(() => {});
    const handleUpdate = (event) => setProfileSummary(event.detail);
    window.addEventListener(PROFILE_UPDATED_EVENT, handleUpdate);
    return () => {
      cancelled = true;
      window.removeEventListener(PROFILE_UPDATED_EVENT, handleUpdate);
    };
  }, []);

  const displayName = profileSummary?.display_name || user?.username || 'Freelancer';
  const photo = mediaUrl(profileSummary?.profile_photo);
  const initial = displayName.charAt(0).toUpperCase();

  const handleLogout = () => {
    const confirmLogout = window.confirm('Are you sure you want to logout?');
    if (confirmLogout) {
      dispatch(logout());
      navigate('/login', { replace: true });
    }
  };

  const accountBlock = (
    <div className="border-t border-white/10 pt-4 space-y-3">
      <div className="flex items-center gap-3 px-1">
        {photo ? (
          <img src={photo} alt="" className="w-9 h-9 rounded-full object-cover shrink-0" />
        ) : (
          <span className="w-9 h-9 rounded-full bg-blue-500/20 text-blue-300 flex items-center justify-center font-bold text-sm shrink-0">
            {initial}
          </span>
        )}
        <div className="min-w-0">
          <p className="text-sm font-semibold text-white truncate">{displayName}</p>
          <p className="text-xs text-gray-400 truncate">{user?.email || 'Freelancer account'}</p>
        </div>
      </div>
      <button
        onClick={handleLogout}
        className="w-full flex items-center justify-center gap-2 py-2.5 bg-red-600 hover:bg-red-700 text-white text-sm font-bold rounded-lg transition cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-red-300"
      >
        <LogOut className="w-4 h-4" aria-hidden="true" />
        Logout
      </button>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f4f5f7] text-gray-900 font-sans antialiased lg:flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 bg-[#1f2229] text-white flex-col justify-between p-5 sticky top-0 h-screen">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-blue-400 px-1">MatchWork-AI</h2>
          <p className="text-xs text-gray-400 px-1 mt-1 mb-8">Freelancer portal</p>
          <NavItems />
        </div>
        {accountBlock}
      </aside>

      {/* Mobile top bar */}
      <header className="lg:hidden bg-[#1f2229] text-white px-4 py-3 flex items-center justify-between sticky top-0 z-30 shadow-md">
        <span className="text-lg font-bold tracking-tight text-blue-400">MatchWork-AI</span>
        <button
          onClick={() => setMenuOpen(true)}
          className="p-2 rounded-lg hover:bg-white/10 cursor-pointer"
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>
      </header>

      {/* Mobile drawer */}
      {menuOpen && (
        <div className="lg:hidden fixed inset-0 z-40">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMenuOpen(false)} />
          <aside className="absolute left-0 top-0 h-full w-72 max-w-[85%] bg-[#1f2229] text-white p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-8">
                <span className="text-lg font-bold text-blue-400">MatchWork-AI</span>
                <button
                  onClick={() => setMenuOpen(false)}
                  className="p-2 rounded-lg hover:bg-white/10 cursor-pointer"
                  aria-label="Close menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <NavItems onNavigate={() => setMenuOpen(false)} />
            </div>
            {accountBlock}
          </aside>
        </div>
      )}

      {/* Page content */}
      <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-10 py-6 lg:py-8">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-8">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">{title}</h1>
              {subtitle && <p className="text-gray-500 mt-1.5">{subtitle}</p>}
            </div>
            {actions}
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
