const express = require('express');
const db = require('../db');
const { authenticate, authorize } = require('../middleware/auth');
const { logHistory } = require('../utils/history');

const router = express.Router();
router.use(authenticate);

// Allowed issue status transitions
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

// Issue status -> asset status mapping
const ASSET_STATUS_FOR_ISSUE_STATUS = {
  'Assigned': 'Issue Reported',
  'Inspection Started': 'Under Inspection',
  'Maintenance In Progress': 'Under Maintenance',
  'Waiting for Parts': 'Under Maintenance',
  'Resolved': 'Operational',
  'Reopened': 'Issue Reported'
};

function getIssueOr404(id, res) {
  const issue = db.prepare('SELECT * FROM issues WHERE id = ?').get(id);
  if (!issue) { res.status(404).json({ error: 'Issue not found' }); return null; }
  return issue;
}

// GET /api/issues  (list with filters)
router.get('/', (req, res) => {
  const { status, priority, assetId, assignedTechnicianId, mine } = req.query;
  let sql = 'SELECT * FROM issues WHERE 1=1';
  const params = [];
  if (status) { sql += ' AND status = ?'; params.push(status); }
  if (priority) { sql += ' AND priority = ?'; params.push(priority); }
  if (assetId) { sql += ' AND assetId = ?'; params.push(assetId); }
  if (assignedTechnicianId) { sql += ' AND assignedTechnicianId = ?'; params.push(assignedTechnicianId); }
  if (mine === 'true' && req.user.role === 'technician') { sql += ' AND assignedTechnicianId = ?'; params.push(req.user.id); }
  sql += ' ORDER BY createdAt DESC';
  res.json(db.prepare(sql).all(...params));
});

// GET /api/issues/:id
router.get('/:id', (req, res) => {
  const issue = getIssueOr404(req.params.id, res);
  if (!issue) return;
  const maintenanceRecords = db.prepare('SELECT * FROM maintenance_records WHERE issueId = ? ORDER BY createdAt DESC').all(issue.id);
  res.json({ ...issue, maintenanceRecords });
});

// POST /api/issues/:id/assign  (admin only)
router.post('/:id/assign', authorize('admin'), (req, res) => {
  const issue = getIssueOr404(req.params.id, res);
  if (!issue) return;
  const { technicianId } = req.body;
  const tech = db.prepare("SELECT * FROM users WHERE id = ? AND role = 'technician'").get(technicianId);
  if (!tech) return res.status(400).json({ error: 'Valid technicianId is required' });

  db.prepare("UPDATE issues SET assignedTechnicianId = ?, status = 'Assigned', updatedAt = datetime('now') WHERE id = ?")
    .run(technicianId, issue.id);
  db.prepare("UPDATE assets SET assignedTechnicianId = ?, updatedAt = datetime('now') WHERE id = ?")
    .run(technicianId, issue.assetId);

  logHistory({ assetId: issue.assetId, issueId: issue.id, actorId: req.user.id, actorName: req.user.name, action: 'Issue Assigned', details: `Assigned to ${tech.name}.` });
  res.json({ message: 'Issue assigned', technician: { id: tech.id, name: tech.name } });
});

// POST /api/issues/:id/status  (change status - technician for own issue, admin/supervisor any)
router.post('/:id/status', (req, res) => {
  const issue = getIssueOr404(req.params.id, res);
  if (!issue) return;
  const { status, note } = req.body;

  if (req.user.role === 'technician' && issue.assignedTechnicianId !== req.user.id) {
    return res.status(403).json({ error: 'You may only update issues assigned to you' });
  }
  if (issue.status === 'Closed' && status !== 'Reopened') {
    return res.status(400).json({ error: 'Closed issues cannot be edited until reopened' });
  }
  const allowed = TRANSITIONS[issue.status] || [];
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: `Invalid transition from ${issue.status} to ${status}` });
  }
  if (status === 'Resolved') {
    const hasMaintenanceNote = db.prepare('SELECT id FROM maintenance_records WHERE issueId = ?').get(issue.id);
    if (!hasMaintenanceNote) {
      return res.status(400).json({ error: 'An issue cannot be resolved without a maintenance note' });
    }
  }

  db.prepare("UPDATE issues SET status = ?, updatedAt = datetime('now') WHERE id = ?").run(status, issue.id);

  const newAssetStatus = ASSET_STATUS_FOR_ISSUE_STATUS[status];
  if (newAssetStatus) {
    db.prepare("UPDATE assets SET status = ?, updatedAt = datetime('now') WHERE id = ?").run(newAssetStatus, issue.assetId);
  }
  if (status === 'Resolved') {
    db.prepare("UPDATE assets SET lastServiceDate = date('now'), updatedAt = datetime('now') WHERE id = ?").run(issue.assetId);
  }

  logHistory({ assetId: issue.assetId, issueId: issue.id, actorId: req.user.id, actorName: req.user.name, action: `Issue Status: ${status}`, details: note || '' });
  res.json({ message: 'Status updated', status });
});

// POST /api/issues/:id/critical  (mark asset Out of Service for critical safety issue)
router.post('/:id/mark-critical', authorize('admin', 'technician', 'supervisor'), (req, res) => {
  const issue = getIssueOr404(req.params.id, res);
  if (!issue) return;
  db.prepare("UPDATE issues SET priority = 'Critical', updatedAt = datetime('now') WHERE id = ?").run(issue.id);
  db.prepare("UPDATE assets SET status = 'Out of Service', updatedAt = datetime('now') WHERE id = ?").run(issue.assetId);
  logHistory({ assetId: issue.assetId, issueId: issue.id, actorId: req.user.id, actorName: req.user.name, action: 'Marked Critical - Asset Out of Service', details: 'Safety issue identified.' });
  res.json({ message: 'Issue marked critical, asset set Out of Service' });
});

module.exports = router;
