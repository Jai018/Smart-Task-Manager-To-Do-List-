import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { logoutUser } from '../../store/slices/authSlice';
import toast from 'react-hot-toast';

const NAV_ITEMS = [
  { icon: '📊', label: 'Dashboard',  path: '/dashboard' },
  { icon: '✅', label: 'My Tasks',   path: '/tasks' },
  { icon: '🗂️', label: 'Kanban Board', path: '/kanban' },
  { icon: '👥', label: 'Teams',      path: '/teams' },
  { icon: '📈', label: 'Analytics',  path: '/analytics' },
  { icon: '🤖', label: 'AI Assistant', path: '/ai' },
];

const ADMIN_ITEMS = [
  { icon: '🛡️', label: 'Admin Panel', path: '/admin' },
];

export default function Sidebar() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useSelector(s => s.auth);

  const handleLogout = async () => {
    await dispatch(logoutUser());
    toast.success('Logged out successfully');
    navigate('/login');
  };

  return (
    <aside className="sidebar">
      {/* Logo */}
      <div className="sidebar-logo">
        <div className="logo-icon">⚡</div>
        <span className="logo-text gradient-text">SmartTask</span>
      </div>

      {/* Navigation */}
      <nav className="sidebar-nav">
        {NAV_ITEMS.map(item => (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
          >
            <span className="nav-icon">{item.icon}</span>
            <span>{item.label}</span>
          </NavLink>
        ))}

        {/* Admin section */}
        {user?.role === 'admin' && (
          <>
            <div style={{ height: 1, background: 'var(--border-default)', margin: '0.5rem 0' }} />
            {ADMIN_ITEMS.map(item => (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              >
                <span className="nav-icon">{item.icon}</span>
                <span>{item.label}</span>
              </NavLink>
            ))}
          </>
        )}
      </nav>

      {/* User profile */}
      <div className="sidebar-user">
        <img
          src={user?.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(user?.name || 'U')}&background=6366f1&color=fff`}
          alt={user?.name}
          className="user-avatar"
          onError={e => { e.target.src = `https://ui-avatars.com/api/?name=U&background=6366f1&color=fff`; }}
        />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="truncate" style={{ fontWeight: 600, fontSize: '0.875rem' }}>{user?.name}</div>
          <div className="truncate text-muted text-xs">{user?.role}</div>
        </div>
        <button
          onClick={handleLogout}
          className="btn btn-ghost btn-icon"
          title="Logout"
          style={{ fontSize: '1rem' }}
        >
          🚪
        </button>
      </div>
    </aside>
  );
}
