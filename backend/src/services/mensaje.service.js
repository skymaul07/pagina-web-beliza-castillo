import * as mensajeModel from '../models/mensaje.model.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LIMITES = { nombre: 100, email: 150, telefono: 40, servicio: 150, mensaje: 3000 };

// Valida el formulario de contacto. Devuelve { datos } o { error }.
export const validarMensaje = (entrada) => {
  if (!entrada || typeof entrada !== 'object' || Array.isArray(entrada)) {
    return { error: 'El cuerpo debe ser un objeto JSON' };
  }

  const datos = {};
  for (const campo of Object.keys(LIMITES)) {
    const valor = entrada[campo];
    if (valor === undefined || valor === null || valor === '') continue;
    if (typeof valor !== 'string') return { error: `El campo ${campo} debe ser texto` };
    const limpio = valor.trim();
    if (limpio.length > LIMITES[campo]) {
      return { error: `El campo ${campo} supera los ${LIMITES[campo]} caracteres` };
    }
    if (limpio) datos[campo] = limpio;
  }

  const faltan = ['nombre', 'email', 'mensaje'].filter(c => !datos[c]);
  if (faltan.length) return { error: `Faltan campos obligatorios: ${faltan.join(', ')}` };
  if (!EMAIL_RE.test(datos.email)) return { error: 'El email no es válido' };

  return { datos };
};

export const crearMensajeService = async (entrada) => {
  // Campo trampa para bots: los humanos no lo ven, así que debería llegar vacío.
  // Si viene completo respondemos "ok" sin guardar nada.
  if (entrada?.sitio_web) {
    return { status: 201, body: { success: true, message: '¡Gracias! Te respondo a la brevedad.' } };
  }

  const { datos, error } = validarMensaje(entrada);
  if (error) return { status: 400, body: { success: false, message: error } };

  await mensajeModel.createMensaje({ ...datos, fecha: new Date().toISOString(), leido: false });
  return { status: 201, body: { success: true, message: '¡Gracias! Te respondo a la brevedad.' } };
};

export const listarMensajesService = async () => {
  const mensajes = await mensajeModel.getMensajes();
  return {
    status: 200,
    body: { success: true, data: mensajes, count: mensajes.length, sinLeer: mensajes.filter(m => !m.leido).length }
  };
};

export const marcarLeidoService = async (id, leido) => {
  const mensaje = await mensajeModel.getMensajeById(id);
  if (!mensaje) return { status: 404, body: { success: false, message: `Mensaje con ID ${id} no encontrado` } };
  await mensajeModel.updateMensaje(id, { leido: leido !== false });
  return { status: 200, body: { success: true, message: 'Mensaje actualizado' } };
};

export const eliminarMensajeService = async (id) => {
  const mensaje = await mensajeModel.getMensajeById(id);
  if (!mensaje) return { status: 404, body: { success: false, message: `Mensaje con ID ${id} no encontrado` } };
  await mensajeModel.deleteMensaje(id);
  return { status: 200, body: { success: true, message: 'Mensaje eliminado' } };
};
