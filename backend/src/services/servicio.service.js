import * as servicioModel from '../models/servicio.model.js';

const CAMPOS = ['title', 'category', 'price', 'image', 'description', 'hotmart'];

// Valida los datos y devuelve { datos, error }.
// Con parcial = true (al editar) los campos son opcionales.
export const validarServicio = (entrada, parcial = false) => {
  if (!entrada || typeof entrada !== 'object' || Array.isArray(entrada)) {
    return { error: 'El cuerpo debe ser un objeto JSON' };
  }

  const desconocidos = Object.keys(entrada).filter(k => !CAMPOS.includes(k));
  if (desconocidos.length) {
    return { error: `Campos no permitidos: ${desconocidos.join(', ')}` };
  }

  const datos = {};
  for (const campo of ['title', 'category', 'image', 'description', 'hotmart']) {
    if (entrada[campo] === undefined) continue;
    if (typeof entrada[campo] !== 'string' || !entrada[campo].trim()) {
      return { error: `El campo ${campo} debe ser un texto no vacío` };
    }
    datos[campo] = entrada[campo].trim();
  }

  if (entrada.price !== undefined) {
    const precio = Number(entrada.price);
    if (!Number.isFinite(precio) || precio <= 0) {
      return { error: 'El precio debe ser un número mayor a 0' };
    }
    datos.price = precio;
  }

  if (!parcial) {
    const faltan = ['title', 'category', 'price'].filter(c => datos[c] === undefined);
    if (faltan.length) return { error: `Faltan campos obligatorios: ${faltan.join(', ')}` };
  } else if (Object.keys(datos).length === 0) {
    return { error: 'No se envió ningún campo para actualizar' };
  }

  return { datos };
};

export const getAllServiciosService = async (category) => {
  let servicios = await servicioModel.getAllServicios();
  if (category) {
    servicios = servicios.filter(s => s.category?.toLowerCase() === String(category).toLowerCase());
  }
  // Orden estable: por id numérico si lo tienen, si no por título
  servicios.sort((a, b) => (Number(a.id) - Number(b.id)) || String(a.title).localeCompare(String(b.title)));
  return { status: 200, body: { success: true, data: servicios, count: servicios.length } };
};

export const getServicioByIdService = async (id) => {
  const servicio = await servicioModel.getServicioById(id);
  if (!servicio) {
    return { status: 404, body: { success: false, message: `Servicio con ID ${id} no encontrado` } };
  }
  return { status: 200, body: { success: true, data: servicio } };
};

export const createServicioService = async (entrada) => {
  const { datos, error } = validarServicio(entrada);
  if (error) return { status: 400, body: { success: false, message: error } };

  const nuevo = await servicioModel.createServicio(datos);
  return { status: 201, body: { success: true, data: nuevo, message: 'Servicio creado exitosamente' } };
};

export const updateServicioService = async (id, entrada) => {
  const { datos, error } = validarServicio(entrada, true);
  if (error) return { status: 400, body: { success: false, message: error } };

  const existente = await servicioModel.getServicioById(id);
  if (!existente) {
    return { status: 404, body: { success: false, message: `Servicio con ID ${id} no encontrado` } };
  }

  const actualizado = await servicioModel.updateServicio(id, datos);
  return { status: 200, body: { success: true, data: actualizado, message: 'Servicio actualizado exitosamente' } };
};

export const deleteServicioService = async (id) => {
  const existente = await servicioModel.getServicioById(id);
  if (!existente) {
    return { status: 404, body: { success: false, message: `Servicio con ID ${id} no encontrado` } };
  }

  await servicioModel.deleteServicio(id);
  return { status: 200, body: { success: true, message: `Servicio con ID ${id} eliminado correctamente` } };
};
