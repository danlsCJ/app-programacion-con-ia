import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import healthRoutes from './routes/health.routes.js';
import authRoutes from './routes/auth.routes.js';
import { errorHandler } from './middlewares/errorHandler.js';

dotenv.config();

const app = express();

// Configuración de CORS estricto según CORS_ORIGIN
app.use(
  cors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:5500',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization']
  })
);

app.use(express.json());

// Endpoints base de Iteración 0
app.use('/api', healthRoutes);
app.use('/api/auth', authRoutes);

// Manejo de rutas inexistentes (404) con formato estándar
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

export default app;
