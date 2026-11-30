import { Router } from 'express';
import { login } from '../controllers/auth.controller.js';
import { rateLimit } from '../middlewares/rateLimit.middleware.js';

const router = Router();

// POST /auth/login (máximo 10 intentos cada 15 minutos por IP, para frenar a quien quiera adivinar la contraseña)
router.post('/login', rateLimit({ max: 10 }), login);

export default router;
