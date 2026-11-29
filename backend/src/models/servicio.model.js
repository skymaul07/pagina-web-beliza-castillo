import { getDb } from '../config/firebase.js';

const COLLECTION_NAME = 'servicios';
const coleccion = () => getDb().collection(COLLECTION_NAME);

export const getAllServicios = async () => {
  const snapshot = await coleccion().get();
  return snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
};

export const getServicioById = async (id) => {
  const snap = await coleccion().doc(String(id)).get();
  return snap.exists ? { id: snap.id, ...snap.data() } : null;
};

export const createServicio = async (datos) => {
  const ref = await coleccion().add(datos);
  return { id: ref.id, ...datos };
};

// Crea o reemplaza un servicio con un ID elegido (lo usa el script de carga inicial)
export const setServicio = async (id, datos) => {
  await coleccion().doc(String(id)).set(datos);
  return { id: String(id), ...datos };
};

export const updateServicio = async (id, datos) => {
  const ref = coleccion().doc(String(id));
  await ref.update(datos);
  const snap = await ref.get();
  return { id: snap.id, ...snap.data() };
};

export const deleteServicio = async (id) => {
  await coleccion().doc(String(id)).delete();
};
