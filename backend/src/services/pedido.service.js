import crypto from 'node:crypto';
import * as pedidoModel from '../models/pedido.model.js';
import * as servicioModel from '../models/servicio.model.js';
import * as mp from './mercadopago.client.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const ESTADOS = ['pendiente', 'pagado', 'rechazado', 'devuelto', 'revisar', 'cancelado', 'completado'];

// Valida el carrito que manda la página. Solo aceptamos ids y cantidades:
// los nombres y precios los ponemos nosotros desde la base, así nadie puede cambiarlos.
export const validarPedido = (entrada) => {
  if (!entrada || typeof entrada !== 'object' || Array.isArray(entrada)) {
    return { error: 'El cuerpo debe ser un objeto JSON' };
  }

  const { items, comprador } = entrada;
  if (!Array.isArray(items) || items.length === 0) return { error: 'El carrito está vacío' };
  if (items.length > 20) return { error: 'El carrito tiene demasiados servicios' };

  const cantidades = new Map();
  for (const item of items) {
    const id = String(item?.id ?? '').trim();
    const cantidad = Number(item?.cantidad ?? 1);
    if (!id || id.length > 100) return { error: 'Hay un servicio sin id válido' };
    if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > 10) {
      return { error: 'La cantidad de cada servicio debe ser entre 1 y 10' };
    }
    cantidades.set(id, (cantidades.get(id) || 0) + cantidad);
  }
  if ([...cantidades.values()].some(c => c > 10)) return { error: 'La cantidad de cada servicio debe ser entre 1 y 10' };

  if (!comprador || typeof comprador !== 'object') return { error: 'Faltan tus datos: nombre y email' };
  const datosComprador = {};
  for (const [campo, max] of [['nombre', 100], ['email', 150], ['telefono', 40]]) {
    const valor = comprador[campo];
    if (valor === undefined || valor === null || valor === '') continue;
    if (typeof valor !== 'string' || valor.trim().length > max) return { error: `El campo ${campo} no es válido` };
    if (valor.trim()) datosComprador[campo] = valor.trim();
  }
  if (!datosComprador.nombre || !datosComprador.email) return { error: 'Faltan tus datos: nombre y email' };
  if (!EMAIL_RE.test(datosComprador.email)) return { error: 'El email no es válido' };

  return { datos: { cantidades, comprador: datosComprador } };
};

const sinBarraFinal = (url) => String(url || '').replace(/\/+$/, '');

export const crearPedidoService = async (entrada) => {
  const { datos, error } = validarPedido(entrada);
  if (error) return { status: 400, body: { success: false, message: error } };

  if (!mp.mercadoPagoConfigurado()) {
    return { status: 503, body: { success: false, message: 'Los pagos online no están disponibles en este momento. Escribime por WhatsApp.' } };
  }

  // Precios y nombres salen de la base, no del navegador
  const items = [];
  for (const [id, cantidad] of datos.cantidades) {
    const servicio = await servicioModel.getServicioById(id);
    if (!servicio) return { status: 400, body: { success: false, message: `El servicio ${id} ya no está disponible. Actualizá tu carrito.` } };
    items.push({ id, title: servicio.title, unit_price: Number(servicio.price), quantity: cantidad });
  }
  const total = items.reduce((acc, i) => acc + i.unit_price * i.quantity, 0);

  const pedido = await pedidoModel.createPedido({
    items,
    total,
    moneda: 'ARS',
    comprador: datos.comprador,
    estado: 'pendiente',
    fecha: new Date().toISOString()
  });

  const front = sinBarraFinal(process.env.FRONTEND_URL);
  const back = sinBarraFinal(process.env.BACKEND_URL);
  const volver = (resultado) => `${front}/pages/Carrito/Carrito.html?pago=${resultado}`;

  const preferencia = {
    items: items.map(i => ({ id: i.id, title: i.title, quantity: i.quantity, unit_price: i.unit_price, currency_id: 'ARS' })),
    payer: { name: datos.comprador.nombre, email: datos.comprador.email },
    external_reference: pedido.id,
    statement_descriptor: 'BELIZA CASTILLO',
    ...(front && {
      back_urls: { success: volver('aprobado'), pending: volver('pendiente'), failure: volver('rechazado') },
      auto_return: 'approved'
    }),
    ...(back && { notification_url: `${back}/api/pedidos/webhook` })
  };

  try {
    const pref = await mp.crearPreferencia(preferencia, `pedido-${pedido.id}`);
    await pedidoModel.updatePedido(pedido.id, { mp_preferencia: pref.id });
    return { status: 201, body: { success: true, data: { id: pedido.id, total, init_point: pref.init_point } } };
  } catch (err) {
    console.error(err);
    await pedidoModel.updatePedido(pedido.id, { estado: 'cancelado', error: 'No se pudo crear el pago en Mercado Pago' });
    return { status: 502, body: { success: false, message: 'No se pudo iniciar el pago. Probá de nuevo o escribime por WhatsApp.' } };
  }
};

