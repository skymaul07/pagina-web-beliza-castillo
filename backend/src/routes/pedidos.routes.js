import { Router } from 'express';
import { crearPedido, webhook, listarPedidos, obtenerPedido, actualizarEstado } from '../controllers/pedido.controller.js';
import { authentication } from '../middlewares/auth.middleware.js';
import { rateLimit } from '../middlewares/rateLimit.middleware.js';

const router = Router();

// Público
router.post('/', rateLimit({ max: 10 }), crearPedido);
router.post('/webhook', webhook);

// Solo la administradora
router.get('/', authentication, listarPedidos);
router.get('/:id', authentication, obtenerPedido);
router.patch('/:id', authentication, actualizarEstado);

export default router;
