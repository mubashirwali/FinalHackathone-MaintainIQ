import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import client from '../api/client';
import { useAuth } from '../context/AuthContext';
import { StatusPill, PriorityPill } from '../components/Pills';

const STATUSES = ['Reported', 'Assigned', 'Inspection Started', 'Maintenance In Progress', 'Waiting for Parts', 'Resolved', 'Closed', 'Reopened'];
const PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];

export default function IssueList() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [issues, setIssues] = useState([]);
  const [assetMap, setAssetMap] = useState({});
  const [status, setStatus] = useState('');
  const [priority, setPriority] = useState('');
  const [mineOnly, setMineOnly] = useState(user.role === 'technician');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    const params = {};
    if (status) params.status = status;
    if (priority) params.priority = priority;
    if (mineOnly) params.mine = 'true';
    client.get('/issues', { params })
      .then(async (res) => {
        setIssues(res.data);
        const assetsRes = await client.get('/assets');
        const map = {};
        assetsRes.data.forEach((a) => { map[a.id] = a; });
        setAssetMap(map);
      })
      .catch((err) => setError(err.response?.data?.error || 'Failed to load issues'))
      .finally(() => setLoading(false));
  }, [status, priority, mineOnly]);

  return (
    <>
      <div className="topbar">
        <div>
          <div className="eyebrow">Operations</div>
          <h2>Issues</h2>
        </div>
      </div>

      <div className="page">
        {error && <div className="error-banner">{error}</div>}

        <div className="toolbar">
          <div className="toolbar-filters">
            <select className="filter-select" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All statuses</option>
              {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <select className="filter-select" value={priority} onChange={(e) => setPriority(e.target.value)}>
              <option value="">All priorities</option>
              {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
            {user.role === 'technician' && (
              <label className="flex-gap" style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                <input type="checkbox" checked={mineOnly} onChange={(e) => setMineOnly(e.target.checked)} /> My issues only
              </label>
            )}
          </div>
        </div>

        {loading && <div className="loading-row">LOADING ISSUES…</div>}

        {!loading && issues.length === 0 && (
          <div className="empty-state card">
            <h3>No issues found</h3>
            <p>Issues reported from asset QR pages will show up here.</p>
          </div>
        )}

        {!loading && issues.length > 0 && (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Issue #</th>
                  <th>Title</th>
                  <th>Asset</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Reported</th>
                </tr>
              </thead>
              <tbody>
                {issues.map((iss) => (
                  <tr key={iss.id} onClick={() => navigate(`/issues/${iss.id}`)}>
                    <td className="mono" style={{ color: 'var(--text-muted)' }}>{iss.issueNumber}</td>
                    <td style={{ fontWeight: 500 }}>{iss.title}</td>
                    <td>{assetMap[iss.assetId] ? <span className="code-chip">{assetMap[iss.assetId].assetCode}</span> : '—'}</td>
                    <td><PriorityPill priority={iss.priority} /></td>
                    <td><StatusPill status={iss.status} type="issue" /></td>
                    <td style={{ color: 'var(--text-muted)' }}>{iss.createdAt?.split(' ')[0]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
