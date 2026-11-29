import express from 'express';
import cors from 'cors';

import authRouter from './routes/auth.routes.js';
import serviciosRouter from './routes/servicios.routes.js';
import contactoRouter from './routes/contacto.routes.js';
import pedidosRouter from './routes/pedidos.routes.js';

export const createApp = () => {
  const app = express();
  // Render pone un proxy delante: así req.ip es la IP real del visitante (para el límite de envíos)
  app.set('trust proxy', 1);

  // ==========================================
  // MIDDLEWARES GLOBALES
  // ==========================================
  const origins = (process.env.CORS_ORIGINS || '')
    .split(',')
    .map(o => o.trim())
    .filter(Boolean);
  // Si no hay orígenes configurados, se permite cualquiera (útil en desarrollo)
  app.use(cors(origins.length ? { origin: origins } : {}));
  app.use(express.json({ limit: '20kb' }));

  // ==========================================
  // RUTAS
  // ==========================================
  app.get('/', (req, res) => {
    res.json({ message: '🔮 API de Beliza Castillo - Tarot y Coaching', status: 'online' });
  });

  app.use('/auth', authRouter);
  app.use('/api/servicios', serviciosRouter);
  app.use('/api/contacto', contactoRouter);
  app.use('/api/pedidos', pedidosRouter);

  // ==========================================
  // 404
  // ==========================================
  app.use((req, res) => {
    res.status(404).json({
      success: false,
      message: `La ruta ${req.method} ${req.url} no existe en este servidor`
    });
  });

  // ==========================================
  // ERRORES NO CONTROLADOS (no mostramos detalles internos al público)
  // ==========================================
  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ success: false, message: 'El cuerpo de la petición no es un JSON válido' });
    }
    console.error(err);
    res.status(500).json({ success: false, message: 'Error interno del servidor' });
  });

  return app;
};
