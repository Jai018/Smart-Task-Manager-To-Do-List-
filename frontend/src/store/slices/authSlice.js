import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { authApi } from '../../api/authApi';
import { mockLogin, mockRegister } from '../../api/mockAuth';

// ── helpers ──
function isNetworkError(err) {
  return !err.response || err.code === 'ERR_NETWORK' || err.code === 'ERR_CONNECTION_REFUSED';
}

// ── Async Thunks ──
export const loginUser = createAsyncThunk(
  'auth/login',
  async (credentials, { rejectWithValue }) => {
    try {
      const res = await authApi.login(credentials);
      const { access_token, refresh_token, user } = res.data.data;
      localStorage.setItem('access_token',  access_token);
      localStorage.setItem('refresh_token', refresh_token);
      localStorage.setItem('user', JSON.stringify(user));
      return user;
    } catch (err) {
      // ── Demo Mode fallback ──
      if (isNetworkError(err)) {
        try {
          const { user, access_token, refresh_token } = await mockLogin(credentials);
          localStorage.setItem('access_token',  access_token);
          localStorage.setItem('refresh_token', refresh_token);
          localStorage.setItem('user', JSON.stringify(user));
          localStorage.setItem('demo_mode', 'true');
          return { ...user, _isDemo: true };
        } catch (mockErr) {
          return rejectWithValue('🔴 Backend offline · ' + mockErr.message);
        }
      }
      return rejectWithValue(err.response?.data?.error || 'Login failed');
    }
  }
);

export const registerUser = createAsyncThunk(
  'auth/register',
  async (userData, { rejectWithValue }) => {
    try {
      const res = await authApi.register(userData);
      return { ...res.data, demo: false };
    } catch (err) {
      // ── Demo Mode fallback ──
      if (isNetworkError(err)) {
        try {
          const { user } = await mockRegister(userData);
          return { demo: true, user };
        } catch (mockErr) {
          return rejectWithValue('🔴 Backend offline · ' + mockErr.message);
        }
      }
      return rejectWithValue(err.response?.data?.error || 'Registration failed');
    }
  }
);

export const fetchCurrentUser = createAsyncThunk(
  'auth/fetchCurrentUser',
  async (_, { rejectWithValue }) => {
    try {
      const res = await authApi.getMe();
      const user = res.data.data.user;
      localStorage.setItem('user', JSON.stringify(user));
      return user;
    } catch (err) {
      // In demo mode, return the stored user
      if (localStorage.getItem('demo_mode') === 'true') {
        const stored = localStorage.getItem('user');
        if (stored) return JSON.parse(stored);
      }
      return rejectWithValue(err.response?.data?.error);
    }
  }
);

export const logoutUser = createAsyncThunk(
  'auth/logout',
  async () => {
    try { await authApi.logout(); } catch { /* ignore */ }
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('user');
    localStorage.removeItem('demo_mode');
  }
);

// ── Initial State ──
const storedUser = (() => {
  try { return JSON.parse(localStorage.getItem('user')); } catch { return null; }
})();

const initialState = {
  user:            storedUser,
  isAuthenticated: !!storedUser && !!localStorage.getItem('access_token'),
  isDemo:          localStorage.getItem('demo_mode') === 'true',
  loading:         false,
  error:           null,
};

// ── Slice ──
const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    clearError: (state) => { state.error = null; },
    setUser:    (state, action) => { state.user = action.payload; state.isAuthenticated = true; },
    clearAuth:  (state) => {
      state.user = null;
      state.isAuthenticated = false;
      state.isDemo = false;
      state.error  = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // Login
      .addCase(loginUser.pending,   (s) => { s.loading = true;  s.error = null; })
      .addCase(loginUser.fulfilled, (s, a) => {
        s.loading = false;
        s.user = a.payload;
        s.isAuthenticated = true;
        s.isDemo = !!a.payload?._isDemo;
      })
      .addCase(loginUser.rejected,  (s, a) => { s.loading = false; s.error = a.payload; })
      // Register
      .addCase(registerUser.pending,   (s) => { s.loading = true;  s.error = null; })
      .addCase(registerUser.fulfilled, (s, a) => {
        s.loading = false;
        s.isDemo = !!a.payload?.demo;
      })
      .addCase(registerUser.rejected,  (s, a) => { s.loading = false; s.error = a.payload; })
      // Fetch current user
      .addCase(fetchCurrentUser.fulfilled, (s, a) => { s.user = a.payload; s.isAuthenticated = true; })
      .addCase(fetchCurrentUser.rejected,  (s) => { s.user = null; s.isAuthenticated = false; })
      // Logout
      .addCase(logoutUser.fulfilled, (s) => { s.user = null; s.isAuthenticated = false; s.isDemo = false; });
  },
});

export const { clearError, setUser, clearAuth } = authSlice.actions;
export default authSlice.reducer;
