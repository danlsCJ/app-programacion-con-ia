import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query } from '../config/db.js';
import { logAudit } from '../services/audit.service.js';

const router = Router();

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const ipAddress = req.ip || req.socket?.remoteAddress || null;

    if (!email || !password) {
      return res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Debes ingresar correo y contraseña.'
        }
      });
    }

    // Consulta parametrizada (previene SQL Injection)
    const result = await query(
      'SELECT id, nombre, email, password_hash, rol, no_show_count, activo FROM users WHERE email = $1',
      [email.trim().toLowerCase()]
    );

    const user = result.rows[0];

    if (!user || !user.activo) {
      await logAudit({
        userId: null,
        accion: 'LOGIN_FALLIDO',
        tablaAfectada: 'users',
        registroId: 'desconocido',
        valoresNuevos: { email_intento: email, motivo: 'Usuario no encontrado o inactivo' },
        ipAddress
      });

      return res.status(401).json({
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Credenciales inválidas. Verifica tu correo y contraseña.'
        }
      });
    }

    const passwordMatch = await bcrypt.compare(password, user.password_hash);

    if (!passwordMatch) {
      await logAudit({
        userId: user.id,
        accion: 'LOGIN_FALLIDO',
        tablaAfectada: 'users',
        registroId: user.id,
        valoresNuevos: { motivo: 'Contraseña incorrecta' },
        ipAddress
      });

      return res.status(401).json({
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Credenciales inválidas. Verifica tu correo y contraseña.'
        }
      });
    }

    const tokenPayload = {
      id: user.id,
      nombre: user.nombre,
      email: user.email,
      rol: user.rol
    };

    const token = jwt.sign(tokenPayload, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || '2h'
    });

    await logAudit({
      userId: user.id,
      accion: 'LOGIN_EXITOSO',
      tablaAfectada: 'users',
      registroId: user.id,
      valoresNuevos: { rol: user.rol },
      ipAddress
    });

    // Nunca se devuelve password_hash
    res.status(200).json({
      token,
      user: {
        id: user.id,
        nombre: user.nombre,
        email: user.email,
        rol: user.rol,
        no_show_count: user.no_show_count
      }
    });
  } catch (error) {
    next(error);
  }
});

router.post('/logout', (req, res) => {
  res.status(200).json({ message: 'Sesión cerrada correctamente.' });
});

export default router;
