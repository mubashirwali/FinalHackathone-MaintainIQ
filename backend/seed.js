const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const db = require('./db');
const { logHistory } = require('./utils/history');

console.log('Seeding MaintainIQ demo data...');

const adminId = uuidv4();
const techId = uuidv4();
const tech2Id = uuidv4();

const upsertUser = (id, name, email, plainPassword, role) => {
  const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (exists) return exists.id;
  db.prepare('INSERT INTO users (id, name, email, password, role) VALUES (?,?,?,?,?)')
    .run(id, name, email, bcrypt.hashSync(plainPassword, 10), role);
  return id;
};

const finalAdminId = upsertUser(adminId, 'Ayesha Khan', 'admin@maintainiq.com', 'Admin@123', 'admin');
const finalTechId = upsertUser(techId, 'Bilal Ahmed', 'tech@maintainiq.com', 'Tech@123', 'technician');
upsertUser(tech2Id, 'Sara Malik', 'tech2@maintainiq.com', 'Tech@123', 'technician');

const demoAssets = [
  { name: 'Classroom Projector 01', category: 'Electronics', location: 'Room 101, Block A', model: 'Epson EB-X06' },
  { name: 'Central AC Unit - Lab 2', category: 'HVAC', location: 'Computer Lab 2', model: 'Gree GS-24' },
  { name: 'Main Water Pump', category: 'Plumbing', location: 'Basement, Utility Room', model: 'Grundfos CR5' },
  { name: 'Reception Desktop PC', category: 'Electronics', location: 'Front Office', model: 'Dell OptiPlex 7010' },
  { name: 'Fire Extinguisher - Corridor B', category: 'Safety', location: 'Corridor B, 2nd Floor', model: 'ABC Type 6kg' }
];

demoAssets.forEach((a, i) => {
  const code = `AST-${1000 + i}`;
  const exists = db.prepare('SELECT id FROM assets WHERE assetCode = ?').get(code);
  if (exists) return;
  const id = uuidv4();
  db.prepare(`
    INSERT INTO assets (id, assetCode, name, category, location, model, condition, status, assignedTechnicianId)
    VALUES (?,?,?,?,?,?,?,?,?)
  `).run(id, code, a.name, a.category, a.location, a.model, 'Good', 'Operational', finalTechId);
  logHistory({ assetId: id, actorName: 'Seed Script', action: 'Asset Registered', details: `${a.name} (${code}) registered.` });
});

console.log('Seed complete. Demo credentials:');
console.log('  Admin:      admin@maintainiq.com / Admin@123');
console.log('  Technician: tech@maintainiq.com / Tech@123');
console.log('  Technician: tech2@maintainiq.com / Tech@123');
