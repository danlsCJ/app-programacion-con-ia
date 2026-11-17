import { Router } from 'express';
import { query } from '../config/db.js';

const router = Router();

router.get('/health', async (req, res, next) => {
  try {
    const result = await query('SELECT NOW() AS server_time');
    res.status(200).json({
      status: 'OK',
      database: 'CONNECTED',
      timestamp: result.rows[0].server_time
    });
  } catch (error) {
    error.statusCode = 500;
    error.code = 'DB_CONNECTION_ERROR';
    error.message = 'No se pudo conectar con la base de datos PostgreSQL.';
    next(error);
  }
});

export default router;
