// Genera el hash de la contraseña de administradora para ADMIN_PASSWORD_HASH.
// Uso: npm run hash-password -- "tu-contraseña"
import bcrypt from 'bcryptjs';

const password = process.argv[2];
if (!password) {
  console.error('Uso: npm run hash-password -- "tu-contraseña"');
  process.exit(1);
}

console.log(await bcrypt.hash(password, 10));
