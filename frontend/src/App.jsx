import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import AuthPage from './pages/AuthPage'; 
import FreelancerDashboard from "./pages/Freelancer/FreelancerDashboard"; 
import FreelancerProfile from "./pages/Freelancer/FreelancerProfile";
import BrowseProjects from "./pages/Freelancer/BrowseProjects";
import MyApplications from "./pages/Freelancer/MyApplications";
import ClientDashboard from "./pages/Client/Clientdashboard";
import ClientProjectDetail from "./pages/Client/ClientProjectDetail";
import ClientProfile from "./pages/Client/ClientProfile";
import AdminDashboard from "./pages/Admin/AdminDashboard";
import ProtectedRoute from './components/ProtectedRoute';

export default function App() {
  return (
    <Router>
      <Toaster position="top-right" />
      <Routes>
        {/* Public Login/Signup Routes */}
        <Route path="/" element={<AuthPage />} />
        
        {/* This new route catches the redirect from your logout button */}
        <Route path="/login" element={<AuthPage />} />

        {/* Protected Freelancer Route */}
        <Route 
          path="/freelancer-dashboard" 
          element={
            <ProtectedRoute allowedRole="freelancer">
              <FreelancerDashboard />
            </ProtectedRoute>
          } 
        />
        <Route 
    path="/freelancer-profile" 
    element={
    <ProtectedRoute allowedRole="freelancer">
      <FreelancerProfile />
    </ProtectedRoute>
  } 
/>

        <Route
          path="/freelancer-projects"
          element={
            <ProtectedRoute allowedRole="freelancer">
              <BrowseProjects />
            </ProtectedRoute>
          }
        />
        <Route
          path="/freelancer-applications"
          element={
            <ProtectedRoute allowedRole="freelancer">
              <MyApplications />
            </ProtectedRoute>
          }
        />

        {/* Protected Client Route */}
        <Route 
          path="/client-dashboard" 
          element={
            <ProtectedRoute allowedRole="client">
              <ClientDashboard />
            </ProtectedRoute>
          } 
        />

        <Route
          path="/client-projects/:id"
          element={
            <ProtectedRoute allowedRole="client">
              <ClientProjectDetail />
            </ProtectedRoute>
          }
        />

        <Route
          path="/client-profile"
          element={
            <ProtectedRoute allowedRole="client">
              <ClientProfile />
            </ProtectedRoute>
          }
        />

        {/* Protected Admin Route (role "admin" logs in here via /${role}-dashboard) */}
        <Route
          path="/admin-dashboard"
          element={
            <ProtectedRoute allowedRole="admin">
              <AdminDashboard />
            </ProtectedRoute>
          }
        />

        {/* Fallback route: redirects any unknown URLs back to the login page */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  );
}