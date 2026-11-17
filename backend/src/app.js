const express = require('express');
const cors = require('cors');
require('dotenv').config();

const healthRoutes = require('./routes/health.routes');
const errorHandler = require('./middlewares/errorHandler');

const app = express();

// Configuración CORS estricta según CORS_ORIGIN
app.use(
  cors({
    origin: process.env.CORS_ORIGIN || 'http://127.0.0.1:5500',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization']
  })
);

app.use(express.json());

// Rutas base
app.use('/api', healthRoutes);

// Ruta 404 para endpoints no existentes
app.use((req, res) => {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: `La ruta ${req.method} ${req.originalUrl} no existe.`
    }
  });
});

// Manejador centralizado de errores
app.use(errorHandler);

module.exports = app;
