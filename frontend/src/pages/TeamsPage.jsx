import React from 'react';
export default function TeamsPage() {
  return (
    <div>
      <div className="page-header"><h1 className="page-title">👥 Teams</h1><p style={{ color: 'var(--text-muted)' }}>Create and manage your teams</p></div>
      <div className="empty-state">
        <div className="empty-state-icon">👥</div>
        <div className="empty-state-title">Teams Feature</div>
        <p>Full team collaboration — invite members, assign tasks, and track progress together. Connect your backend to unlock.</p>
      </div>
    </div>
  );
}
