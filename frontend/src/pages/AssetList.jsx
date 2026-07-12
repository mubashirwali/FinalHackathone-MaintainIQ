import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import client from '../api/client';
import { useAuth } from '../context/AuthContext';
import { StatusPill } from '../components/Pills';

const STATUSES = ['Operational', 'Issue Reported', 'Under Inspection', 'Under Maintenance', 'Out of Service', 'Retired'];

export default function AssetList() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [assets, setAssets] = useState([]);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    const params = {};
    if (q) params.q = q;
    if (status) params.status = status;
    client.get('/assets', { params })
      .then((res) => setAssets(res.data))
      .catch((err) => setError(err.response?.data?.error || 'Failed to load assets'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [q, status]);

  return (
    <>
      <div className="topbar">
        <div>
          <div className="eyebrow">Operations</div>
          <h2>Assets</h2>
        </div>
        {user.role === 'admin' && (
          <button className="btn btn-primary" onClick={() => setShowModal(true)}>+ Register Asset</button>
        )}
      </div>

      <div className="page">
        {error && <div className="error-banner">{error}</div>}

        <div className="toolbar">
          <input className="search-input" placeholder="Search by name or asset code…" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="toolbar-filters">
            <select className="filter-select" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All statuses</option>
              {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
        </div>

        {loading && <div className="loading-row">LOADING ASSETS…</div>}

        {!loading && assets.length === 0 && (
          <div className="empty-state card">
            <h3>No assets found</h3>
            <p>Try adjusting your search or filters, or register a new asset.</p>
          </div>
        )}

        {!loading && assets.length > 0 && (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Asset Code</th>
                  <th>Name</th>
                  <th>Category</th>
                  <th>Location</th>
                  <th>Status</th>
                  <th>Next Service</th>
                </tr>
              </thead>
              <tbody>
                {assets.map((a) => (
                  <tr key={a.id} onClick={() => navigate(`/assets/${a.id}`)}>
                    <td><span className="code-chip">{a.assetCode}</span></td>
                    <td style={{ fontWeight: 500 }}>{a.name}</td>
                    <td style={{ color: 'var(--text-muted)' }}>{a.category || '—'}</td>
                    <td style={{ color: 'var(--text-muted)' }}>{a.location || '—'}</td>
                    <td><StatusPill status={a.status} type="asset" /></td>
                    <td style={{ color: 'var(--text-muted)' }}>{a.nextServiceDate || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && <NewAssetModal onClose={() => setShowModal(false)} onCreated={() => { setShowModal(false); load(); }} />}
    </>
  );
}

function NewAssetModal({ onClose, onCreated }) {
  const [form, setForm] = useState({ name: '', category: '', location: '', model: '', condition: 'Good' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await client.post('/assets', form);
      onCreated();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to create asset');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Register New Asset</h2>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button>
        </div>
        {error && <div className="error-banner">{error}</div>}
        <form onSubmit={submit}>
          <div className="field">
            <label>Asset name *</label>
            <input value={form.name} onChange={set('name')} required placeholder="e.g. Classroom Projector 01" />
          </div>
          <div className="form-row">
            <div className="field">
              <label>Category</label>
              <input value={form.category} onChange={set('category')} placeholder="Electronics, HVAC…" />
            </div>
            <div className="field">
              <label>Condition</label>
              <select value={form.condition} onChange={set('condition')}>
                <option>Good</option>
                <option>Fair</option>
                <option>Poor</option>
              </select>
            </div>
          </div>
          <div className="field">
            <label>Location</label>
            <input value={form.location} onChange={set('location')} placeholder="Room 101, Block A" />
          </div>
          <div className="field">
            <label>Model</label>
            <input value={form.model} onChange={set('model')} placeholder="Optional" />
          </div>
          <div className="field-hint" style={{ marginBottom: 14 }}>An asset code and QR code are generated automatically.</div>
          <button className="btn btn-primary btn-block" disabled={saving}>{saving ? 'Registering…' : 'Register Asset'}</button>
        </form>
      </div>
    </div>
  );
}
