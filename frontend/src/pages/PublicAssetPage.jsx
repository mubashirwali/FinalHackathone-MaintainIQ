import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import client from '../api/client';
import { StatusPill } from '../components/Pills';

export default function PublicAssetPage() {
  const { code } = useParams();
  const [asset, setAsset] = useState(null);
  const [recentActivity, setRecentActivity] = useState([]);
  const [notFound, setNotFound] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [submitted, setSubmitted] = useState(null);

  useEffect(() => {
    client.get(`/public/assets/${code}`)
      .then((res) => { setAsset(res.data.asset); setRecentActivity(res.data.recentActivity); })
      .catch(() => setNotFound(true));
  }, [code]);

  if (notFound) {
    return (
      <div className="public-wrap">
        <div className="public-body" style={{ textAlign: 'center', paddingTop: 80 }}>
          <h1 style={{ marginBottom: 10 }}>Asset not found</h1>
          <p>This QR code or link doesn't match any registered asset. Please check with your facility administrator.</p>
        </div>
      </div>
    );
  }

  if (!asset) return <div className="loading-row">LOADING ASSET…</div>;

  return (
    <div className="public-wrap">
      <div className="public-header">
        <div className="brand-mark">IQ</div>
        <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700 }}>MaintainIQ</div>
      </div>

      <div className="public-body">
        <div className="scan-frame">
          <div className="eyebrow">Asset Record</div>
          <h1 style={{ marginTop: 6, marginBottom: 4 }}>{asset.name}</h1>
          <p className="mono" style={{ marginBottom: 14 }}>{asset.assetCode}</p>
          <div className="flex-gap" style={{ marginBottom: 14 }}>
            <StatusPill status={asset.status} type="asset" />
          </div>
          <div className="grid grid-2">
            <PublicInfo label="Category" value={asset.category || '—'} />
            <PublicInfo label="Location" value={asset.location || '—'} />
            <PublicInfo label="Condition" value={asset.condition} />
            <PublicInfo label="Last Service" value={asset.lastServiceDate || '—'} />
          </div>
        </div>

        {asset.status === 'Retired' ? (
          <div className="card">
            <p>This asset has been retired and is no longer in active service. New issues cannot be reported against it.</p>
          </div>
        ) : submitted ? (
          <div className="card success-banner" style={{ margin: 0 }}>
            Issue <strong>{submitted}</strong> reported successfully. Save this number to check its status later.
          </div>
        ) : showForm ? (
          <ReportForm assetCode={code} onSubmitted={(num) => setSubmitted(num)} onCancel={() => setShowForm(false)} />
        ) : (
          <button className="btn btn-primary btn-block" onClick={() => setShowForm(true)}>Report an Issue</button>
        )}

        {recentActivity.length > 0 && (
          <div className="card" style={{ marginTop: 20 }}>
            <h3 style={{ marginBottom: 12 }}>Recent Activity</h3>
            {recentActivity.map((a, i) => (
              <div key={i} style={{ fontSize: 12.5, color: 'var(--text-muted)', padding: '6px 0', borderBottom: i < recentActivity.length - 1 ? '1px solid var(--border-soft)' : 'none' }}>
                {a.action} · {a.createdAt}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function PublicInfo({ label, value }) {
  return (
    <div>
      <div style={{ fontSize: 10.5, color: 'var(--text-faint)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{label}</div>
      <div style={{ fontSize: 13.5 }}>{value}</div>
    </div>
  );
}

function ReportForm({ assetCode, onSubmitted, onCancel }) {
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('Medium');
  const [reporterName, setReporterName] = useState('');
  const [reporterContact, setReporterContact] = useState('');
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('description', description);
      fd.append('priority', priority);
      fd.append('reporterName', reporterName || 'Anonymous');
      fd.append('reporterContact', reporterContact);
      if (file) fd.append('evidence', file);
      const { data } = await client.post(`/public/assets/${assetCode}/issues`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      onSubmitted(data.issueNumber);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to report issue');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="card" onSubmit={submit}>
      <h3 style={{ marginBottom: 14 }}>Report an Issue</h3>
      {error && <div className="error-banner">{error}</div>}
      <div className="field">
        <label>Describe the problem *</label>
        <textarea required value={description} onChange={(e) => setDescription(e.target.value)}
          placeholder="e.g. The projector display is flickering and sometimes does not detect HDMI." />
      </div>
      <div className="field">
        <label>Priority</label>
        <select value={priority} onChange={(e) => setPriority(e.target.value)}>
          <option>Low</option><option>Medium</option><option>High</option><option>Critical</option>
        </select>
      </div>
      <div className="form-row">
        <div className="field"><label>Your name</label><input value={reporterName} onChange={(e) => setReporterName(e.target.value)} placeholder="Optional" /></div>
        <div className="field"><label>Contact</label><input value={reporterContact} onChange={(e) => setReporterContact(e.target.value)} placeholder="Optional" /></div>
      </div>
      <div className="field">
        <label>Photo evidence</label>
        <input type="file" accept="image/*" onChange={(e) => setFile(e.target.files[0])} />
      </div>
      <div className="flex-gap">
        <button className="btn btn-primary" disabled={saving}>{saving ? 'Submitting…' : 'Submit Report'}</button>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
