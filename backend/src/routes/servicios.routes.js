import { Router } from 'express';
import {
  getAllServicios,
  getServicioById,
  createServicio,
  updateServicio,
  deleteServicio
} from '../controllers/servicio.controller.js';
import { authentication } from '../middlewares/auth.middleware.js';

const router = Router();

// Públicas: cualquier visitante puede ver los servicios
router.get('/', getAllServicios);
router.get('/:id', getServicioById);

// Solo la administradora (con token)
router.post('/', authentication, createServicio);
router.put('/:id', authentication, updateServicio);
router.delete('/:id', authentication, deleteServicio);

export default router;
