import * as mensajeService from '../services/mensaje.service.js';

const responder = (fn) => async (req, res, next) => {
  try {
    const { status, body } = await fn(req);
    res.status(status).json(body);
  } catch (error) {
    next(error);
  }
};

// POST /api/contacto (público)
export const crearMensaje = responder(req => mensajeService.crearMensajeService(req.body));

// GET /api/contacto (administradora)
export const listarMensajes = responder(() => mensajeService.listarMensajesService());

// PATCH /api/contacto/:id  body: { "leido": true }
export const marcarLeido = responder(req => mensajeService.marcarLeidoService(req.params.id, req.body?.leido));

// DELETE /api/contacto/:id
export const eliminarMensaje = responder(req => mensajeService.eliminarMensajeService(req.params.id));
