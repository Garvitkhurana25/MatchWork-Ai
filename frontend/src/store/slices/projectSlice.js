import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../store/api'; // Adjust this path if your api.js is elsewhere

export const fetchProjects = createAsyncThunk(
  'projects/fetchAll',
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get('/projects/');
      return response.data;
    } catch (err) {
      return rejectWithValue(err.response?.data || { detail: 'Failed to fetch projects' });
    }
  }
);

const projectSlice = createSlice({
  name: 'projects',
  initialState: {
    items: [],
    loading: false,
    error: null,
  },
  reducers: {
    clearProjectError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchProjects.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchProjects.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload;
      })
      .addCase(fetchProjects.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload?.detail || 'Failed to load projects';
      });
  },
});

export const { clearProjectError } = projectSlice.actions;
export default projectSlice.reducer;