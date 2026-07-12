import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const ICONS = {
  dashboard: '◧',
  assets: '▣',
  issues: '⚠',
  logout: '⏻'
};

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">IQ</div>
          MaintainIQ
        </div>

        <div className="nav-section-label">Overview</div>
        <NavLink to="/dashboard" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
          <span>{ICONS.dashboard}</span> Dashboard
        </NavLink>

        <div className="nav-section-label">Operations</div>
        <NavLink to="/assets" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
          <span>{ICONS.assets}</span> Assets
        </NavLink>
        <NavLink to="/issues" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
          <span>{ICONS.issues}</span> Issues
        </NavLink>

        <div style={{ marginTop: 'auto', paddingTop: 20 }}>
          <div className="divider" />
          <div className="flex-gap" style={{ padding: '8px 10px' }}>
            <div className="avatar">{user?.name?.[0]?.toUpperCase()}</div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user?.name}</div>
              <div style={{ fontSize: 11, color: 'var(--text-faint)', textTransform: 'capitalize' }}>{user?.role}</div>
            </div>
          </div>
          <button className="btn btn-ghost btn-block btn-sm" onClick={handleLogout} style={{ marginTop: 6, justifyContent: 'flex-start' }}>
            {ICONS.logout} Sign out
          </button>
        </div>
      </aside>

      <div className="main-area">
        <Outlet />
      </div>
    </div>
  );
}
