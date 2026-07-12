import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import client from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function Dashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    client.get('/history/dashboard')
      .then((res) => setData(res.data))
      .catch((err) => setError(err.response?.data?.error || 'Failed to load dashboard'));
  }, []);

  return (
    <>
      <div className="topbar">
        <div>
          <div className="eyebrow">Overview</div>
          <h2>Welcome back, {user?.name?.split(' ')[0]}</h2>
        </div>
        <Link to="/assets" className="btn btn-primary">+ Register Asset</Link>
      </div>

      <div className="page">
        {error && <div className="error-banner">{error}</div>}
        {!data && !error && <div className="loading-row">LOADING DASHBOARD…</div>}

        {data && (
          <>
            <div className="grid grid-4" style={{ marginBottom: 24 }}>
              <StatCard label="Total Assets" value={data.totalAssets} accent="var(--text)" />
              <StatCard label="Operational" value={data.operational} accent="var(--teal)" />
              <StatCard label="Out of Service" value={data.outOfService} accent="var(--danger)" />
              <StatCard label="Open Issues" value={data.openIssues} accent="var(--accent)" />
            </div>

            <div className="grid grid-3" style={{ marginBottom: 24 }}>
              <StatCard label="Critical Issues" value={data.criticalIssues} accent="var(--danger)" />
              <StatCard label="Resolved This Month" value={data.resolvedThisMonth} accent="var(--teal)" />
              <StatCard label="Total Maintenance Cost" value={`Rs. ${Number(data.totalMaintenanceCost).toLocaleString()}`} accent="var(--blue)" />
            </div>

            <div className="card">
              <h3 style={{ marginBottom: 14 }}>Most Frequently Reported Assets</h3>
              {data.topFailingAssets.length === 0 && <p>No issues reported yet.</p>}
              {data.topFailingAssets.map((a) => (
                <div key={a.assetCode} className="flex-between" style={{ padding: '10px 0', borderBottom: '1px solid var(--border-soft)' }}>
                  <div className="flex-gap">
                    <span className="code-chip">{a.assetCode}</span>
                    <span style={{ fontSize: 13.5 }}>{a.name}</span>
                  </div>
                  <span className="pill pill-amber"><span className="pill-dot" />{a.issueCount} issue{a.issueCount !== 1 ? 's' : ''}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </>
  );
}

function StatCard({ label, value, accent }) {
  return (
    <div className="card stat-card">
      <div className="stat-value" style={{ color: accent }}>{value}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}
