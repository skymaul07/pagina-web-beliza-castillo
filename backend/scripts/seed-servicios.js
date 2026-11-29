// Carga los servicios de pages/Servicios/servicios.json en Firestore.
// Uso: npm run seed   (se puede repetir: usa el mismo ID y reemplaza el contenido)
import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { setServicio } from '../src/models/servicio.model.js';
import { validarServicio } from '../src/services/servicio.service.js';

const ruta = new URL('../../pages/Servicios/servicios.json', import.meta.url);
const servicios = JSON.parse(await readFile(ruta, 'utf-8'));

for (const { id, ...resto } of servicios) {
  const { datos, error } = validarServicio(resto);
  if (error) {
    console.error(`❌ Servicio ${id}: ${error}`);
    continue;
  }
  await setServicio(id, datos);
  console.log(`✅ ${id} - ${datos.title}`);
}

console.log(`\nListo: ${servicios.length} servicios cargados en la colección "servicios".`);
process.exit(0);
