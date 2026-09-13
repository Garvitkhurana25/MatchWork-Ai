import { Navigate } from 'react-router-dom';

export default function ProtectedRoute({ children, allowedRole }) {
  // In a real app, grab this from your Redux store or Auth Context
  const token = localStorage.getItem('access_token');
  const userRole = localStorage.getItem('role'); 

  if (!token) {
    return <Navigate to="/" replace />;
  }

  if (allowedRole && userRole !== allowedRole) {
    // Redirect to their correct dashboard if they try to access the wrong one
    return <Navigate to={`/${userRole}-dashboard`} replace />;
  }

  return children;
}