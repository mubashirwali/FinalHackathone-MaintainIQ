const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');
const { authenticate, authorize } = require('../middleware/auth');
const upload = require('../middleware/upload');
const { logHistory } = require('../utils/history');

const router = express.Router();
router.use(authenticate);

// POST /api/maintenance  (technician/admin) - add inspection/maintenance note
router.post('/', authorize('admin', 'technician'), upload.single('evidence'), (req, res) => {
  const { issueId, inspectionNotes, workPerformed, partsUsed, cost, timeSpentMinutes, finalCondition } = req.body;
  const issue = db.prepare('SELECT * FROM issues WHERE id = ?').get(issueId);
  if (!issue) return res.status(404).json({ error: 'Issue not found' });

  if (req.user.role === 'technician' && issue.assignedTechnicianId !== req.user.id) {
    return res.status(403).json({ error: 'You may only add maintenance notes to issues assigned to you' });
  }
  const numericCost = cost !== undefined ? parseFloat(cost) : 0;
  if (isNaN(numericCost) || numericCost < 0) {
    return res.status(400).json({ error: 'Maintenance cost cannot be negative' });
  }

  const id = uuidv4();
  const evidenceUrl = req.file ? `/uploads/${req.file.filename}` : null;

  db.prepare(`
    INSERT INTO maintenance_records (id, issueId, assetId, technicianId, inspectionNotes, workPerformed, partsUsed, cost, timeSpentMinutes, finalCondition, evidenceUrl)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)
  `).run(id, issueId, issue.assetId, req.user.id, inspectionNotes || null, workPerformed || null, partsUsed || null, numericCost, timeSpentMinutes || null, finalCondition || null, evidenceUrl);

  if (finalCondition) {
    db.prepare("UPDATE assets SET condition = ?, updatedAt = datetime('now') WHERE id = ?").run(finalCondition, issue.assetId);
  }

  logHistory({
    assetId: issue.assetId, issueId, actorId: req.user.id, actorName: req.user.name,
    action: 'Maintenance Note Added',
    details: workPerformed || inspectionNotes || 'Maintenance record added.'
  });

  const record = db.prepare('SELECT * FROM maintenance_records WHERE id = ?').get(id);
  res.status(201).json(record);
});

// GET /api/maintenance/issue/:issueId
router.get('/issue/:issueId', (req, res) => {
  const records = db.prepare('SELECT * FROM maintenance_records WHERE issueId = ? ORDER BY createdAt DESC').all(req.params.issueId);
  res.json(records);
});

// GET /api/maintenance/asset/:assetId
router.get('/asset/:assetId', (req, res) => {
  const records = db.prepare('SELECT * FROM maintenance_records WHERE assetId = ? ORDER BY createdAt DESC').all(req.params.assetId);
  res.json(records);
});

module.exports = router;
