// ============================================================
// services.routes.js — Rutas PT-2 Catálogo de Servicios
// AGENTS.md v1.3 | RF-04, RF-05
// Protegidas con JWT (authenticateToken) + RBAC (authorizeRoles)
// ============================================================

import { Router } from 'express';
import { authenticateToken } from '../middlewares/auth.js';
import { authorizeRoles } from '../middlewares/rbac.js';
import { getServices, createService, updateService } from '../services/services.service.js';

const router = Router();

// GET /api/services — Consultar servicios (PT-2 y wizard PT-3)
router.get(
  '/services',
  authenticateToken,
  authorizeRoles('ADMIN', 'PROFESIONAL', 'CLIENTE'),
  async (req, res, next) => {
    try {
      const services = await getServices(req.query, req.user);
      return res.status(200).json(services);
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/services — Crear servicio (PT-2)
// RBAC §7.1: Solo ADMIN y PROFESIONAL (CLIENTE recibe 403)
router.post(
  '/services',
  authenticateToken,
  authorizeRoles('ADMIN', 'PROFESIONAL'),
  async (req, res, next) => {
    try {
      const ipAddress = req.ip || req.socket?.remoteAddress || null;
      const service = await createService(req.body, req.user, ipAddress);
      return res.status(201).json(service);
    } catch (err) {
      next(err);
    }
  }
);

// PATCH /api/services/:id — Editar o desactivar servicio (PT-2)
// RBAC §7.1: Solo ADMIN y PROFESIONAL (CLIENTE recibe 403)
router.patch(
  '/services/:id',
  authenticateToken,
  authorizeRoles('ADMIN', 'PROFESIONAL'),
  async (req, res, next) => {
    try {
      const ipAddress = req.ip || req.socket?.remoteAddress || null;
      const service = await updateService(req.params.id, req.body, req.user, ipAddress);
      return res.status(200).json(service);
    } catch (err) {
      next(err);
    }
  }
);

export default router;
