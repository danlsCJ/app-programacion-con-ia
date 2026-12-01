// ============================================================
// schedules.routes.js — Rutas PT-1 Horarios y Bloqueos
// AGENTS.md v1.3 | RF-01, RF-02, RF-03
// Protegidas con JWT (authenticateToken) + RBAC (authorizeRoles)
// ============================================================

import { Router } from 'express';
import { authenticateToken } from '../middlewares/auth.js';
import { authorizeRoles } from '../middlewares/rbac.js';
import { createSchedule, getSchedules } from '../services/schedules.service.js';

const router = Router();

// GET /api/schedules — Consultar horarios/jornadas (con filtro opcional professional_id)
router.get(
  '/schedules',
  authenticateToken,
  authorizeRoles('ADMIN', 'PROFESIONAL', 'CLIENTE'),
  async (req, res, next) => {
    try {
      const schedules = await getSchedules(req.query);
      return res.status(200).json(schedules);
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/schedules — Crear jornada o bloqueo (PT-1)
// RBAC §7.1: Solo ADMIN y PROFESIONAL (CLIENTE recibe 403)
router.post(
  '/schedules',
  authenticateToken,
  authorizeRoles('ADMIN', 'PROFESIONAL'),
  async (req, res, next) => {
    try {
      const ipAddress = req.ip || req.socket?.remoteAddress || null;
      const schedule = await createSchedule(req.body, req.user, ipAddress);
      return res.status(201).json(schedule);
    } catch (err) {
      next(err);
    }
  }
);

export default router;
