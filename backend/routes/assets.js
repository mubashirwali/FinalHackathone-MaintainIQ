const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');
const { authenticate, authorize } = require('../middleware/auth');
const { generateQrDataUrl, getPublicAssetUrl } = require('../utils/qr');
const { logHistory } = require('../utils/history');

const router = express.Router();
router.use(authenticate);

function generateAssetCode(category) {
  const prefix = (category || 'AST').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'AST';
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${rand}`;
}

// GET /api/assets  (list, search, filter)
router.get('/', (req, res) => {
  const { q, status, category, location, technicianId } = req.query;
  let sql = 'SELECT * FROM assets WHERE 1=1';
  const params = [];
  if (q) {
    sql += ' AND (name LIKE ? OR assetCode LIKE ?)';
    params.push(`%${q}%`, `%${q}%`);
  }
  if (status) { sql += ' AND status = ?'; params.push(status); }
  if (category) { sql += ' AND category = ?'; params.push(category); }
  if (location) { sql += ' AND location LIKE ?'; params.push(`%${location}%`); }
  if (technicianId) { sql += ' AND assignedTechnicianId = ?'; params.push(technicianId); }
  sql += ' ORDER BY createdAt DESC';
  const assets = db.prepare(sql).all(...params);
  res.json(assets);
});

// POST /api/assets  (admin only)
router.post('/', authorize('admin'), async (req, res) => {
  const { name, category, location, model, condition, assignedTechnicianId, nextServiceDate, notes } = req.body;
  if (!name) return res.status(400).json({ error: 'name is required' });

  let assetCode = req.body.assetCode || generateAssetCode(category);
  const exists = db.prepare('SELECT id FROM assets WHERE assetCode = ?').get(assetCode);
  if (exists) return res.status(409).json({ error: 'Duplicate asset code' });

  const id = uuidv4();
  db.prepare(`
    INSERT INTO assets (id, assetCode, name, category, location, model, condition, status, assignedTechnicianId, nextServiceDate, notes)
    VALUES (?,?,?,?,?,?,?,?,?,?,?)
  `).run(id, assetCode, name, category || null, location || null, model || null, condition || 'Good', 'Operational', assignedTechnicianId || null, nextServiceDate || null, notes || null);

  logHistory({ assetId: id, actorId: req.user.id, actorName: req.user.name, action: 'Asset Registered', details: `${name} (${assetCode}) registered.` });

  const asset = db.prepare('SELECT * FROM assets WHERE id = ?').get(id);
  res.status(201).json(asset);
});

// GET /api/assets/:id
router.get('/:id', (req, res) => {
  const asset = db.prepare('SELECT * FROM assets WHERE id = ?').get(req.params.id);
  if (!asset) return res.status(404).json({ error: 'Asset not found' });
  res.json(asset);
});

// PUT /api/assets/:id  (admin only)
router.put('/:id', authorize('admin'), (req, res) => {
  const asset = db.prepare('SELECT * FROM assets WHERE id = ?').get(req.params.id);
  if (!asset) return res.status(404).json({ error: 'Asset not found' });

  const fields = ['name', 'category', 'location', 'model', 'condition', 'status', 'assignedTechnicianId', 'lastServiceDate', 'nextServiceDate', 'notes'];
  const updates = {};
  for (const f of fields) if (req.body[f] !== undefined) updates[f] = req.body[f];

  if (updates.nextServiceDate && updates.lastServiceDate) {
    if (new Date(updates.nextServiceDate) < new Date(updates.lastServiceDate)) {
      return res.status(400).json({ error: 'Next service date cannot be before last service date' });
    }
  }

  const setClause = Object.keys(updates).map(k => `${k} = ?`).join(', ');
  if (setClause) {
    db.prepare(`UPDATE assets SET ${setClause}, updatedAt = datetime('now') WHERE id = ?`)
      .run(...Object.values(updates), req.params.id);
    logHistory({ assetId: req.params.id, actorId: req.user.id, actorName: req.user.name, action: 'Asset Updated', details: Object.keys(updates).join(', ') + ' updated.' });
  }

  const updated = db.prepare('SELECT * FROM assets WHERE id = ?').get(req.params.id);
  res.json(updated);
});

// POST /api/assets/:id/retire (admin only)
router.post('/:id/retire', authorize('admin'), (req, res) => {
  const asset = db.prepare('SELECT * FROM assets WHERE id = ?').get(req.params.id);
  if (!asset) return res.status(404).json({ error: 'Asset not found' });
  db.prepare("UPDATE assets SET status = 'Retired', updatedAt = datetime('now') WHERE id = ?").run(req.params.id);
  logHistory({ assetId: req.params.id, actorId: req.user.id, actorName: req.user.name, action: 'Asset Retired', details: 'Asset marked as Retired.' });
  res.json({ message: 'Asset retired' });
});

// GET /api/assets/:id/qr  -> { dataUrl, publicUrl }
router.get('/:id/qr', async (req, res) => {
  const asset = db.prepare('SELECT * FROM assets WHERE id = ?').get(req.params.id);
  if (!asset) return res.status(404).json({ error: 'Asset not found' });
  const dataUrl = await generateQrDataUrl(asset.assetCode);
  res.json({ dataUrl, publicUrl: getPublicAssetUrl(asset.assetCode) });
});

module.exports = router;
