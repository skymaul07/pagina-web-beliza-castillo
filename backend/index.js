import 'dotenv/config';
import { createApp } from './src/app.js';
import { cargarServiciosIniciales } from './src/services/seed.service.js';

const PORT = process.env.PORT || 3000;
const HOST = '0.0.0.0'; // Necesario para Render

const app = createApp();

app.listen(PORT, HOST, () => {
  console.log(`✅ Servidor corriendo en http://localhost:${PORT}`);

  // La primera vez, si la base está vacía, carga los servicios de servicios.json
  cargarServiciosIniciales({ soloSiVacio: true })
    .then(({ cargados, omitido }) => {
      if (!omitido) console.log(`🌱 Se cargaron ${cargados} servicios iniciales`);
    })
    .catch(err => console.error('No se pudieron cargar los servicios iniciales:', err.message));
});
