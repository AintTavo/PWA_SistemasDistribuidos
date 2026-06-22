'use strict';

const express = require('express');
const db = require('../db/database');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// ─── GET /api/history ─────────────────────────────────────────────────────────
router.get('/', requireAuth, (req, res) => {
  const { limit = 50, offset = 0 } = req.query;

  const history = db.prepare(`
    SELECT
      h.id,
      h.viewed_at,
      d.id    AS dinosaur_id,
      d.name,
      d.scientific_name,
      d.period,
      d.diet,
      d.image_url,
      d.length_m,
      d.weight_kg
    FROM history h
    JOIN dinosaurs d ON d.id = h.dinosaur_id
    WHERE h.user_id = ?
    ORDER BY h.viewed_at DESC
    LIMIT ? OFFSET ?
  `).all(req.user.id, parseInt(limit), parseInt(offset));

  const total = db.prepare('SELECT COUNT(*) as c FROM history WHERE user_id = ?').get(req.user.id);

  return res.json({ history, total: total.c });
});

// ─── DELETE /api/history ──────────────────────────────────────────────────────
router.delete('/', requireAuth, (req, res) => {
  db.prepare('DELETE FROM history WHERE user_id = ?').run(req.user.id);
  return res.json({ message: 'Historial eliminado exitosamente.' });
});

// ─── DELETE /api/history/:id ──────────────────────────────────────────────────
router.delete('/:id', requireAuth, (req, res) => {
  const result = db.prepare('DELETE FROM history WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  if (result.changes === 0) return res.status(404).json({ error: 'Registro no encontrado.' });
  return res.json({ message: 'Registro eliminado.' });
});

// ─── GET /api/history/stats ───────────────────────────────────────────────────
router.get('/stats', requireAuth, (req, res) => {
  const totalViews = db.prepare('SELECT COUNT(*) as c FROM history WHERE user_id = ?').get(req.user.id);
  const uniqueDinos = db.prepare('SELECT COUNT(DISTINCT dinosaur_id) as c FROM history WHERE user_id = ?').get(req.user.id);
  const topDino = db.prepare(`
    SELECT d.name, COUNT(*) as views
    FROM history h JOIN dinosaurs d ON d.id = h.dinosaur_id
    WHERE h.user_id = ?
    GROUP BY h.dinosaur_id ORDER BY views DESC LIMIT 1
  `).get(req.user.id);

  const recentActivity = db.prepare(`
    SELECT strftime('%Y-%m-%d', datetime(viewed_at, 'unixepoch')) as day, COUNT(*) as views
    FROM history WHERE user_id = ?
    GROUP BY day ORDER BY day DESC LIMIT 7
  `).all(req.user.id);

  return res.json({ totalViews: totalViews.c, uniqueDinos: uniqueDinos.c, topDino, recentActivity });
});

module.exports = router;
