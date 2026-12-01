// ============================================================
// appointments.routes.js — Rutas PT-3
// Integrante 2 | AGENTS.md v1.3 | RF-06, RF-07, RF-08
// Protegidas con JWT (authenticateToken) + RBAC (authorizeRoles)
// ADMIN, PROFESIONAL y CLIENTE pueden crear citas (§7.1)
// ============================================================

import { Router } from 'express';
import { authenticateToken } from '../middlewares/auth.js';
import { authorizeRoles } from '../middlewares/rbac.js';
import { createAppointment, getAppointmentById, getAppointments, updateAppointment } from '../services/appointments.service.js';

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
// DEF-BACKEND-404: GET /api/appointments - listado con filtros
// Debe ir ANTES de /:id para que Express no lo tome como id
router.get(
    '/appointments',
    authenticateToken,
    authorizeRoles('ADMIN', 'PROFESIONAL', 'CLIENTE'),
    async (req, res, next) => {
        try {
            const appointments = await getAppointments(req.query);
            return res.status(200).json(appointments);
        } catch (err) {
            next(err);
        }
    }
);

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

// ─────────────────────────────────────────────────────────────
// PATCH /api/appointments/:id — Actualizar cita (PT-5 Check-in / No-Show, PT-6)
// RBAC §7.1: Solo ADMIN y PROFESIONAL (CLIENTE recibe 403)
// ─────────────────────────────────────────────────────────────
router.patch(
    '/appointments/:id',
    authenticateToken,
    authorizeRoles('ADMIN', 'PROFESIONAL'),
    async (req, res, next) => {
        try {
            const userId = req.user.id;
            const ipAddress = req.ip || req.socket?.remoteAddress || null;
            const appointment = await updateAppointment(req.params.id, req.body, userId, ipAddress);
            return res.status(200).json(appointment);
        } catch (err) {
            next(err);
        }
    }
);

export default router;
