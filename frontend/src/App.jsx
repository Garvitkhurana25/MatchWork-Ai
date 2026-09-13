import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import AuthPage from './pages/AuthPage'; // Changed to lowercase 'pages'
import FreelancerDashboard from "./pages/Freelancer/FreelancerDashboard"; // Changed to lowercase 'pages'
import ClientDashboard from "./pages/Client/Clientdashboard"; // Changed to lowercase 'pages'
import ProtectedRoute from './components/ProtectedRoute';

export default function App() {
  return (
    <Router>
      <Routes>
        {/* Public Login/Signup Route */}
        <Route path="/" element={<AuthPage />} />

        {/* Protected Freelancer Route */}
        <Route 
          path="/freelancer-dashboard" 
          element={
            <ProtectedRoute allowedRole="freelancer">
              <FreelancerDashboard />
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
      </Routes>
    </Router>
  );
}