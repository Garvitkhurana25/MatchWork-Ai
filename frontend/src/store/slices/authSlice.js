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
      const { token, user } = response.data;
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
      const { token, user } = response.data;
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

const initialState = {
  user: storedUser ? JSON.parse(storedUser) : null,
  token: storedToken || null,
  isAuthenticated: !!storedToken && !!storedUser,
  loading: false,
  error: null,
  roleSelected: 'FREELANCER', // Default role for registration form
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
    logout: (state) => {
      state.user = null;
      state.token = null;
      state.isAuthenticated = false;
      localStorage.removeItem('matchwork_token');
      localStorage.removeItem('matchwork_user');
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

export const { setRoleSelected, logout, clearError } = authSlice.actions;
export default authSlice.reducer;