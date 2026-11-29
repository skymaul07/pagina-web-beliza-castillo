import * as pedidoService from '../services/pedido.service.js';

const responder = (fn) => async (req, res, next) => {
  try {
    const { status, body } = await fn(req);
    res.status(status).json(body);
  } catch (error) {
    next(error);
  }
};

// POST /api/pedidos (público): crea el pedido y devuelve el link de pago
export const crearPedido = responder(req => pedidoService.crearPedidoService(req.body));

// POST /api/pedidos/webhook (lo llama Mercado Pago)
export const webhook = responder(req => pedidoService.webhookService({ query: req.query, body: req.body, headers: req.headers }));

// Administradora
export const listarPedidos = responder(() => pedidoService.listarPedidosService());
export const obtenerPedido = responder(req => pedidoService.obtenerPedidoService(req.params.id));
export const actualizarEstado = responder(req => pedidoService.actualizarEstadoService(req.params.id, req.body?.estado));
