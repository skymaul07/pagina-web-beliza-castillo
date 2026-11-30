// Carga los servicios de pages/Servicios/servicios.json en Firestore.
// Uso: npm run seed   (se puede repetir: usa el mismo ID y reemplaza el contenido)
import 'dotenv/config';
import { cargarServiciosIniciales } from '../src/services/seed.service.js';

const { cargados } = await cargarServiciosIniciales();
console.log(`\nListo: ${cargados} servicios cargados en la colección "servicios".`);
process.exit(0);
