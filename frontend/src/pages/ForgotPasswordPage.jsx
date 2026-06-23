import React, { useState } from 'react';
import { authApi } from '../api/authApi';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await authApi.forgotPassword(email);
      setSent(true);
    } catch { toast.error('Failed to send reset email'); }
    finally { setLoading(false); }
  };

  return (
    <div className="auth-page">
      <div className="auth-bg-orb auth-bg-orb-1" />
      <div className="auth-card">
        {sent ? (
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>📧</div>
            <h2>Check your email</h2>
            <p style={{ color: 'var(--text-muted)', margin: '0.75rem 0 1.5rem' }}>If this email exists, a password reset link has been sent.</p>
            <Link to="/login" className="btn btn-primary">Back to Login</Link>
          </div>
        ) : (
          <>
            <div className="auth-logo">
              <h1 className="auth-title">🔐 Forgot Password?</h1>
              <p className="auth-subtitle">Enter your email to receive a reset link</p>
            </div>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="form-group">
                <label className="form-label">Email Address</label>
                <input type="email" className="form-input" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" required />
              </div>
              <button type="submit" className="btn btn-primary w-full btn-lg" disabled={loading}>
                {loading ? <><div className="spinner" /> Sending...</> : '📧 Send Reset Link'}
              </button>
              <Link to="/login" style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.875rem' }}>← Back to Login</Link>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
