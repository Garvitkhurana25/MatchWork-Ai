import React, { useState } from 'react';
// import './App.css'; // Agar tailwind ya custom CSS use kar rahe hain
import { useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { setCredentials } from '../store/slices/authSlice';

export default function AuthPage() {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [isLogin, setIsLogin] = useState(true); // Toggle between Login and Signup
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    role: 'freelancer', // Default role selection
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const endpoint = isLogin
      ? 'http://127.0.0.1:8000/api/v1/auth/login/'
      : 'http://127.0.0.1:8000/api/v1/auth/register/';

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || Object.values(data)[0] || 'Something went wrong');
      }

      if (isLogin) {
        setSuccess('Login successful! Redirecting...');
        const token = data.token || data.access;
        const user = data.user || {};
        const role = String(user.role || data.role || '').toLowerCase();
        localStorage.setItem('access_token', token);
        localStorage.setItem('role', role);
        localStorage.setItem('matchwork_token', token);
        localStorage.setItem('matchwork_user', JSON.stringify(user));
        if (data.refresh) {
          localStorage.setItem('matchwork_refresh', data.refresh);
        }
        dispatch(setCredentials({ token, user }));
        navigate(`/${role}-dashboard`, { replace: true });
      } else {
        setSuccess('Account created successfully! Please login.');
        setIsLogin(true);
      }
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        {/* App Logo / Title */}
        <h1 style={styles.logo}>MatchWork-AI</h1>
        <p style={styles.subtitle}>
          {isLogin ? 'Sign in to see projects & bids' : 'Create an account to get started'}
        </p>

        {error && <p style={styles.error}>{error}</p>}
        {success && <p style={styles.success}>{success}</p>}

        <form onSubmit={handleSubmit} style={styles.form}>
          {!isLogin && (
            <input
              type="text"
              name="username"
              placeholder="Username"
              value={formData.username}
              onChange={handleChange}
              required
              style={styles.input}
            />
          )}

          <input
            type="email"
            name="email"
            placeholder="Email address"
            value={formData.email}
            onChange={handleChange}
            required
            style={styles.input}
          />

          <input
            type="password"
            name="password"
            placeholder="Password"
            value={formData.password}
            onChange={handleChange}
            required
            style={styles.input}
          />

          {/* Role Selection for Signup */}
          {!isLogin && (
            <div style={styles.roleContainer}>
              <label style={styles.roleLabel}>I want to join as a:</label>
              <div style={styles.radioGroup}>
                <label style={styles.radioLabel}>
                  <input
                    type="radio"
                    name="role"
                    value="freelancer"
                    checked={formData.role === 'freelancer'}
                    onChange={handleChange}
                  />
                  Freelancer
                </label>
                <label style={styles.radioLabel}>
                  <input
                    type="radio"
                    name="role"
                    value="client"
                    checked={formData.role === 'client'}
                    onChange={handleChange}
                  />
                  Client
                </label>
              </div>
            </div>
          )}

          <button type="submit" style={styles.button}>
            {isLogin ? 'Log In' : 'Sign Up'}
          </button>
        </form>

        {/* Toggle between Login and Signup */}
        <div style={styles.switchBox}>
          <p style={styles.switchText}>
            {isLogin ? "Don't have an account? " : "Have an account? "}
            <span
              style={styles.link}
              onClick={() => {
                setIsLogin(!isLogin);
                setError('');
                setSuccess('');
              }}
            >
              {isLogin ? 'Sign up' : 'Log in'}
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}

// Minimalist Instagram-like CSS Styles
const styles = {
  container: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    height: '100vh',
    backgroundColor: '#fafafa',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
  },
  card: {
    width: '350px',
    padding: '40px 30px',
    backgroundColor: '#fff',
    border: '1px solid #dbdbdb',
    borderRadius: '8px',
    boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
    textAlign: 'center',
  },
  logo: {
    fontSize: '28px',
    fontWeight: '700',
    marginBottom: '8px',
    letterSpacing: '-0.5px',
    color: '#262626',
  },
  subtitle: {
    fontSize: '14px',
    color: '#8e8e8e',
    marginBottom: '24px',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  input: {
    width: '100%',
    padding: '10px 12px',
    backgroundColor: '#fafafa',
    border: '1px solid #dbdbdb',
    borderRadius: '4px',
    fontSize: '14px',
    outline: 'none',
    boxSizing: 'border-box',
    color: '#111827', // <-- Add this line to force dark text
  },
  roleContainer: {
    textAlign: 'left',
    marginTop: '6px',
  },
  roleLabel: {
    fontSize: '13px',
    color: '#555',
    marginBottom: '6px',
    display: 'block',
    fontWeight: '600',
  },
  radioGroup: {
    display: 'flex',
    gap: '20px',
    fontSize: '14px',
    color: '#262626',
  },
  radioLabel: {
    display: 'flex',
    alignItem: 'center',
    gap: '6px',
    cursor: 'pointer',
  },
  button: {
    marginTop: '10px',
    width: '100%',
    padding: '10px',
    backgroundColor: '#0095f6',
    color: '#fff',
    border: 'none',
    borderRadius: '4px',
    fontWeight: '600',
    fontSize: '14px',
    cursor: 'pointer',
  },
  switchBox: {
    marginTop: '20px',
    borderTop: '1px solid #dbdbdb',
    paddingTop: '15px',
  },
  switchText: {
    fontSize: '14px',
    color: '#262626',
  },
  link: {
    color: '#0095f6',
    fontWeight: '600',
    cursor: 'pointer',
  },
  error: {
    color: '#ed4956',
    fontSize: '13px',
    marginBottom: '10px',
  },
  success: {
    color: '#0095f6',
    fontSize: '13px',
    marginBottom: '10px',
  },
};