// Verifica la firma del aviso de Mercado Pago (si configuraste MP_WEBHOOK_SECRET).
// Formato del header x-signature: "ts=123,v1=hash"
export const firmaValida = ({ firma, requestId, dataId, secreto }) => {
  if (!secreto) return true;
  if (!firma || !dataId) return false;
  const partes = Object.fromEntries(String(firma).split(',').map(p => p.split('=').map(s => s.trim())));
  if (!partes.ts || !partes.v1) return false;
  const id = /^[a-z0-9]+$/i.test(dataId) ? String(dataId).toLowerCase() : String(dataId);
  let manifiesto = `id:${id};`;
  if (requestId) manifiesto += `request-id:${requestId};`;
  manifiesto += `ts:${partes.ts};`;
  const esperado = crypto.createHmac('sha256', secreto).update(manifiesto).digest('hex');
  const a = Buffer.from(esperado);
  const b = Buffer.from(String(partes.v1));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

const estadoDesdePago = (status) => ({
  approved: 'pagado',
  rejected: 'rechazado',
  cancelled: 'rechazado',
  refunded: 'devuelto',
  charged_back: 'devuelto'
}[status] || 'pendiente');

// Mercado Pago avisa acá cada vez que cambia un pago.
export const webhookService = async ({ query = {}, body = {}, headers = {} }) => {
  const tipo = body.type || body.topic || query.type || query.topic;
  const pagoId = body.data?.id || query['data.id'] || query.id;
  if (tipo !== 'payment' || !pagoId) return { status: 200, body: { success: true, message: 'Aviso ignorado' } };

  if (!firmaValida({
    firma: headers['x-signature'],
    requestId: headers['x-request-id'],
    dataId: query['data.id'] || pagoId,
    secreto: process.env.MP_WEBHOOK_SECRET
  })) {
    return { status: 401, body: { success: false, message: 'Firma inválida' } };
  }

  // Lo que vale es lo que dice Mercado Pago al consultarle el pago
  const pago = await mp.obtenerPago(pagoId);
  const pedido = pago.external_reference ? await pedidoModel.getPedidoById(pago.external_reference) : null;
  if (!pedido) return { status: 200, body: { success: true, message: 'Pedido no encontrado' } };

  let estado = estadoDesdePago(pago.status);
  // Si cobraron menos de lo que corresponde, o en otra moneda, lo dejamos para revisar a mano
  if (estado === 'pagado' && (Number(pago.transaction_amount) < pedido.total || (pago.currency_id && pago.currency_id !== 'ARS'))) {
    estado = 'revisar';
  }

  // Un pedido ya marcado a mano como completado no vuelve atrás
  if (pedido.estado !== 'completado') {
    await pedidoModel.updatePedido(pedido.id, {
      estado,
      mp_pago: String(pago.id),
      mp_estado: pago.status,
      actualizado: new Date().toISOString()
    });
  }
  return { status: 200, body: { success: true } };
};

export const listarPedidosService = async () => {
  const pedidos = await pedidoModel.getPedidos();
  return { status: 200, body: { success: true, data: pedidos, count: pedidos.length } };
};

export const obtenerPedidoService = async (id) => {
  const pedido = await pedidoModel.getPedidoById(id);
  if (!pedido) return { status: 404, body: { success: false, message: `Pedido con ID ${id} no encontrado` } };
  return { status: 200, body: { success: true, data: pedido } };
};

// La administradora puede marcar un pedido, por ejemplo "completado" cuando ya hizo la sesión
export const actualizarEstadoService = async (id, estado) => {
  if (!ESTADOS.includes(estado)) {
    return { status: 400, body: { success: false, message: `Estado no válido. Opciones: ${ESTADOS.join(', ')}` } };
  }
  const pedido = await pedidoModel.getPedidoById(id);
  if (!pedido) return { status: 404, body: { success: false, message: `Pedido con ID ${id} no encontrado` } };
  await pedidoModel.updatePedido(id, { estado, actualizado: new Date().toISOString() });
  return { status: 200, body: { success: true, message: 'Pedido actualizado' } };
};
