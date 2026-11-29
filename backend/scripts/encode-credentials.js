// Convierte el archivo JSON de la cuenta de servicio de Firebase en una sola línea base64,
// lista para pegar en FIREBASE_SERVICE_ACCOUNT_BASE64 (en tu .env o en Render).
// Uso: npm run encode-credentials -- ruta/al/archivo.json
import { readFile } from 'node:fs/promises';

const ruta = process.argv[2];
if (!ruta) {
  console.error('Uso: npm run encode-credentials -- ruta/al/archivo.json');
  process.exit(1);
}

const texto = await readFile(ruta, 'utf-8');
const json = JSON.parse(texto);
if (json.type !== 'service_account' || !json.private_key) {
  console.error('Ese archivo no parece una cuenta de servicio de Firebase.');
  process.exit(1);
}
console.log(Buffer.from(texto).toString('base64'));
