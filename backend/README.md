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
├── src/middlewares/         → token JWT y límite de envíos
├── src/config/firebase.js   → conexión a Firebase (firebase-admin)
├── firestore.rules          → reglas que cierran la base al acceso directo
├── scripts/seed-servicios.js → carga los servicios de pages/Servicios/servicios.json
├── scripts/hash-password.js  → genera el hash de tu contraseña
├── scripts/encode-credentials.js → prepara la clave de Firebase para el .env
└── test/                    → pruebas automáticas (no usan Firebase)
```

## 🔧 Cómo usarlo en tu compu
1. `cd backend`
2. `npm install`
3. Copiá `.env.example` como `.env`.
   - En Firebase Console > Configuración del proyecto > Cuentas de servicio, tocá **Generar nueva clave privada** (descarga un JSON).
   - `npm run encode-credentials -- ruta/al/archivo.json` y pegá el resultado en `FIREBASE_SERVICE_ACCOUNT_BASE64`.
   - Guardá ese JSON fuera del repo: es una llave maestra de tu base.
4. Generá tu contraseña cifrada y pegala en `ADMIN_PASSWORD_HASH`:
   `npm run hash-password -- "tu-contraseña"`
5. Cargá los 7 servicios en Firestore: `npm run seed`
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
| POST | /api/contacto | Envía un mensaje del formulario (máx. 5 cada 15 min por IP) | Público |
| GET | /api/contacto | Lista los mensajes (más nuevos primero) con `sinLeer` | JWT |
| PATCH | /api/contacto/:id | Marca leído (`{ "leido": true }`) o no leído | JWT |
| DELETE | /api/contacto/:id | Elimina un mensaje | JWT |
| POST | /api/pedidos | Crea el pedido y devuelve el link de pago de Mercado Pago (máx. 10 cada 15 min por IP) | Público |
| POST | /api/pedidos/webhook | Aviso de Mercado Pago cuando cambia un pago | Firma de Mercado Pago |
| GET | /api/pedidos | Lista los pedidos (más nuevos primero) | JWT |
| GET | /api/pedidos/:id | Un pedido | JWT |
| PATCH | /api/pedidos/:id | Cambia el estado (`{ "estado": "completado" }`) | JWT |

Campos de un servicio: `title`, `category`, `price` (obligatorios) e `image`, `description`, `hotmart` (link de pago internacional) (opcionales). Cualquier otro campo se rechaza.

Campos de un mensaje: `nombre`, `email`, `mensaje` (obligatorios) y `telefono`, `servicio` (opcionales). El campo oculto `sitio_web` es una trampa para bots: si viene completo, el mensaje no se guarda.

## 💳 Pedidos y Mercado Pago
1. El carrito manda solo los ids y cantidades, más nombre y email. **El servidor pone los nombres y precios desde la base**, así nadie puede pagar menos cambiando el precio en el navegador.
2. Se guarda el pedido como `pendiente` y se crea el pago en Mercado Pago (Checkout Pro). La persona paga ahí y vuelve al carrito con un aviso.
3. Mercado Pago avisa a `/api/pedidos/webhook`. El servidor consulta el pago directamente a Mercado Pago y marca el pedido `pagado`, `rechazado`, `devuelto` o `revisar` (si el monto no coincide).
4. Vos podés marcarlo `completado` cuando hiciste la sesión.

Para activarlo: cargá `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET`, `FRONTEND_URL` y `BACKEND_URL` en Render. En tu aplicación de Mercado Pago, configurá el webhook con la URL `https://tu-api.onrender.com/api/pedidos/webhook` y el evento **Pagos**. Probá primero con las credenciales de prueba.

## 🛠️ Panel de administración
Está en `pages/Admin/admin.html` (por ejemplo https://skymaul07.github.io/pagina-web-beliza-castillo/pages/Admin/admin.html). No aparece en el menú ni en Google: guardalo en favoritos.
Entrás con `ADMIN_EMAIL` y tu contraseña, y desde ahí:
- **Pedidos:** ver quién compró, qué y cuánto, filtrar por estado y marcarlos (por ejemplo "Completado" cuando hiciste la sesión).
- **Mensajes:** leer lo que llega del formulario de Contacto, responder por email o WhatsApp, marcar leídos y borrar.
- **Servicios:** cambiar nombres, precios, descripciones, imágenes y links de Hotmart, crear y eliminar servicios.

La sesión dura 2 horas y se cierra al cerrar la pestaña. El login permite 10 intentos cada 15 minutos.

## 🌐 Conectar la página
En `js/config.js`, poné la URL del backend en `API_URL`. Mientras esté vacía, Servicios usa `servicios.json`, el formulario de Contacto sigue enviando por Formspree y "Proceder al Pago" manda el pedido por WhatsApp.

## 🚀 Deploy en Render
1. En Render: **New > Web Service**, conectá el repo `pagina-web-beliza-castillo`.
2. Root Directory: `backend` · Build Command: `npm install` · Start Command: `npm start` · Región: Oregon u Ohio (cerca de Firestore nam5).
3. **Secret Files:** subí el JSON de la cuenta de servicio con el nombre `firebase.json`.
4. **Environment:**
   - `GOOGLE_APPLICATION_CREDENTIALS=/etc/secrets/firebase.json`
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH` y `JWT_SECRET_KEY` (generalos en `pages/Admin/preparar.html`, todo se calcula en tu navegador)
   - `CORS_ORIGINS=https://skymaul07.github.io`
   - `FRONTEND_URL`, `BACKEND_URL` y los de Mercado Pago cuando los tengas
5. Al arrancar por primera vez, si la base está vacía, el servidor carga solo los servicios de `servicios.json`.
6. Poné la URL de Render en `js/config.js`.

## 🔒 Seguridad
- La API usa **firebase-admin** con una cuenta de servicio, así que solo el servidor puede tocar la base.
- Publicá las reglas de `firestore.rules` (Firebase Console > Firestore > Reglas): bloquean todo acceso directo desde el navegador.
- El `.env` y el JSON de la cuenta de servicio nunca se suben a GitHub.
