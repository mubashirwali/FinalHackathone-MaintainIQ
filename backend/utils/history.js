const { v4: uuidv4 } = require('uuid');
const db = require('../db');

function logHistory({ assetId, issueId = null, actorId = null, actorName = 'System', action, details = '' }) {
  const stmt = db.prepare(`
    INSERT INTO asset_history (id, assetId, issueId, actorId, actorName, action, details)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  stmt.run(uuidv4(), assetId, issueId, actorId, actorName, action, details);
}

module.exports = { logHistory };
