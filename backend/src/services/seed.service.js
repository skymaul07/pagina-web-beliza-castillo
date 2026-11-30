import { readFile } from 'node:fs/promises';
import * as servicioModel from '../models/servicio.model.js';
import { validarServicio } from './servicio.service.js';

const RUTA = new URL('../../../pages/Servicios/servicios.json', import.meta.url);

// Carga los servicios de pages/Servicios/servicios.json en Firestore.
// Con soloSiVacio = true no toca nada si ya hay servicios (así no se pisan los cambios del panel).
export const cargarServiciosIniciales = async ({ soloSiVacio = false, log = console.log } = {}) => {
  if (soloSiVacio) {
    const existentes = await servicioModel.getAllServicios();
    if (existentes.length) return { cargados: 0, omitido: true };
  }

  const servicios = JSON.parse(await readFile(RUTA, 'utf-8'));
  let cargados = 0;
  for (const { id, ...resto } of servicios) {
    const { datos, error } = validarServicio(resto);
    if (error) {
      log(`❌ Servicio ${id}: ${error}`);
      continue;
    }
    await servicioModel.setServicio(id, datos);
    cargados++;
    log(`✅ ${id} - ${datos.title}`);
  }
  return { cargados, omitido: false };
};
