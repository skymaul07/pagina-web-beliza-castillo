import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';

// La administradora se configura con variables de entorno:
// ADMIN_EMAIL y ADMIN_PASSWORD_HASH (generado con `npm run hash-password`).
export const loginService = async (email, password) => {
  const adminEmail = process.env.ADMIN_EMAIL;
  const adminHash = process.env.ADMIN_PASSWORD_HASH;

  if (!adminEmail || !adminHash || !process.env.JWT_SECRET_KEY) {
    throw new Error('Faltan ADMIN_EMAIL, ADMIN_PASSWORD_HASH o JWT_SECRET_KEY en el .env');
  }

  const emailOk = email.trim().toLowerCase() === adminEmail.trim().toLowerCase();
  const passwordOk = emailOk && (await bcrypt.compare(password, adminHash));

  if (!passwordOk) {
    return { status: 401, body: { success: false, message: 'Credenciales inválidas' } };
  }

  const token = jwt.sign({ email: adminEmail, role: 'admin' }, process.env.JWT_SECRET_KEY, { expiresIn: '2h' });

  return {
    status: 200,
    body: { success: true, data: { token, user: { email: adminEmail } }, message: 'Login exitoso' }
  };
};
