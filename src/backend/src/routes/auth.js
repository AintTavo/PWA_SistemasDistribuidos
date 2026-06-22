'use strict';

const express = require('express');
const { body, query, validationResult } = require('express-validator');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const db = require('../db/database');
const { signToken, requireAuth } = require('../middleware/auth');
const { sendVerificationEmail, sendPasswordResetEmail } = require('../utils/mailer');

const router = express.Router();

// ─── Validation helpers ───────────────────────────────────────────────────────
const handleValidation = (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(422).json({ error: errors.array()[0].msg, errors: errors.array() });
  }
  return null;
};

// ─── POST /api/auth/register ──────────────────────────────────────────────────
router.post(
  '/register',
  [
    body('username')
      .trim().isLength({ min: 3, max: 30 }).withMessage('El usuario debe tener entre 3 y 30 caracteres.')
      .matches(/^[a-zA-Z0-9_]+$/).withMessage('El usuario solo puede contener letras, números y guiones bajos.'),
    body('email')
      .normalizeEmail().isEmail().withMessage('Correo electrónico inválido.'),
    body('password')
      .isLength({ min: 8 }).withMessage('La contraseña debe tener al menos 8 caracteres.')
      .matches(/[A-Z]/).withMessage('La contraseña debe contener al menos una mayúscula.')
      .matches(/[0-9]/).withMessage('La contraseña debe contener al menos un número.')
  ],
  async (req, res) => {
    const err = handleValidation(req, res);
    if (err) return;

    const { username, email, password } = req.body;

    try {
      // Check duplicates
      const existingEmail = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
      if (existingEmail) return res.status(409).json({ error: 'Este correo ya está registrado.' });

      const existingUser = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
      if (existingUser) return res.status(409).json({ error: 'Este nombre de usuario ya está en uso.' });

      const passwordHash = await bcrypt.hash(password, 12);
      const verificationToken = uuidv4();
      const tokenExpires = Date.now() + 24 * 60 * 60 * 1000; // 24h

      const result = db.prepare(`
        INSERT INTO users (username, email, password_hash, verification_token, verification_token_expires)
        VALUES (?, ?, ?, ?, ?)
      `).run(username, email, passwordHash, verificationToken, tokenExpires);

      // Send verification email (don't block response on failure)
      try {
        await sendVerificationEmail(email, username, verificationToken);
      } catch (mailErr) {
        console.error('[MAIL] Error enviando verificación:', mailErr.message);
      }

      return res.status(201).json({
        message: 'Cuenta creada exitosamente. Revisa tu correo para verificar tu cuenta.',
        userId: result.lastInsertRowid
      });
    } catch (e) {
      console.error('[AUTH] Register error:', e);
      return res.status(500).json({ error: 'Error interno del servidor.' });
    }
  }
);

// ─── GET /api/auth/verify-email ───────────────────────────────────────────────
router.get(
  '/verify-email',
  [query('token').notEmpty().withMessage('Token requerido.')],
  (req, res) => {
    const err = handleValidation(req, res);
    if (err) return;

    const { token } = req.query;
    const user = db.prepare('SELECT id, verification_token_expires, is_verified FROM users WHERE verification_token = ?').get(token);

    if (!user) {
      return res.redirect('/?verified=invalid');
    }
    if (user.is_verified) {
      return res.redirect('/?verified=already');
    }
    if (Date.now() > user.verification_token_expires) {
      return res.redirect('/?verified=expired');
    }

    db.prepare(`
      UPDATE users SET is_verified = 1, verification_token = NULL, verification_token_expires = NULL, updated_at = unixepoch()
      WHERE id = ?
    `).run(user.id);

    return res.redirect('/?verified=success');
  }
);

// ─── POST /api/auth/resend-verification ──────────────────────────────────────
router.post(
  '/resend-verification',
  [body('email').normalizeEmail().isEmail().withMessage('Correo inválido.')],
  async (req, res) => {
    const err = handleValidation(req, res);
    if (err) return;

    const { email } = req.body;
    const user = db.prepare('SELECT id, username, is_verified FROM users WHERE email = ?').get(email);

    // Always return 200 to prevent user enumeration
    if (!user || user.is_verified) {
      return res.json({ message: 'Si el correo existe y no está verificado, recibirás un nuevo enlace.' });
    }

    const newToken = uuidv4();
    const newExpires = Date.now() + 24 * 60 * 60 * 1000;

    db.prepare('UPDATE users SET verification_token = ?, verification_token_expires = ? WHERE id = ?')
      .run(newToken, newExpires, user.id);

    try {
      await sendVerificationEmail(email, user.username, newToken);
    } catch (mailErr) {
      console.error('[MAIL] Error reenviando:', mailErr.message);
    }

    return res.json({ message: 'Si el correo existe y no está verificado, recibirás un nuevo enlace.' });
  }
);

