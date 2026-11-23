// ============================================================
// payments.routes.js — Rutas PT-4
// Integrante 2 | AGENTS.md v1.3 | RF-09, RF-10, RF-11
// ADMIN, PROFESIONAL y CLIENTE pueden pagar (§7.1)
// ============================================================

import { Router } from 'express';
import { authenticateToken } from '../middlewares/auth.js';
import { authorizeRoles } from '../middlewares/rbac.js';
import { processPayment, getPayments } from '../services/payments.service.js';

const router = Router();

// ─────────────────────────────────────────────────────────────
// POST /api/payments — Procesar pago de seña (PT-4)
// RF-09: valida monto === monto_sena
// RF-10: un solo pago APROBADO por cita
// RF-11: transición a CONFIRMADA en la misma transacción
// ─────────────────────────────────────────────────────────────
router.post(
  '/payments',
  authenticateToken,
  authorizeRoles('ADMIN', 'PROFESIONAL', 'CLIENTE'),
  async (req, res, next) => {
    try {
      const userId = req.user.id;
      const ipAddress = req.ip || req.socket?.remoteAddress || null;
      const result = await processPayment(req.body, userId, ipAddress);
      return res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }
);

// DEF-BACKEND-404: GET /api/payments - listado para anti-duplicado
router.get(
  '/payments',
  authenticateToken,
  authorizeRoles('ADMIN', 'PROFESIONAL', 'CLIENTE'),
  async (req, res, next) => {
    try {
      const payments = await getPayments(req.query);
      return res.status(200).json(payments);
    } catch (err) {
      next(err);
    }
  }
);

export default router;
