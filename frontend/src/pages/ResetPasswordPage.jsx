import React, { useState } from 'react';
import { authApi } from '../api/authApi';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';

export default function ResetPasswordPage() {
  const { token } = useParams();
  const [password, setPassword] = useState('');
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await authApi.resetPassword(token, password);
      setDone(true);
      toast.success('Password reset! Please log in.');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Reset failed');
    } finally { setLoading(false); }
  };

  return (
    <div className="auth-page">
      <div className="auth-bg-orb auth-bg-orb-1" />
      <div className="auth-card">
        {done ? (
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>✅</div>
            <h2>Password Reset!</h2>
            <p style={{ color: 'var(--text-muted)', margin: '0.75rem 0 1.5rem' }}>Your password has been changed. You can now log in.</p>
            <Link to="/login" className="btn btn-primary">Go to Login</Link>
          </div>
        ) : (
          <>
            <div className="auth-logo">
              <h1 className="auth-title">🔑 Reset Password</h1>
              <p className="auth-subtitle">Choose a new strong password</p>
            </div>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="form-group">
                <label className="form-label">New Password</label>
                <input type="password" className="form-input" value={password} onChange={e => setPassword(e.target.value)} placeholder="Min 8 chars, uppercase, number, special" required />
              </div>
              <button type="submit" className="btn btn-primary w-full btn-lg" disabled={loading}>
                {loading ? <><div className="spinner" /> Resetting...</> : '🔑 Reset Password'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
