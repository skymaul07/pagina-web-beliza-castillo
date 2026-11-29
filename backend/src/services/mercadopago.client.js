// Conexión mínima con la API de Mercado Pago (Checkout Pro), sin librerías extra.
// Docs: https://www.mercadopago.com.ar/developers/es/docs/checkout-pro
const API = 'https://api.mercadopago.com';

export const mercadoPagoConfigurado = () => Boolean(process.env.MP_ACCESS_TOKEN);

const pedir = async (metodo, ruta, body, extraHeaders = {}) => {
  const res = await fetch(API + ruta, {
    method: metodo,
    headers: {
      Authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}`,
      'Content-Type': 'application/json',
      ...extraHeaders
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(`Mercado Pago respondió ${res.status}: ${json.message || 'error'}`);
    error.status = res.status;
    throw error;
  }
  return json;
};

// Crea el link de pago. Devuelve { id, init_point, ... }
// La idempotency key evita cobrar dos veces si el pedido se reintenta.
export const crearPreferencia = (preferencia, idempotencyKey) =>
  pedir('POST', '/checkout/preferences', preferencia, idempotencyKey ? { 'X-Idempotency-Key': idempotencyKey } : {});

// Consulta un pago directamente a Mercado Pago (nunca confiamos en lo que llega en el aviso)
export const obtenerPago = (id) => pedir('GET', `/v1/payments/${encodeURIComponent(id)}`);
