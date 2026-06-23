import React from 'react';
export default function AdminPage() {
  return (
    <div>
      <div className="page-header"><h1 className="page-title">🛡️ Admin Panel</h1><p style={{ color: 'var(--text-muted)' }}>System-wide management</p></div>
      <div className="empty-state">
        <div className="empty-state-icon">🛡️</div>
        <div className="empty-state-title">Admin Dashboard</div>
        <p>Manage all users, roles, system analytics, and more. Connect your backend to unlock.</p>
      </div>
    </div>
  );
}
