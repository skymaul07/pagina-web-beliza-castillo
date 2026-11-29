import { db } from '../config/firebase.js';
import { collection, getDocs, getDoc, doc, addDoc, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';

const COLLECTION_NAME = 'servicios';

export const getAllServicios = async () => {
  const snapshot = await getDocs(collection(db, COLLECTION_NAME));
  return snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
};

export const getServicioById = async (id) => {
  const snap = await getDoc(doc(db, COLLECTION_NAME, String(id)));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
};

export const createServicio = async (datos) => {
  const ref = await addDoc(collection(db, COLLECTION_NAME), datos);
  return { id: ref.id, ...datos };
};

// Crea o reemplaza un servicio con un ID elegido (lo usa el script de carga inicial)
export const setServicio = async (id, datos) => {
  await setDoc(doc(db, COLLECTION_NAME, String(id)), datos);
  return { id: String(id), ...datos };
};

export const updateServicio = async (id, datos) => {
  const ref = doc(db, COLLECTION_NAME, String(id));
  await updateDoc(ref, datos);
  const snap = await getDoc(ref);
  return { id: snap.id, ...snap.data() };
};

export const deleteServicio = async (id) => {
  await deleteDoc(doc(db, COLLECTION_NAME, String(id)));
};
