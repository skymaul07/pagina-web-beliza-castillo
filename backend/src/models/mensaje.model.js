import { getDb } from '../config/firebase.js';

const COLLECTION_NAME = 'mensajes';
const coleccion = () => getDb().collection(COLLECTION_NAME);

export const createMensaje = async (datos) => {
  const ref = await coleccion().add(datos);
  return { id: ref.id, ...datos };
};

// Los más nuevos primero
export const getMensajes = async (limite = 100) => {
  const snapshot = await coleccion().orderBy('fecha', 'desc').limit(limite).get();
  return snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
};

export const getMensajeById = async (id) => {
  const snap = await coleccion().doc(String(id)).get();
  return snap.exists ? { id: snap.id, ...snap.data() } : null;
};

export const updateMensaje = async (id, datos) => {
  await coleccion().doc(String(id)).update(datos);
};

export const deleteMensaje = async (id) => {
  await coleccion().doc(String(id)).delete();
};