// ─── POST /api/auth/login ─────────────────────────────────────────────────────
router.post(
  '/login',
  [
    body('email').normalizeEmail().isEmail().withMessage('Correo inválido.'),
    body('password').notEmpty().withMessage('Contraseña requerida.')
  ],
  async (req, res) => {
    const err = handleValidation(req, res);
    if (err) return;

    const { email, password } = req.body;

    try {
      const user = db.prepare('SELECT id, username, email, password_hash, is_verified FROM users WHERE email = ?').get(email);

      if (!user) {
        return res.status(401).json({ error: 'Correo o contraseña incorrectos.' });
      }

      const valid = await bcrypt.compare(password, user.password_hash);
      if (!valid) {
        return res.status(401).json({ error: 'Correo o contraseña incorrectos.' });
      }

      if (!user.is_verified) {
        return res.status(403).json({
          error: 'Cuenta no verificada. Revisa tu correo.',
          code: 'EMAIL_NOT_VERIFIED'
        });
      }

      const token = signToken({ id: user.id, username: user.username, email: user.email });

      return res.json({
        token,
        user: { id: user.id, username: user.username, email: user.email }
      });
    } catch (e) {
      console.error('[AUTH] Login error:', e);
      return res.status(500).json({ error: 'Error interno del servidor.' });
    }
  }
);

// ─── GET /api/auth/me ─────────────────────────────────────────────────────────
router.get('/me', requireAuth, (req, res) => {
  const user = db.prepare('SELECT id, username, email, created_at FROM users WHERE id = ?').get(req.user.id);
  if (!user) return res.status(404).json({ error: 'Usuario no encontrado.' });
  return res.json({ user });
});

// ─── POST /api/auth/forgot-password ──────────────────────────────────────────
router.post(
  '/forgot-password',
  [body('email').normalizeEmail().isEmail().withMessage('Correo inválido.')],
  async (req, res) => {
    const err = handleValidation(req, res);
    if (err) return;

    const { email } = req.body;
    const user = db.prepare('SELECT id, username FROM users WHERE email = ?').get(email);

    if (user) {
      const token = uuidv4();
      const expires = Date.now() + 3600 * 1000; // 1h
      db.prepare('UPDATE users SET password_reset_token = ?, password_reset_expires = ? WHERE id = ?')
        .run(token, expires, user.id);
      try {
        await sendPasswordResetEmail(email, user.username, token);
      } catch (e) {
        console.error('[MAIL] Error reset:', e.message);
      }
    }

    return res.json({ message: 'Si el correo existe, recibirás instrucciones para restablecer tu contraseña.' });
  }
);

// ─── POST /api/auth/reset-password ───────────────────────────────────────────
router.post(
  '/reset-password',
  [
    body('token').notEmpty().withMessage('Token requerido.'),
    body('password').isLength({ min: 8 }).withMessage('La contraseña debe tener al menos 8 caracteres.')
      .matches(/[A-Z]/).withMessage('La contraseña debe contener al menos una mayúscula.')
      .matches(/[0-9]/).withMessage('La contraseña debe contener al menos un número.')
  ],
  async (req, res) => {
    const err = handleValidation(req, res);
    if (err) return;

    const { token, password } = req.body;
    const user = db.prepare('SELECT id, password_reset_expires FROM users WHERE password_reset_token = ?').get(token);

    if (!user || Date.now() > user.password_reset_expires) {
      return res.status(400).json({ error: 'Token inválido o expirado.' });
    }

    const hash = await bcrypt.hash(password, 12);
    db.prepare('UPDATE users SET password_hash = ?, password_reset_token = NULL, password_reset_expires = NULL, updated_at = unixepoch() WHERE id = ?')
      .run(hash, user.id);

    return res.json({ message: 'Contraseña restablecida exitosamente.' });
  }
);

module.exports = router;
