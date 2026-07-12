const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');
const upload = require('../middleware/upload');
const { logHistory } = require('../utils/history');

const router = express.Router();

function generateIssueNumber() {
  const rand = Math.floor(100000 + Math.random() * 900000);
  return `ISS-${rand}`;
}

// GET /api/public/assets/:code  -> safe asset info only
router.get('/assets/:code', (req, res) => {
  const asset = db.prepare('SELECT * FROM assets WHERE assetCode = ?').get(req.params.code);
  if (!asset) return res.status(404).json({ error: 'Asset not found. Please check the QR code or link.' });

  // Only safe, public-facing fields
  const safeAsset = {
    id: asset.id,
    assetCode: asset.assetCode,
    name: asset.name,
    category: asset.category,
    location: asset.location,
    condition: asset.condition,
    status: asset.status,
    lastServiceDate: asset.lastServiceDate,
    nextServiceDate: asset.nextServiceDate
  };

  const recentActivity = db.prepare(`
    SELECT action, createdAt FROM asset_history
    WHERE assetId = ? ORDER BY createdAt DESC LIMIT 5
  `).all(asset.id);

  res.json({ asset: safeAsset, recentActivity });
});

// POST /api/public/assets/:code/issues  -> report an issue, optional evidence
router.post('/assets/:code/issues', upload.single('evidence'), (req, res) => {
  const asset = db.prepare('SELECT * FROM assets WHERE assetCode = ?').get(req.params.code);
  if (!asset) return res.status(404).json({ error: 'Asset not found' });
  if (asset.status === 'Retired') {
    return res.status(400).json({ error: 'This asset is retired and cannot receive new issue reports.' });
  }

  const { title, description, priority, category, reporterName, reporterContact, aiSuggested, aiEdited } = req.body;
  if (!description) return res.status(400).json({ error: 'description is required' });

  const id = uuidv4();
  const issueNumber = generateIssueNumber();
  const evidenceUrl = req.file ? `/uploads/${req.file.filename}` : null;
  const finalPriority = ['Low', 'Medium', 'High', 'Critical'].includes(priority) ? priority : 'Medium';

  db.prepare(`
    INSERT INTO issues (id, issueNumber, assetId, title, description, category, priority, status, reporterName, reporterContact, evidenceUrl, aiSuggested, aiEdited)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
  `).run(
    id, issueNumber, asset.id,
    title || description.slice(0, 60),
    description, category || 'General', finalPriority, 'Reported',
    reporterName || 'Anonymous', reporterContact || null, evidenceUrl,
    aiSuggested ? 1 : 0, aiEdited ? 1 : 0
  );

  db.prepare("UPDATE assets SET status = 'Issue Reported', updatedAt = datetime('now') WHERE id = ?").run(asset.id);

  logHistory({
    assetId: asset.id, issueId: id, actorName: reporterName || 'Anonymous',
    action: 'Issue Reported', details: `${issueNumber}: ${title || description.slice(0, 60)}`
  });

  res.status(201).json({ issueNumber, id, message: 'Issue reported successfully.' });
});

// GET /api/public/issues/:issueNumber  -> reporter can check status
router.get('/issues/:issueNumber', (req, res) => {
  const issue = db.prepare('SELECT issueNumber, title, status, priority, createdAt, updatedAt FROM issues WHERE issueNumber = ?')
    .get(req.params.issueNumber);
  if (!issue) return res.status(404).json({ error: 'Issue not found' });
  res.json(issue);
});

module.exports = router;
