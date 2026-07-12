const express = require('express');
const db = require('../db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate);

// GET /api/history/asset/:assetId
router.get('/asset/:assetId', (req, res) => {
  const records = db.prepare('SELECT * FROM asset_history WHERE assetId = ? ORDER BY createdAt DESC').all(req.params.assetId);
  res.json(records);
});

// GET /api/history/dashboard  -> summary cards
router.get('/dashboard', (req, res) => {
  const totalAssets = db.prepare('SELECT COUNT(*) c FROM assets').get().c;
  const operational = db.prepare("SELECT COUNT(*) c FROM assets WHERE status = 'Operational'").get().c;
  const outOfService = db.prepare("SELECT COUNT(*) c FROM assets WHERE status = 'Out of Service'").get().c;
  const openIssues = db.prepare("SELECT COUNT(*) c FROM issues WHERE status NOT IN ('Resolved','Closed')").get().c;
  const criticalIssues = db.prepare("SELECT COUNT(*) c FROM issues WHERE priority = 'Critical' AND status NOT IN ('Resolved','Closed')").get().c;
  const resolvedThisMonth = db.prepare(`
    SELECT COUNT(*) c FROM issues WHERE status IN ('Resolved','Closed') AND strftime('%Y-%m', updatedAt) = strftime('%Y-%m', 'now')
  `).get().c;
  const totalMaintenanceCost = db.prepare('SELECT COALESCE(SUM(cost),0) s FROM maintenance_records').get().s;

  const topFailingAssets = db.prepare(`
    SELECT a.name, a.assetCode, COUNT(i.id) issueCount
    FROM issues i JOIN assets a ON a.id = i.assetId
    GROUP BY i.assetId ORDER BY issueCount DESC LIMIT 5
  `).all();

  res.json({
    totalAssets, operational, outOfService, openIssues, criticalIssues,
    resolvedThisMonth, totalMaintenanceCost, topFailingAssets
  });
});

module.exports = router;
