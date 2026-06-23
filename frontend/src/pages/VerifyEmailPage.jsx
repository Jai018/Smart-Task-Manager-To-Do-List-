import React, { useEffect, useState } from 'react';
import { authApi } from '../api/authApi';
import { Link, useParams } from 'react-router-dom';

export default function VerifyEmailPage() {
  const { token } = useParams();
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    authApi.verifyEmail(token)
      .then(() => setStatus('success'))
      .catch(() => setStatus('error'));
  }, [token]);

  return (
    <div className="auth-page">
      <div className="auth-bg-orb auth-bg-orb-1" />
      <div className="auth-card" style={{ textAlign: 'center' }}>
        {status === 'loading' && <><div className="spinner spinner-lg" style={{ margin: '0 auto 1rem' }} /><p>Verifying your email...</p></>}
        {status === 'success' && (
          <>
            <div style={{ fontSize: '3.5rem', marginBottom: '1rem' }}>🎉</div>
            <h2>Email Verified!</h2>
            <p style={{ color: 'var(--text-muted)', margin: '0.75rem 0 1.5rem' }}>Your account is now active. Welcome to SmartTask!</p>
            <Link to="/login" className="btn btn-primary btn-lg">🚀 Get Started</Link>
          </>
        )}
        {status === 'error' && (
          <>
            <div style={{ fontSize: '3.5rem', marginBottom: '1rem' }}>❌</div>
            <h2>Verification Failed</h2>
            <p style={{ color: 'var(--text-muted)', margin: '0.75rem 0 1.5rem' }}>The link is invalid or expired.</p>
            <Link to="/login" className="btn btn-secondary">Back to Login</Link>
          </>
        )}
      </div>
    </div>
  );
}
