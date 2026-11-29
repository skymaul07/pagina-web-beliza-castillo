import { initializeApp, cert, applicationDefault, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import 'dotenv/config';

// Usamos firebase-admin (SDK de servidor): entra a Firestore con una cuenta de servicio,
// así las reglas de Firestore pueden cerrar todo acceso directo desde afuera.
//
// Credenciales, en este orden:
// 1. FIREBASE_SERVICE_ACCOUNT_BASE64: el JSON de la cuenta de servicio codificado en base64
//    (cómodo para Render). Generalo con: npm run encode-credentials -- ruta/al/archivo.json
// 2. GOOGLE_APPLICATION_CREDENTIALS: ruta al archivo JSON (cómodo en tu compu).
const credencial = () => {
  const b64 = process.env.FIREBASE_SERVICE_ACCOUNT_BASE64;
  if (b64) {
    return cert(JSON.parse(Buffer.from(b64, 'base64').toString('utf-8')));
  }
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    return applicationDefault();
  }
  throw new Error('Faltan las credenciales de Firebase: configurá FIREBASE_SERVICE_ACCOUNT_BASE64 o GOOGLE_APPLICATION_CREDENTIALS en el .env');
};

let db;

// Se conecta la primera vez que se usa (así las pruebas no necesitan credenciales)
export const getDb = () => {
  if (!db) {
    const app = getApps()[0] || initializeApp({ credential: credencial() });
    db = getFirestore(app);
  }
  return db;
};
