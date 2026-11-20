// ============================================================
// appointments.routes.js — Rutas PT-3
// Integrante 2 | AGENTS.md v1.3 | RF-06, RF-07, RF-08
// Protegidas con JWT (authenticateToken) + RBAC (authorizeRoles)
// ADMIN, PROFESIONAL y CLIENTE pueden crear citas (§7.1)
// ============================================================

import { Router } from 'express';
import { authenticateToken } from '../middlewares/auth.js';
import { authorizeRoles } from '../middlewares/rbac.js';
import { createAppointment, getAppointmentById } from '../services/appointments.service.js';

const router = Router();

// ─────────────────────────────────────────────────────────────
// POST /api/appointments — Crear cita (PT-3)
// RF-06: estado inicial PENDIENTE_PAGO, TTL 10 min
// RF-07: rechaza traslape con 409
// ─────────────────────────────────────────────────────────────
router.post(
  '/appointments',
  authenticateToken,
  authorizeRoles('ADMIN', 'PROFESIONAL', 'CLIENTE'),
  async (req, res, next) => {
    try {
      const userId = req.user.id;
      const ipAddress = req.ip || req.socket?.remoteAddress || null;
      const appointment = await createAppointment(req.body, userId, ipAddress);
      return res.status(201).json(appointment);
    } catch (err) {
      next(err);
    }
  }
);

// ─────────────────────────────────────────────────────────────
// GET /api/appointments/:id — Obtener cita por ID (PT-4 wizard)
// ─────────────────────────────────────────────────────────────
router.get(
  '/appointments/:id',
  authenticateToken,
  authorizeRoles('ADMIN', 'PROFESIONAL', 'CLIENTE'),
  async (req, res, next) => {
    try {
      const appointment = await getAppointmentById(req.params.id);
      return res.status(200).json(appointment);
    } catch (err) {
      next(err);
    }
  }
);

export default router;
