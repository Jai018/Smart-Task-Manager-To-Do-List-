import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { loginUser } from '../store/slices/authSlice';
import { authApi } from '../api/authApi';
import toast from 'react-hot-toast';

export default function LoginPage() {
  const dispatch   = useDispatch();
  const navigate   = useNavigate();
  const location   = useLocation();
  const { loading, error } = useSelector(s => s.auth);
  const [showPw, setShowPw] = useState(false);

  const from = location.state?.from?.pathname || '/dashboard';

  const { register, handleSubmit, setValue, formState: { errors } } = useForm();

  const onSubmit = async (data) => {
    const result = await dispatch(loginUser(data));
    if (loginUser.fulfilled.match(result)) {
      const isDemo = result.payload?._isDemo;
      toast.success(isDemo
        ? '👋 Logged in (Demo Mode) — explore the app!'
        : 'Welcome back! 🎉'
      );
      navigate(from, { replace: true });
    }
  };

  // One-click demo fill
  const fillDemo = () => {
    setValue('email',    'john@example.com');
    setValue('password', 'Admin@1234');
    toast('Demo credentials filled! Click Sign In ✨', { icon: '💡', duration: 3000 });
  };

  const handleGoogleLogin = async () => {
    try {
      const res = await authApi.googleOAuth();
      window.location.href = res.data.auth_url;
    } catch {
      toast.error('Google login unavailable (backend offline)');
    }
  };

  return (
    <div className="auth-page">
      {/* Decorative orbs */}
      <div className="auth-bg-orb auth-bg-orb-1" />
      <div className="auth-bg-orb auth-bg-orb-2" />

      <div className="auth-card">

        {/* Logo */}
        <div className="auth-logo">
          <div style={{
            background: 'var(--gradient-primary)',
            borderRadius: 'var(--radius-lg)',
            width: 56, height: 56,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '1.75rem',
            margin: '0 auto 0.75rem',
            boxShadow: '0 8px 24px rgba(99,102,241,0.4)',
          }}>⚡</div>
          <h1 className="auth-title">Welcome Back</h1>
          <p className="auth-subtitle">Sign in to your SmartTask account</p>
        </div>

        {/* Error Banner */}
        {error && (
          <div style={{
            background: 'rgba(239,68,68,0.1)',
            border: '1px solid rgba(239,68,68,0.3)',
            borderRadius: 'var(--radius-md)',
            padding: '0.75rem 1rem',
            marginBottom: '1rem',
            color: '#fca5a5',
            fontSize: '0.875rem',
            lineHeight: 1.5,
          }}>
            ⚠️ {error}
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">

          {/* Email */}
          <div className="form-group">
            <label className="form-label">Email Address</label>
            <input
              id="login-email"
              type="email"
              className={`form-input ${errors.email ? 'input-error' : ''}`}
              placeholder="you@example.com"
              autoComplete="email"
              {...register('email', {
                required: 'Email is required',
                pattern: { value: /\S+@\S+\.\S+/, message: 'Enter a valid email' },
              })}
            />
            {errors.email && <span className="form-error">⚠ {errors.email.message}</span>}
          </div>

          {/* Password */}
          <div className="form-group">
            <label className="form-label">Password</label>
            <div style={{ position: 'relative' }}>
              <input
                id="login-password"
                type={showPw ? 'text' : 'password'}
                className={`form-input ${errors.password ? 'input-error' : ''}`}
                placeholder="••••••••"
                autoComplete="current-password"
                style={{ paddingRight: '3rem' }}
                {...register('password', { required: 'Password is required' })}
              />
              <button
                type="button"
                onClick={() => setShowPw(v => !v)}
                style={{
                  position: 'absolute', right: '0.75rem', top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none', border: 'none', cursor: 'pointer',
                  color: 'var(--text-muted)', fontSize: '1.1rem', lineHeight: 1,
                }}
                tabIndex={-1}
                aria-label="Toggle password visibility"
              >
                {showPw ? '🙈' : '👁️'}
              </button>
            </div>
            {errors.password && <span className="form-error">⚠ {errors.password.message}</span>}
          </div>

          <div style={{ textAlign: 'right', marginTop: '-0.5rem' }}>
            <Link to="/forgot-password" style={{ fontSize: '0.8125rem', color: 'var(--primary-400)' }}>
              Forgot password?
            </Link>
          </div>

          {/* Submit */}
          <button
            id="login-submit"
            type="submit"
            className="btn btn-primary w-full btn-lg"
            disabled={loading}
            style={{ justifyContent: 'center' }}
          >
            {loading
              ? <><div className="spinner" style={{ width: 18, height: 18, borderWidth: 2 }} /> Signing in…</>
              : '🔑 Sign In'
            }
          </button>
        </form>

        {/* Demo Quick-Fill */}
        <button
          id="demo-fill-btn"
          type="button"
          onClick={fillDemo}
          style={{
            width: '100%',
            marginTop: '0.75rem',
            padding: '0.75rem',
            background: 'rgba(99,102,241,0.08)',
            border: '1px dashed rgba(99,102,241,0.4)',
            borderRadius: 'var(--radius-md)',
            color: 'var(--primary-300)',
            cursor: 'pointer',
            fontSize: '0.875rem',
            fontWeight: 600,
            transition: 'all 0.2s',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.5rem',
          }}
          onMouseEnter={e => e.target.style.background = 'rgba(99,102,241,0.15)'}
          onMouseLeave={e => e.target.style.background = 'rgba(99,102,241,0.08)'}
        >
          ⚡ Fill Demo Credentials
        </button>

        {/* Sample credentials box */}
        <div style={{
          marginTop: '1rem',
          background: 'var(--bg-secondary)',
          border: '1px solid var(--border-default)',
          borderRadius: 'var(--radius-md)',
          padding: '0.75rem 1rem',
          fontSize: '0.8125rem',
        }}>
          <div style={{ fontWeight: 700, marginBottom: '0.4rem', color: 'var(--text-secondary)' }}>
            📋 Demo Credentials:
          </div>
          <div style={{ color: 'var(--text-muted)', lineHeight: 1.8 }}>
            Email: <strong style={{ color: 'var(--text-primary)' }}>john@example.com</strong><br />
            Password: <strong style={{ color: 'var(--text-primary)' }}>Admin@1234</strong>
          </div>
          <div style={{ marginTop: '0.4rem', color: 'var(--text-muted)', fontSize: '0.75rem' }}>
            ℹ️ First register with these credentials on the Sign Up page, then log in here.
          </div>
        </div>

        {/* Divider */}
        <div className="auth-divider">
          <span>or continue with</span>
        </div>

        {/* Google OAuth */}
        <button
          id="google-login"
          onClick={handleGoogleLogin}
          className="btn btn-secondary w-full"
          style={{ justifyContent: 'center', gap: '0.75rem', padding: '0.75rem' }}
        >
          <svg width="18" height="18" viewBox="0 0 18 18">
            <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.875 2.684-6.615z"/>
            <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.258c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332C2.438 15.983 5.482 18 9 18z"/>
            <path fill="#FBBC05" d="M3.964 10.707c-.18-.54-.282-1.117-.282-1.707s.102-1.167.282-1.707V4.961H.957C.347 6.175 0 7.55 0 9s.348 2.825.957 4.039l3.007-2.332z"/>
            <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0 5.482 0 2.438 2.017.957 4.961L3.964 7.293C4.672 5.163 6.656 3.58 9 3.58z"/>
          </svg>
          Continue with Google
        </button>

        <p style={{ textAlign: 'center', marginTop: '1.5rem', color: 'var(--text-muted)', fontSize: '0.875rem' }}>
          Don't have an account?{' '}
          <Link to="/register" style={{ color: 'var(--primary-400)', fontWeight: 600 }}>Sign up free →</Link>
        </p>
      </div>
    </div>
  );
}
