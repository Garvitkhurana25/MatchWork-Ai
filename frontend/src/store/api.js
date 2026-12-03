import axios from 'axios';

const API_BASE_URL = 'http://127.0.0.1:8000/api/v1';

const api = axios.create({
  // Use the absolute URL so it points to Django (port 8000) instead of Vite (port 5173)
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

function getAccessToken() {
  // Older logins stored the token only as "access_token", so read both keys
  const token = localStorage.getItem('matchwork_token') || localStorage.getItem('access_token');
  return token && token !== 'undefined' ? token : null;
}

function clearSession() {
  ['matchwork_token', 'matchwork_refresh', 'matchwork_user', 'access_token', 'refresh_token', 'role'].forEach((key) =>
    localStorage.removeItem(key)
  );
}

function redirectToLogin() {
  if (!window.location.pathname.includes('/login') && !window.location.pathname.includes('/register')) {
    window.location.href = '/login';
  }
}

// Request interceptor: attach auth token from localStorage
api.interceptors.request.use(
  (config) => {
    const token = getAccessToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// When the access token expires, get a new one with the refresh token once,
// then repeat the original request. Requests that fail at the same time wait for that single refresh.
let refreshPromise = null;

async function refreshAccessToken() {
  const refresh = localStorage.getItem('matchwork_refresh');
  if (!refresh) throw new Error('No refresh token');
  const response = await axios.post(`${API_BASE_URL}/auth/token/refresh/`, { refresh });
  const newToken = response.data.access;
  localStorage.setItem('matchwork_token', newToken);
  localStorage.setItem('access_token', newToken);
  if (response.data.refresh) localStorage.setItem('matchwork_refresh', response.data.refresh);
  return newToken;
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    const isAuthCall = original?.url?.includes('/auth/login') || original?.url?.includes('/auth/token/refresh');

    if (error.response?.status === 401 && original && !original._retried && !isAuthCall) {
      original._retried = true;
      try {
        refreshPromise = refreshPromise || refreshAccessToken();
        const newToken = await refreshPromise;
        original.headers.Authorization = `Bearer ${newToken}`;
        return api(original);
      } catch {
        clearSession();
        redirectToLogin();
      } finally {
        refreshPromise = null;
      }
    } else if (error.response?.status === 401 && !isAuthCall) {
      clearSession();
      redirectToLogin();
    }
    return Promise.reject(error);
  }
);

export default api;
