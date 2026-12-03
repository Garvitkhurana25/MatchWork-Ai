import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../api';

// ──────────────────────────────────────────────────────────────
// Async Thunks
// ──────────────────────────────────────────────────────────────

export const registerUser = createAsyncThunk(
  'auth/register',
  async (payload, { rejectWithValue }) => {
    try {
      const response = await api.post('/auth/register/', payload);
      
      // Safely extract the token whether Django SimpleJWT sends 'access' or 'token'
      const token = response.data.access || response.data.token;
      const user = response.data.user;
      
      localStorage.setItem('matchwork_token', token);
      localStorage.setItem('matchwork_user', JSON.stringify(user));
      
      return { token, user };
    } catch (err) {
      return rejectWithValue(err.response?.data || { detail: err.message });
    }
  }
);

export const loginUser = createAsyncThunk(
  'auth/login',
  async (payload, { rejectWithValue }) => {
    try {
      const response = await api.post('/auth/login/', payload);
      
      // Safely extract the token whether Django SimpleJWT sends 'access' or 'token'
      const token = response.data.access || response.data.token;
      const user = response.data.user;
      
      localStorage.setItem('matchwork_token', token);
      localStorage.setItem('matchwork_user', JSON.stringify(user));
      
      return { token, user };
    } catch (err) {
      return rejectWithValue(err.response?.data || { detail: err.message });
    }
  }
);

export const fetchCurrentUser = createAsyncThunk(
  'auth/me',
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get('/auth/me/');
      return response.data;
    } catch (err) {
      localStorage.removeItem('matchwork_token');
      localStorage.removeItem('matchwork_user');
      return rejectWithValue(err.response?.data);
    }
  }
);

// ──────────────────────────────────────────────────────────────
// Initial State
// ──────────────────────────────────────────────────────────────

const storedUser = localStorage.getItem('matchwork_user');
const storedToken = localStorage.getItem('matchwork_token');

// Safeguard against the literal string "undefined" being saved in local storage
const isValidToken = storedToken && storedToken !== 'undefined';
const isValidUser = storedUser && storedUser !== 'undefined';

const initialState = {
  user: isValidUser ? JSON.parse(storedUser) : null,
  token: isValidToken ? storedToken : null,
  isAuthenticated: isValidToken && isValidUser,
  loading: false,
  error: null,
  roleSelected: 'FREELANCER',
};

// ──────────────────────────────────────────────────────────────
// Slice
// ──────────────────────────────────────────────────────────────

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setRoleSelected: (state, action) => {
      state.roleSelected = action.payload;
    },
    setCredentials: (state, action) => {
      state.user = action.payload.user;
      state.token = action.payload.token;
      state.isAuthenticated = true;
    },
    logout: (state) => {
      state.user = null;
      state.token = null;
      state.isAuthenticated = false;
      localStorage.removeItem('matchwork_token');
      localStorage.removeItem('matchwork_refresh');
      localStorage.removeItem('matchwork_user');
      localStorage.removeItem('access_token');
      localStorage.removeItem('role');
    },
    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // Register
      .addCase(registerUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(registerUser.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload.user;
        state.token = action.payload.token;
        state.isAuthenticated = true;
      })
      .addCase(registerUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.detail || 'Registration failed';
      })
      // Login
      .addCase(loginUser.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload.user;
        state.token = action.payload.token;
        state.isAuthenticated = true;
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.detail || 'Login failed';
      })
      // Fetch current user
      .addCase(fetchCurrentUser.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchCurrentUser.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload;
        state.isAuthenticated = true;
      })
      .addCase(fetchCurrentUser.rejected, (state) => {
        state.loading = false;
        state.user = null;
        state.token = null;
        state.isAuthenticated = false;
      });
  },
});

export const { setRoleSelected, setCredentials, logout, clearError } = authSlice.actions;
export default authSlice.reducer;