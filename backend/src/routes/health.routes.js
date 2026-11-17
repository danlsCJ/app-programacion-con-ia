const express = require('express');
const router = express.Router();
const db = require('../config/db');

router.get('/health', async (req, res, next) => {
  try {
    const result = await db.query('SELECT NOW() AS server_time');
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

module.exports = router;
