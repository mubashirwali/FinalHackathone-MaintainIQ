import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import client from '../api/client';
import { useAuth } from '../context/AuthContext';
import { StatusPill, PriorityPill } from '../components/Pills';

export default function AssetDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [asset, setAsset] = useState(null);
  const [qr, setQr] = useState(null);
  const [history, setHistory] = useState([]);
  const [issues, setIssues] = useState([]);
  const [technicians, setTechnicians] = useState([]);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({});
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const load = () => {
    client.get(`/assets/${id}`).then((res) => { setAsset(res.data); setForm(res.data); });
    client.get(`/assets/${id}/qr`).then((res) => setQr(res.data));
    client.get(`/history/asset/${id}`).then((res) => setHistory(res.data));
    client.get('/issues', { params: { assetId: id } }).then((res) => setIssues(res.data));
    client.get('/auth/technicians').then((res) => setTechnicians(res.data)).catch(() => {});
  };

  useEffect(() => { load(); }, [id]);

  const saveEdit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const payload = {
        name: form.name, category: form.category, location: form.location, model: form.model,
        condition: form.condition, assignedTechnicianId: form.assignedTechnicianId || null,
        lastServiceDate: form.lastServiceDate || null, nextServiceDate: form.nextServiceDate || null,
        notes: form.notes
      };
      await client.put(`/assets/${id}`, payload);
      setEditing(false);
      load();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to update asset');
    }
  };

  const retire = async () => {
    if (!confirm('Retire this asset? It will remain readable but marked Retired.')) return;
    await client.post(`/assets/${id}/retire`);
    load();
  };

  const copyLink = () => {
    navigator.clipboard.writeText(qr.publicUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const downloadQr = () => {
    const a = document.createElement('a');
    a.href = qr.dataUrl;
    a.download = `${asset.assetCode}-qr.png`;
    a.click();
  };

  if (!asset) return <div className="loading-row">LOADING ASSET…</div>;

  return (
    <>
      <div className="topbar">
        <div>
          <div className="eyebrow flex-gap"><Link to="/assets" style={{ color: 'var(--text-faint)' }}>Assets</Link> / {asset.assetCode}</div>
          <h2>{asset.name}</h2>
        </div>
        <div className="flex-gap">
          <StatusPill status={asset.status} type="asset" />
          {user.role === 'admin' && asset.status !== 'Retired' && (
            <>
              <button className="btn btn-secondary" onClick={() => setEditing(!editing)}>{editing ? 'Cancel' : 'Edit'}</button>
              <button className="btn btn-danger" onClick={retire}>Retire</button>
            </>
          )}
        </div>
      </div>

      <div className="page">
        {error && <div className="error-banner">{error}</div>}

        <div className="grid grid-2" style={{ alignItems: 'start', gridTemplateColumns: '1.4fr 1fr' }}>
          <div>
            {!editing ? (
              <div className="card" style={{ marginBottom: 20 }}>
                <div className="grid grid-2">
                  <Info label="Asset Code" value={asset.assetCode} mono />
                  <Info label="Category" value={asset.category || '—'} />
                  <Info label="Location" value={asset.location || '—'} />
                  <Info label="Model" value={asset.model || '—'} />
                  <Info label="Condition" value={asset.condition} />
                  <Info label="Assigned Technician" value={technicians.find(t => t.id === asset.assignedTechnicianId)?.name || 'Unassigned'} />
                  <Info label="Last Service" value={asset.lastServiceDate || '—'} />
                  <Info label="Next Service" value={asset.nextServiceDate || '—'} />
                </div>
                {asset.notes && <><div className="divider" /><Info label="Notes" value={asset.notes} /></>}
              </div>
            ) : (
              <form className="card" style={{ marginBottom: 20 }} onSubmit={saveEdit}>
                <div className="form-row">
                  <div className="field"><label>Name</label><input value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
                  <div className="field"><label>Category</label><input value={form.category || ''} onChange={(e) => setForm({ ...form, category: e.target.value })} /></div>
                </div>
                <div className="form-row">
                  <div className="field"><label>Location</label><input value={form.location || ''} onChange={(e) => setForm({ ...form, location: e.target.value })} /></div>
                  <div className="field"><label>Model</label><input value={form.model || ''} onChange={(e) => setForm({ ...form, model: e.target.value })} /></div>
                </div>
                <div className="form-row">
                  <div className="field">
                    <label>Condition</label>
                    <select value={form.condition || 'Good'} onChange={(e) => setForm({ ...form, condition: e.target.value })}>
                      <option>Good</option><option>Fair</option><option>Poor</option>
                    </select>
                  </div>
                  <div className="field">
                    <label>Assigned Technician</label>
                    <select value={form.assignedTechnicianId || ''} onChange={(e) => setForm({ ...form, assignedTechnicianId: e.target.value })}>
                      <option value="">Unassigned</option>
                      {technicians.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                    </select>
                  </div>
                </div>
                <div className="form-row">
                  <div className="field"><label>Last Service Date</label><input type="date" value={form.lastServiceDate || ''} onChange={(e) => setForm({ ...form, lastServiceDate: e.target.value })} /></div>
                  <div className="field"><label>Next Service Date</label><input type="date" value={form.nextServiceDate || ''} onChange={(e) => setForm({ ...form, nextServiceDate: e.target.value })} /></div>
                </div>
                <div className="field"><label>Notes</label><textarea value={form.notes || ''} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
                <button className="btn btn-primary">Save Changes</button>
              </form>
            )}

            <div className="card" style={{ marginBottom: 20 }}>
              <h3 style={{ marginBottom: 14 }}>Related Issues</h3>
              {issues.length === 0 && <p>No issues reported for this asset yet.</p>}
              {issues.map((iss) => (
                <div key={iss.id} className="flex-between" style={{ padding: '10px 0', borderBottom: '1px solid var(--border-soft)', cursor: 'pointer' }}
                  onClick={() => navigate(`/issues/${iss.id}`)}>
                  <div>
                    <div style={{ fontSize: 13.5, fontWeight: 500 }}>{iss.title}</div>
                    <div className="mono" style={{ fontSize: 11, color: 'var(--text-faint)' }}>{iss.issueNumber}</div>
                  </div>
                  <div className="flex-gap">
                    <PriorityPill priority={iss.priority} />
                    <StatusPill status={iss.status} type="issue" />
                  </div>
                </div>
              ))}
            </div>

            <div className="card">
              <h3 style={{ marginBottom: 14 }}>Asset History</h3>
              <div className="timeline">
                {history.map((h) => (
                  <div className="timeline-item" key={h.id}>
                    <div className="timeline-dot" />
                    <div className="timeline-action">{h.action}</div>
                    <div className="timeline-meta">{h.actorName} · {h.createdAt}</div>
                    {h.details && <div className="timeline-details">{h.details}</div>}
                  </div>
                ))}
                {history.length === 0 && <p>No history recorded yet.</p>}
              </div>
            </div>
          </div>

          <div>
            <div className="card" style={{ textAlign: 'center', marginBottom: 20 }}>
              <h3 style={{ marginBottom: 14 }}>Public QR Access</h3>
              {qr && (
                <>
                  <div className="qr-box"><img src={qr.dataUrl} alt="Asset QR code" /></div>
                  <p style={{ fontSize: 12, marginTop: 12, wordBreak: 'break-all' }}>{qr.publicUrl}</p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 14 }}>
                    <button className="btn btn-secondary btn-sm" onClick={downloadQr}>Download QR</button>
                    <button className="btn btn-secondary btn-sm" onClick={copyLink}>{copied ? 'Link copied!' : 'Copy public link'}</button>
                    <a href={qr.publicUrl} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">Open public page ↗</a>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

function Info({ label, value, mono }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ fontSize: 11, color: 'var(--text-faint)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 3 }}>{label}</div>
      <div className={mono ? 'mono' : ''} style={{ fontSize: 14 }}>{value}</div>
    </div>
  );
}
