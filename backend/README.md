# 🔮 Backend - Beliza Castillo Tarot y Coaching

API REST en **Node.js + Express + Firebase Firestore + JWT**, con la misma arquitectura en capas del proyecto final del curso.

## 🧱 Estructura
```
backend/
├── index.js                 → levanta el servidor
├── src/app.js               → middlewares, rutas, 404 y manejo de errores
├── src/routes/              → endpoints
├── src/controllers/         → reciben la petición y responden
├── src/services/            → lógica y validaciones
├── src/models/              → acceso a Firestore
├── src/middlewares/         → verificación del token JWT
├── src/config/firebase.js   → conexión a Firebase
├── scripts/seed-servicios.js → carga los servicios de pages/Servicios/servicios.json
├── scripts/hash-password.js  → genera el hash de tu contraseña
└── test/                    → pruebas automáticas (no usan Firebase)
```

## 🔧 Cómo usarlo en tu compu
1. `cd backend`
2. `npm install`
3. Copiá `.env.example` como `.env` y completá tus datos de Firebase.
4. Generá tu contraseña cifrada y pegala en `ADMIN_PASSWORD_HASH`:
   `npm run hash-password -- "tu-contraseña"`
5. Cargá los 10 servicios en Firestore: `npm run seed`
6. Levantá el servidor: `npm run dev` → http://localhost:3000
7. Pruebas: `npm test`

## 📡 Endpoints
| Método | Ruta | Descripción | Protección |
| :--- | :--- | :--- | :--- |
| POST | /auth/login | Devuelve el token (Bearer) | Público |
| GET | /api/servicios | Lista los servicios (`?category=Lecturas` para filtrar) | Público |
| GET | /api/servicios/:id | Un servicio por ID | Público |
| POST | /api/servicios | Crea un servicio | JWT |
| PUT | /api/servicios/:id | Edita uno o más campos | JWT |
| DELETE | /api/servicios/:id | Elimina un servicio | JWT |

Campos de un servicio: `title`, `category`, `price` (obligatorios) e `image`, `description`, `hotmart` (link de pago internacional) (opcionales). Cualquier otro campo se rechaza.

## 🌐 Conectar la página
En `pages/Servicios/servicios.js`, poné la URL del backend en `API_URL`. Si la API no responde o está vacía, la página sigue usando `servicios.json`.

## 🚀 Deploy en Render
- Root Directory: `backend`
- Build Command: `npm install`
- Start Command: `npm start`
- Cargá las mismas variables del `.env` en la sección Environment.

## ⚠️ Seguridad: próximo paso
Igual que en el curso, se usa el SDK de Firebase "de cliente". Con este SDK las reglas de Firestore tienen que permitir escribir, y como la API key de Firebase no es secreta, alguien podría escribir directo en la base salteando el login. Para producción conviene pasar a **firebase-admin** con una cuenta de servicio y cerrar las reglas de Firestore. Es un cambio chico, solo en `src/config/firebase.js` y `src/models/`.
