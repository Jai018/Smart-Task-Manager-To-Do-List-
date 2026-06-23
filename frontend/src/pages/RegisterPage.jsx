import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import { registerUser } from '../store/slices/authSlice';
import toast from 'react-hot-toast';

const PASSWORD_RULES = [
  { re: /.{8,}/,       label: 'At least 8 characters' },
  { re: /[A-Z]/,       label: 'One uppercase letter' },
  { re: /[a-z]/,       label: 'One lowercase letter' },
  { re: /\d/,          label: 'One number' },
  { re: /[!@#$%^&*]/, label: 'One special character (!@#$%^&*)' },
];

export default function RegisterPage() {
  const dispatch = useDispatch();
  const navigate  = useNavigate();
  const { loading, error } = useSelector(s => s.auth);

  const [registered, setRegistered] = useState(false);
  const [isDemo, setIsDemo]         = useState(false);
  const [showPw, setShowPw]         = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);

  const { register, handleSubmit, watch, formState: { errors } } = useForm({
    defaultValues: { name: '', email: '', password: '', confirmPassword: '' }
  });
  const password = watch('password', '');

  const onSubmit = async (data) => {
    const result = await dispatch(
      registerUser({ name: data.name, email: data.email, password: data.password })
    );

    if (registerUser.fulfilled.match(result)) {
      const wasDemo = result.payload?.demo === true;
      setIsDemo(wasDemo);
      setRegistered(true);

      if (wasDemo) {
        toast.success('Demo account created! Redirecting to login…', { duration: 3000 });
        setTimeout(() => navigate('/login'), 2500);
      } else {
        toast.success('Account created! Check your email 📧');
      }
    }
  };

  // ── Success / demo screen ──
  if (registered) {
    return (
      <div className="auth-page">
        <div className="auth-bg-orb auth-bg-orb-1" />
        <div className="auth-card" style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '3.5rem', marginBottom: '1rem' }}>
            {isDemo ? '🎉' : '📧'}
          </div>

          {isDemo ? (
            <>
              <h2 style={{ marginBottom: '0.5rem' }}>Demo Account Created!</h2>
              <div style={{
                background: 'rgba(99,102,241,0.1)',
                border: '1px solid rgba(99,102,241,0.3)',
                borderRadius: 'var(--radius-md)',
                padding: '0.875rem 1rem',
                margin: '0.75rem 0 1.25rem',
                fontSize: '0.875rem',
                color: 'var(--primary-300)',
                lineHeight: 1.6,
              }}>
                ⚡ Running in <strong>Demo Mode</strong> — your data is saved locally in the browser.<br />
                Connect the Flask backend to use real cloud storage.
              </div>
              <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem', fontSize: '0.875rem' }}>
                Redirecting you to the login page…
              </p>
              <Link to="/login" className="btn btn-primary btn-lg">🔑 Go to Login</Link>
            </>
          ) : (
            <>
              <h2 style={{ marginBottom: '0.75rem' }}>Check your email!</h2>
              <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem', fontSize: '0.9rem', lineHeight: 1.6 }}>
                We've sent a verification link to your email address.<br />
                Click the link to activate your account.
              </p>
              <Link to="/login" className="btn btn-primary">Go to Login →</Link>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="auth-page">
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
          <h1 className="auth-title">Create Account</h1>
          <p className="auth-subtitle">Start managing tasks smarter</p>
        </div>

        {/* Demo mode notice */}
        <div style={{
          background: 'rgba(99,102,241,0.08)',
          border: '1px solid rgba(99,102,241,0.25)',
          borderRadius: 'var(--radius-md)',
          padding: '0.75rem 1rem',
          marginBottom: '1rem',
          fontSize: '0.8125rem',
          color: 'var(--primary-300)',
          lineHeight: 1.5,
        }}>
          💡 <strong>Demo Mode available</strong> — if the backend is offline, your account will be saved locally so you can explore the app.
        </div>

        {/* Error banner */}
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

          {/* Name */}
          <div className="form-group">
            <label className="form-label">Full Name</label>
            <input
              id="register-name"
              type="text"
              className={`form-input ${errors.name ? 'input-error' : ''}`}
              placeholder="e.g. John Doe"
              autoComplete="name"
              {...register('name', {
                required: 'Please enter your full name',
                minLength: { value: 2, message: 'Name must be at least 2 characters' },
              })}
            />
            {errors.name && (
              <span className="form-error">⚠ {errors.name.message}</span>
            )}
          </div>

          {/* Email */}
          <div className="form-group">
            <label className="form-label">Email Address</label>
            <input
              id="register-email"
              type="email"
              className={`form-input ${errors.email ? 'input-error' : ''}`}
              placeholder="e.g. john@example.com"
              autoComplete="email"
              {...register('email', {
                required: 'Email address is required',
                pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: 'Enter a valid email address' },
              })}
            />
            {errors.email && (
              <span className="form-error">⚠ {errors.email.message}</span>
            )}
          </div>

          {/* Password */}
          <div className="form-group">
            <label className="form-label">Password</label>
            <div style={{ position: 'relative' }}>
              <input
                id="register-password"
                type={showPw ? 'text' : 'password'}
                className={`form-input ${errors.password ? 'input-error' : ''}`}
                placeholder="Create a strong password"
                autoComplete="new-password"
                style={{ paddingRight: '3rem' }}
                {...register('password', {
                  required: 'Password is required',
                  minLength: { value: 8, message: 'Password must be at least 8 characters' },
                })}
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

            {/* Strength checklist */}
            {password.length > 0 && (
              <div style={{ marginTop: '0.625rem', display: 'flex', flexDirection: 'column', gap: '0.3rem' }}>
                {PASSWORD_RULES.map((rule, i) => {
                  const ok = rule.re.test(password);
                  return (
                    <div key={i} style={{
                      display: 'flex', alignItems: 'center', gap: '0.5rem',
                      fontSize: '0.75rem',
                      color: ok ? '#34d399' : 'var(--text-muted)',
                      transition: 'color 0.2s',
                    }}>
                      <span style={{
                        width: 16, height: 16, borderRadius: '50%',
                        background: ok ? 'rgba(52,211,153,0.2)' : 'var(--bg-hover)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: '0.625rem', flexShrink: 0,
                        border: ok ? '1px solid rgba(52,211,153,0.5)' : '1px solid var(--border-default)',
                      }}>
                        {ok ? '✓' : ''}
                      </span>
                      {rule.label}
                    </div>
                  );
                })}
              </div>
            )}

            {errors.password && (
              <span className="form-error">⚠ {errors.password.message}</span>
            )}
          </div>

          {/* Confirm Password */}
          <div className="form-group">
            <label className="form-label">Confirm Password</label>
            <div style={{ position: 'relative' }}>
              <input
                id="register-confirm-password"
                type={showConfirmPw ? 'text' : 'password'}
                className={`form-input ${errors.confirmPassword ? 'input-error' : ''}`}
                placeholder="Re-enter your password"
                autoComplete="new-password"
                style={{ paddingRight: '3rem' }}
                {...register('confirmPassword', {
                  required: 'Please confirm your password',
                  validate: val => val === password || 'Passwords do not match',
                })}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPw(v => !v)}
                style={{
                  position: 'absolute', right: '0.75rem', top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none', border: 'none', cursor: 'pointer',
                  color: 'var(--text-muted)', fontSize: '1.1rem', lineHeight: 1,
                }}
                tabIndex={-1}
                aria-label="Toggle confirm password visibility"
              >
                {showConfirmPw ? '🙈' : '👁️'}
              </button>
            </div>
            {errors.confirmPassword && (
              <span className="form-error">⚠ {errors.confirmPassword.message}</span>
            )}
          </div>

          {/* Submit */}
          <button
            id="register-submit"
            type="submit"
            className="btn btn-primary w-full btn-lg"
            disabled={loading}
            style={{ marginTop: '0.25rem', justifyContent: 'center' }}
          >
            {loading
              ? <><div className="spinner" style={{ width: 18, height: 18, borderWidth: 2 }} /> Creating account…</>
              : '🚀 Create Account'
            }
          </button>
        </form>

        {/* Sample credentials hint */}
        <div style={{
          marginTop: '1rem',
          background: 'var(--bg-secondary)',
          border: '1px solid var(--border-default)',
          borderRadius: 'var(--radius-md)',
          padding: '0.75rem 1rem',
          fontSize: '0.8125rem',
          color: 'var(--text-muted)',
        }}>
          <div style={{ fontWeight: 700, marginBottom: '0.4rem', color: 'var(--text-secondary)' }}>📋 Sample Credentials to Try:</div>
          <div>Name: <strong style={{ color: 'var(--text-primary)' }}>John Doe</strong></div>
          <div>Email: <strong style={{ color: 'var(--text-primary)' }}>john@example.com</strong></div>
          <div>Password: <strong style={{ color: 'var(--text-primary)' }}>Admin@1234</strong></div>
        </div>

        <p style={{ textAlign: 'center', marginTop: '1.5rem', color: 'var(--text-muted)', fontSize: '0.875rem' }}>
          Already have an account?{' '}
          <Link to="/login" style={{ color: 'var(--primary-400)', fontWeight: 600 }}>Sign in →</Link>
        </p>
      </div>
    </div>
  );
}
