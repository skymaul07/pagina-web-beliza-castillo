import { Router } from 'express';
import { crearMensaje, listarMensajes, marcarLeido, eliminarMensaje } from '../controllers/mensaje.controller.js';
import { authentication } from '../middlewares/auth.middleware.js';
import { rateLimit } from '../middlewares/rateLimit.middleware.js';

const router = Router();

// Público: el formulario de Contacto (máximo 5 envíos cada 15 minutos por IP)
router.post('/', rateLimit({ max: 5 }), crearMensaje);

// Solo la administradora
router.get('/', authentication, listarMensajes);
router.patch('/:id', authentication, marcarLeido);
router.delete('/:id', authentication, eliminarMensaje);

export default router;
