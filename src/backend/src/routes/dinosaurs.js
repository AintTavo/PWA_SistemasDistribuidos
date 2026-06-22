'use strict';

const express = require('express');
const db = require('../db/database');
const { requireAuth, optionalAuth } = require('../middleware/auth');

const router = express.Router();

// ─── GET /api/dinosaurs ───────────────────────────────────────────────────────
router.get('/', (req, res) => {
  const { search, diet, period, sort = 'name', order = 'asc' } = req.query;

  const allowed = { name: 'name', period: 'period', weight: 'weight_kg', length: 'length_m' };
  const sortCol = allowed[sort] || 'name';
  const sortOrder = order === 'desc' ? 'DESC' : 'ASC';

  let where = [];
  let params = [];

  if (search) {
    where.push("(LOWER(name) LIKE ? OR LOWER(scientific_name) LIKE ? OR LOWER(description) LIKE ?)");
    const q = `%${search.toLowerCase()}%`;
    params.push(q, q, q);
  }
  if (diet) {
    where.push('diet = ?');
    params.push(diet);
  }
  if (period) {
    where.push('LOWER(period) LIKE ?');
    params.push(`%${period.toLowerCase()}%`);
  }

  const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const sql = `SELECT * FROM dinosaurs ${whereClause} ORDER BY ${sortCol} ${sortOrder}`;

  const dinos = db.prepare(sql).all(...params);
  return res.json({ dinosaurs: dinos, total: dinos.length });
});

// ─── GET /api/dinosaurs/:id ───────────────────────────────────────────────────
router.get('/:id', optionalAuth, (req, res) => {
  const dino = db.prepare('SELECT * FROM dinosaurs WHERE id = ?').get(req.params.id);
  if (!dino) return res.status(404).json({ error: 'Dinosaurio no encontrado.' });

  // Record history if user is authenticated
  if (req.user) {
    db.prepare('INSERT INTO history (user_id, dinosaur_id) VALUES (?, ?)').run(req.user.id, dino.id);
  }

  return res.json({ dinosaur: dino });
});

module.exports = router;
