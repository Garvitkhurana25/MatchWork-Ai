import React from 'react';
import { useNavigate } from 'react-router-dom';

export default function ClientDashboard() {
  const navigate = useNavigate();

  const handleLogout = () => {
    const confirmLogout = window.confirm("Are you sure you want to logout?");
    if (confirmLogout) {
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      localStorage.removeItem('role');
      navigate('/', { replace: true });
    }
  };

  const activeProjects = [
    { id: 101, title: 'Build E-commerce Backend', candidates: 5, topMatch: '96%', tech: ['Django', 'Python', 'PostgreSQL'] },
    { id: 102, title: 'Design Landing Page', candidates: 2, topMatch: '82%', tech: ['React', 'Tailwind', 'Figma'] },
  ];

  return (
    <div className="min-h-screen bg-[#f4f5f7] text-gray-900 font-sans antialiased">
      
      {/* Top Header Bar */}
      <header className="bg-[#1f2229] text-white px-6 lg:px-10 py-4 flex justify-between items-center shadow-md">
        <div className="flex items-center space-x-8">
          <h1 className="text-xl font-bold tracking-tight text-blue-400">
            MatchWork-AI <span className="text-xs text-gray-400 font-normal ml-2">| Client Portal</span>
          </h1>
          <nav className="hidden md:flex space-x-6 text-sm font-medium text-gray-300">
            <a href="#" className="hover:text-blue-400 transition">Dashboard</a>
            <a href="#" className="hover:text-blue-400 transition">My Postings</a>
            <a href="#" className="hover:text-blue-400 transition">Candidates</a>
          </nav>
        </div>

        <div className="flex items-center space-x-6">
          <div className="text-right hidden sm:block">
            <span className="block text-xs text-gray-400">Client Account</span>
            <span className="text-sm font-semibold text-green-400">Verified Partner</span>
          </div>
          <button 
            onClick={handleLogout}
            className="bg-red-600 hover:bg-red-700 text-white text-xs font-bold px-4 py-2 rounded-lg transition shadow-sm cursor-pointer"
          >
            Logout
          </button>
        </div>
      </header>

      {/* Sub-Navigation Tabs Bar */}
      <div className="bg-white border-b border-gray-200 px-6 lg:px-10 py-3 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 shadow-sm">
        <div className="flex space-x-8 text-sm font-medium">
          <button className="text-blue-600 border-b-2 border-blue-600 pb-3 -mb-3 font-semibold">Overview</button>
          <button className="text-gray-600 hover:text-blue-600 pb-3 -mb-3 transition">Active Projects</button>
          <button className="text-gray-600 hover:text-blue-600 pb-3 -mb-3 transition">AI Matches</button>
          <button className="text-gray-600 hover:text-blue-600 pb-3 -mb-3 transition">Billing</button>
        </div>
        <button className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2 rounded-lg shadow-sm transition cursor-pointer">
          + Post New Project
        </button>
      </div>

      {/* Main Two-Column Content Layout */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          
          {/* Left Column - Metrics & Projects Feed (2 Spans) */}
          <div className="lg:col-span-2 space-y-6">
            
            {/* Quick Metrics Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
                <h3 className="text-gray-500 text-xs font-semibold uppercase tracking-wider">Active Projects</h3>
                <p className="text-3xl font-extrabold text-gray-900 mt-2">2</p>
              </div>
              <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
                <h3 className="text-gray-500 text-xs font-semibold uppercase tracking-wider">Total Candidates</h3>
                <p className="text-3xl font-extrabold text-gray-900 mt-2">7</p>
              </div>
            </div>

            {/* Posted Projects List */}
            <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm space-y-6">
              <h3 className="font-bold text-lg text-gray-900 border-b border-gray-100 pb-4">Your Posted Projects</h3>
              
              <div className="space-y-4">
                {activeProjects.map((project) => (
                  <div 
                    key={project.id} 
                    className="bg-gray-50 border border-gray-200/80 rounded-xl p-5 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 hover:border-blue-300 transition"
                  >
                    <div className="space-y-2">
                      <h4 className="font-bold text-gray-900 text-base">{project.title}</h4>
                      <p className="text-xs text-gray-500 font-medium">{project.candidates} candidates applied</p>
                      <div className="flex flex-wrap gap-2 pt-1">
                        {project.tech.map((t, idx) => (
                          <span key={idx} className="bg-white border border-gray-300 text-gray-700 text-[11px] font-medium px-2.5 py-0.5 rounded shadow-2xs">
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="w-full md:w-auto flex md:flex-col justify-between items-center md:items-end border-t md:border-t-0 pt-3 md:pt-0 border-gray-200">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-gray-400 block mb-1 md:text-right">Top AI Match</span>
                        <span className="bg-blue-50 text-blue-700 text-xs font-bold px-3 py-1 rounded-full border border-blue-100 inline-block">
                          {project.topMatch}
                        </span>
                      </div>
                      <button className="mt-3 text-xs font-semibold text-blue-600 hover:text-blue-800 hover:underline cursor-pointer">
                        Review Candidates &rarr;
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </div>

          {/* Right Sidebar Column (1 Span) */}
          <div className="space-y-6">
            
            {/* Account Status Card */}
            <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm space-y-4">
              <div className="flex justify-between items-center">
                <h4 className="font-bold text-gray-800 text-sm">Client Profile Status</h4>
                <span className="text-xs font-semibold text-green-700 bg-green-50 px-2.5 py-1 rounded-full border border-green-200">Verified</span>
              </div>
              
              <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                <div className="bg-green-600 h-full w-full rounded-full"></div>
              </div>

              <p className="text-xs text-gray-600 leading-relaxed">
                Your company profile is fully verified to post assignments and receive instant AI candidate match analyses.
              </p>

              <button className="w-full border border-blue-600 text-blue-600 hover:bg-blue-50 text-xs font-bold py-2.5 rounded-lg transition cursor-pointer">
                Edit Organization Profile
              </button>
            </div>

            {/* Escrow & Billing Card */}
            <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm flex justify-between items-center">
              <div>
                <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Escrow Balance</h4>
                <p className="text-xl font-extrabold text-gray-900 mt-1">₹0.00 INR</p>
              </div>
              <button className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2.5 rounded-lg shadow-sm transition cursor-pointer">
                Add Funds
              </button>
            </div>

          </div>

        </div>
      </main>
    </div>
  );
}