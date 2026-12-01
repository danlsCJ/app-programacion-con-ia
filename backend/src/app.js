import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import healthRoutes from './routes/health.routes.js';
import authRoutes from './routes/auth.routes.js';
import appointmentsRoutes from './routes/appointments.routes.js';
import paymentsRoutes from './routes/payments.routes.js';
import schedulesRoutes from './routes/schedules.routes.js';
import waitlistRoutes from './routes/waitlist.routes.js';
import servicesRoutes from './routes/services.routes.js';
import { errorHandler } from './middlewares/errorHandler.js';

dotenv.config();

const app = express();

app.use(
  cors({
    origin: process.env.CORS_ORIGIN || 'http://localhost:5500',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization']
  })
);

app.use(express.json());

app.use('/api', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api', appointmentsRoutes);
app.use('/api', paymentsRoutes);
app.use('/api', schedulesRoutes);
app.use('/api', waitlistRoutes);
app.use('/api', servicesRoutes);

app.use((req, res) => {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: `La ruta ${req.method} ${req.originalUrl} no existe.`
    }
  });
});

app.use(errorHandler);

export default app;
