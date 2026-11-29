import * as servicioService from '../services/servicio.service.js';

// Todas las funciones devuelven { status, body } desde el servicio
const responder = (fn) => async (req, res, next) => {
  try {
    const { status, body } = await fn(req);
    res.status(status).json(body);
  } catch (error) {
    next(error);
  }
};

// GET /api/servicios  (acepta ?category=Lecturas)
export const getAllServicios = responder(req => servicioService.getAllServiciosService(req.query.category));

// GET /api/servicios/:id
export const getServicioById = responder(req => servicioService.getServicioByIdService(req.params.id));

// POST /api/servicios
export const createServicio = responder(req => servicioService.createServicioService(req.body));

// PUT /api/servicios/:id
export const updateServicio = responder(req => servicioService.updateServicioService(req.params.id, req.body));

// DELETE /api/servicios/:id
export const deleteServicio = responder(req => servicioService.deleteServicioService(req.params.id));
