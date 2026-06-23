import React from 'react';
import { useSelector } from 'react-redux';
export default function ProfilePage() {
  const { user } = useSelector(s => s.auth);
  return (
    <div>
      <div className="page-header"><h1 className="page-title">👤 Profile</h1></div>
      <div className="card" style={{ maxWidth: 500 }}>
        <div className="flex items-center gap-4" style={{ marginBottom: '1.5rem' }}>
          <img src={user?.avatar} alt={user?.name} style={{ width: 72, height: 72, borderRadius: '50%', border: '3px solid var(--primary-500)' }} />
          <div>
            <h2 style={{ margin: 0 }}>{user?.name}</h2>
            <p style={{ color: 'var(--text-muted)' }}>{user?.email}</p>
            <span className="badge badge-priority-medium" style={{ marginTop: '0.25rem' }}>{user?.role}</span>
          </div>
        </div>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>Profile editing, password change, login activity, and preferences coming from your connected backend.</p>
      </div>
    </div>
  );
}
