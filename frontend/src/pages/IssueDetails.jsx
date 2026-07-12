import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import client from '../api/client';
import { useAuth } from '../context/AuthContext';
import { StatusPill, PriorityPill } from '../components/Pills';

const TRANSITIONS = {
  'Reported': ['Assigned', 'Closed'],
  'Assigned': ['Inspection Started', 'Reported'],
  'Inspection Started': ['Maintenance In Progress', 'Waiting for Parts'],
  'Maintenance In Progress': ['Resolved', 'Waiting for Parts'],
  'Waiting for Parts': ['Maintenance In Progress'],
  'Resolved': ['Closed', 'Reopened'],
  'Closed': ['Reopened'],
  'Reopened': ['Assigned', 'Inspection Started', 'Maintenance In Progress']
};

export default function IssueDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const [issue, setIssue] = useState(null);
  const [asset, setAsset] = useState(null);
  const [technicians, setTechnicians] = useState([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showMaintModal, setShowMaintModal] = useState(false);
  const [assignTech, setAssignTech] = useState('');

  const load = () => {
    client.get(`/issues/${id}`).then((res) => {
      setIssue(res.data);
      client.get(`/assets/${res.data.assetId}`).then((r) => setAsset(r.data));
    });
    client.get('/auth/technicians').then((res) => setTechnicians(res.data)).catch(() => {});
  };

  useEffect(() => { load(); }, [id]);

  const flash = (msg, isError) => {
    setError(isError ? msg : '');
    setSuccess(isError ? '' : msg);
    setTimeout(() => { setError(''); setSuccess(''); }, 3000);
  };

  const assign = async () => {
    if (!assignTech) return;
    try {
      await client.post(`/issues/${id}/assign`, { technicianId: assignTech });
      flash('Issue assigned successfully');
      load();
    } catch (err) { flash(err.response?.data?.error || 'Failed to assign', true); }
  };

  const changeStatus = async (status) => {
    try {
      await client.post(`/issues/${id}/status`, { status });
      flash(`Status changed to ${status}`);
      load();
    } catch (err) { flash(err.response?.data?.error || 'Failed to update status', true); }
  };

  const markCritical = async () => {
    if (!confirm('Mark this as a critical safety issue? The asset will be set to Out of Service.')) return;
    try {
      await client.post(`/issues/${id}/mark-critical`);
      flash('Marked critical — asset set Out of Service');
      load();
    } catch (err) { flash(err.response?.data?.error || 'Failed', true); }
  };

  if (!issue) return <div className="loading-row">LOADING ISSUE…</div>;

  const canManage = user.role === 'admin' || (user.role === 'technician' && issue.assignedTechnicianId === user.id);
  const availableTransitions = (TRANSITIONS[issue.status] || []).filter((s) => canManage || user.role !== 'technician');

  return (
    <>
      <div className="topbar">
        <div>
          <div className="eyebrow flex-gap"><Link to="/issues" style={{ color: 'var(--text-faint)' }}>Issues</Link> / <span className="mono">{issue.issueNumber}</span></div>
          <h2>{issue.title}</h2>
        </div>
        <div className="flex-gap">
          <PriorityPill priority={issue.priority} />
          <StatusPill status={issue.status} type="issue" />
        </div>
      </div>

      <div className="page">
        {error && <div className="error-banner">{error}</div>}
        {success && <div className="success-banner">{success}</div>}

        <div className="grid grid-2" style={{ alignItems: 'start', gridTemplateColumns: '1.4fr 1fr' }}>
          <div>
            <div className="card" style={{ marginBottom: 20 }}>
              <h3 style={{ marginBottom: 10 }}>Description</h3>
              <p style={{ color: 'var(--text)', marginBottom: 16 }}>{issue.description}</p>
              <div className="grid grid-2">
                <Info label="Category" value={issue.category || '—'} />
                <Info label="Reported By" value={issue.reporterName || 'Anonymous'} />
                <Info label="Asset" value={asset ? `${asset.name} (${asset.assetCode})` : '—'} />
                <Info label="Reported On" value={issue.createdAt} />
              </div>
              {issue.evidenceUrl && (
                <>
                  <div className="divider" />
                  <div style={{ fontSize: 11, color: 'var(--text-faint)', textTransform: 'uppercase', marginBottom: 8 }}>Evidence</div>
                  <img src={`${client.defaults.baseURL.replace('/api','')}${issue.evidenceUrl}`} alt="evidence" style={{ maxWidth: '100%', borderRadius: 8, border: '1px solid var(--border)' }} />
                </>
              )}
            </div>

            <div className="card">
              <div className="flex-between" style={{ marginBottom: 14 }}>
                <h3>Maintenance Records</h3>
                {canManage && issue.status !== 'Closed' && (
                  <button className="btn btn-secondary btn-sm" onClick={() => setShowMaintModal(true)}>+ Add Note</button>
                )}
              </div>
              {issue.maintenanceRecords?.length === 0 && <p>No maintenance notes yet. A note is required before an issue can be resolved.</p>}
              {issue.maintenanceRecords?.map((m) => (
                <div key={m.id} style={{ padding: '12px 0', borderBottom: '1px solid var(--border-soft)' }}>
                  <div className="flex-between">
                    <span style={{ fontSize: 13, fontWeight: 600 }}>{m.workPerformed || m.inspectionNotes || 'Inspection'}</span>
                    <span style={{ fontSize: 11, color: 'var(--text-faint)' }}>{m.createdAt}</span>
                  </div>
                  {m.inspectionNotes && m.workPerformed && <p style={{ fontSize: 13, marginTop: 4 }}>Inspection: {m.inspectionNotes}</p>}
                  <div className="flex-gap" style={{ marginTop: 6, flexWrap: 'wrap' }}>
                    {m.partsUsed && <span className="pill pill-muted">Parts: {m.partsUsed}</span>}
                    {m.cost > 0 && <span className="pill pill-blue">Rs. {m.cost}</span>}
                    {m.finalCondition && <span className="pill pill-teal">Condition: {m.finalCondition}</span>}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            {user.role === 'admin' && (
              <div className="card" style={{ marginBottom: 20 }}>
                <h3 style={{ marginBottom: 12 }}>Assignment</h3>
                {issue.assignedTechnicianId ? (
                  <p>Assigned to <strong style={{ color: 'var(--text)' }}>{technicians.find((t) => t.id === issue.assignedTechnicianId)?.name}</strong></p>
                ) : (
                  <p>Not yet assigned.</p>
                )}
                <div className="field" style={{ marginTop: 12 }}>
                  <select value={assignTech} onChange={(e) => setAssignTech(e.target.value)}>
                    <option value="">Select technician…</option>
                    {technicians.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                </div>
                <button className="btn btn-primary btn-block btn-sm" onClick={assign} disabled={!assignTech}>Assign Issue</button>
              </div>
            )}

            <div className="card" style={{ marginBottom: 20 }}>
              <h3 style={{ marginBottom: 12 }}>Update Status</h3>
              {availableTransitions.length === 0 && <p>No further transitions available.</p>}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {availableTransitions.map((s) => (
                  <button key={s} className="btn btn-secondary btn-sm" onClick={() => changeStatus(s)}>Move to: {s}</button>
                ))}
              </div>
              {!canManage && user.role === 'technician' && (
                <p style={{ marginTop: 10, fontSize: 12 }}>Only the assigned technician can update this issue.</p>
              )}
            </div>

            {issue.priority !== 'Critical' && issue.status !== 'Closed' && issue.status !== 'Resolved' && (
              <div className="card">
                <h3 style={{ marginBottom: 8 }}>Safety</h3>
                <p style={{ marginBottom: 12, fontSize: 13 }}>If this is a critical safety hazard, mark it critical to immediately set the asset Out of Service.</p>
                <button className="btn btn-danger btn-block btn-sm" onClick={markCritical}>Mark Critical / Out of Service</button>
              </div>
            )}
          </div>
        </div>
      </div>

      {showMaintModal && (
        <MaintenanceModal issueId={id} onClose={() => setShowMaintModal(false)} onSaved={() => { setShowMaintModal(false); load(); }} />
      )}
    </>
  );
}

function Info({ label, value }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ fontSize: 11, color: 'var(--text-faint)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 3 }}>{label}</div>
      <div style={{ fontSize: 14 }}>{value}</div>
    </div>
  );
}

function MaintenanceModal({ issueId, onClose, onSaved }) {
  const [form, setForm] = useState({ inspectionNotes: '', workPerformed: '', partsUsed: '', cost: '', timeSpentMinutes: '', finalCondition: 'Good' });
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('issueId', issueId);
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (file) fd.append('evidence', file);
      await client.post('/maintenance', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      onSaved();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to save maintenance note');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Add Maintenance Note</h2>
          <button className="btn btn-ghost btn-sm" onClick={onClose}>✕</button>
        </div>
        {error && <div className="error-banner">{error}</div>}
        <form onSubmit={submit}>
          <div className="field"><label>Inspection notes</label><textarea value={form.inspectionNotes} onChange={set('inspectionNotes')} placeholder="What did you find?" /></div>
          <div className="field"><label>Work performed</label><textarea value={form.workPerformed} onChange={set('workPerformed')} placeholder="What action was taken?" /></div>
          <div className="form-row">
            <div className="field"><label>Parts used</label><input value={form.partsUsed} onChange={set('partsUsed')} /></div>
            <div className="field"><label>Cost (Rs.)</label><input type="number" min="0" step="0.01" value={form.cost} onChange={set('cost')} /></div>
          </div>
          <div className="form-row">
            <div className="field"><label>Time spent (minutes)</label><input type="number" min="0" value={form.timeSpentMinutes} onChange={set('timeSpentMinutes')} /></div>
            <div className="field">
              <label>Final condition</label>
              <select value={form.finalCondition} onChange={set('finalCondition')}>
                <option>Good</option><option>Fair</option><option>Poor</option>
              </select>
            </div>
          </div>
          <div className="field">
            <label>Evidence photo</label>
            <input type="file" accept="image/*" onChange={(e) => setFile(e.target.files[0])} />
          </div>
          <button className="btn btn-primary btn-block" disabled={saving}>{saving ? 'Saving…' : 'Save Maintenance Note'}</button>
        </form>
      </div>
    </div>
  );
}
