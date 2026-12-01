// ============================================================
// waitlist.routes.js — Rutas PT-7 Lista de Espera
// AGENTS.md v1.3 | RF-16, RF-17
// Protegidas con JWT (authenticateToken) + RBAC (authorizeRoles)
// ADMIN, PROFESIONAL y CLIENTE tienen acceso (§7.1)
// ============================================================

import { Router } from 'express';
import { authenticateToken } from '../middlewares/auth.js';
import { authorizeRoles } from '../middlewares/rbac.js';
import { getWaitlist, createWaitlistEntry, updateWaitlistEntry } from '../services/waitlist.service.js';

const router = Router();

// GET /api/waitlist — Consultar lista de espera
router.get(
  '/waitlist',
  authenticateToken,
  authorizeRoles('ADMIN', 'PROFESIONAL', 'CLIENTE'),
  async (req, res, next) => {
    try {
      const list = await getWaitlist(req.query);
      return res.status(200).json(list);
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/waitlist — Inscribirse en lista de espera (PT-7)
router.post(
  '/waitlist',
  authenticateToken,
  authorizeRoles('ADMIN', 'PROFESIONAL', 'CLIENTE'),
  async (req, res, next) => {
    try {
      const ipAddress = req.ip || req.socket?.remoteAddress || null;
      const entry = await createWaitlistEntry(req.body, req.user, ipAddress);
      return res.status(201).json(entry);
    } catch (err) {
      next(err);
    }
  }
);

// PATCH /api/waitlist/:id — Ofertar cupo, aceptar o cancelar espera
router.patch(
  '/waitlist/:id',
  authenticateToken,
  authorizeRoles('ADMIN', 'PROFESIONAL', 'CLIENTE'),
  async (req, res, next) => {
    try {
      const ipAddress = req.ip || req.socket?.remoteAddress || null;
      const entry = await updateWaitlistEntry(req.params.id, req.body, req.user, ipAddress);
      return res.status(200).json(entry);
    } catch (err) {
      next(err);
    }
  }
);

export default router;
