import 'dotenv/config';
import { createApp } from './src/app.js';

const PORT = process.env.PORT || 3000;
const HOST = '0.0.0.0'; // Necesario para Render

const app = createApp();

app.listen(PORT, HOST, () => {
  console.log(`✅ Servidor corriendo en http://localhost:${PORT}`);
});
