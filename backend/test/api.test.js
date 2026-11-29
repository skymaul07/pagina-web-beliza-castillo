// Pruebas de la API sin conectarse a Firebase: el modelo se reemplaza por uno en memoria.
// Uso: npm test
import { test, mock, before, after } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';

const memoria = new Map();
let siguienteId = 100;

mock.module('../src/models/servicio.model.js', {
  namedExports: {
    getAllServicios: async () => [...memoria.entries()].map(([id, d]) => ({ id, ...d })),
    getServicioById: async (id) => (memoria.has(String(id)) ? { id: String(id), ...memoria.get(String(id)) } : null),
    createServicio: async (d) => { const id = String(siguienteId++); memoria.set(id, d); return { id, ...d }; },
    setServicio: async (id, d) => { memoria.set(String(id), d); return { id: String(id), ...d }; },
    updateServicio: async (id, d) => { const n = { ...memoria.get(String(id)), ...d }; memoria.set(String(id), n); return { id: String(id), ...n }; },
    deleteServicio: async (id) => { memoria.delete(String(id)); }
  }
});

const mensajes = new Map();
mock.module('../src/models/mensaje.model.js', {
  namedExports: {
    createMensaje: async (d) => { const id = 'm' + (siguienteId++); mensajes.set(id, d); return { id, ...d }; },
    getMensajes: async () => [...mensajes.entries()].map(([id, d]) => ({ id, ...d })).reverse(),
    getMensajeById: async (id) => (mensajes.has(id) ? { id, ...mensajes.get(id) } : null),
    updateMensaje: async (id, d) => { mensajes.set(id, { ...mensajes.get(id), ...d }); },
    deleteMensaje: async (id) => { mensajes.delete(id); }
  }
});

process.env.JWT_SECRET_KEY = 'clave-de-prueba';
process.env.ADMIN_EMAIL = 'admin@prueba.test';
process.env.ADMIN_PASSWORD_HASH = await bcrypt.hash('clave-correcta', 4);
delete process.env.CORS_ORIGINS;

const { createApp } = await import('../src/app.js');
let server, base;

before(async () => {
  memoria.set('1', { title: 'Lectura de Amor', category: 'Lecturas', price: 20000 });
  memoria.set('2', { title: 'Limpieza Energética', category: 'Limpiezas', price: 30000 });
  server = createApp().listen(0);
  await new Promise(r => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const pedir = async (metodo, ruta, { body, token } = {}) => {
  const res = await fetch(base + ruta, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body === undefined ? undefined : (typeof body === 'string' ? body : JSON.stringify(body))
  });
  return { status: res.status, json: await res.json() };
};

const login = async () => (await pedir('POST', '/auth/login', { body: { email: 'admin@prueba.test', password: 'clave-correcta' } })).json.data.token;

test('cualquiera puede ver los servicios, ordenados y filtrables', async () => {
  const r = await pedir('GET', '/api/servicios');
  assert.equal(r.status, 200);
  assert.deepEqual(r.json.data.map(s => s.id), ['1', '2']);
  const f = await pedir('GET', '/api/servicios?category=limpiezas');
  assert.deepEqual(f.json.data.map(s => s.id), ['2']);
  assert.equal((await pedir('GET', '/api/servicios/1')).json.data.title, 'Lectura de Amor');
  assert.equal((await pedir('GET', '/api/servicios/999')).status, 404);
});

test('login: rechaza contraseña incorrecta y faltantes', async () => {
  assert.equal((await pedir('POST', '/auth/login', { body: { email: 'admin@prueba.test', password: 'mala' } })).status, 401);
  assert.equal((await pedir('POST', '/auth/login', { body: {} })).status, 400);
  assert.equal((await pedir('POST', '/auth/login', { body: '{roto' })).status, 400);
});

test('crear, editar y borrar requieren token', async () => {
  assert.equal((await pedir('POST', '/api/servicios', { body: { title: 'X', category: 'Y', price: 1 } })).status, 401);
  assert.equal((await pedir('DELETE', '/api/servicios/1', { token: 'falso' })).status, 403);
});

test('la administradora puede crear, editar y borrar, con validación', async () => {
  const token = await login();
  assert.equal((await pedir('POST', '/api/servicios', { token, body: { title: 'Sin precio', category: 'Lecturas' } })).status, 400);
  assert.equal((await pedir('POST', '/api/servicios', { token, body: { title: 'A', category: 'B', price: 10, hack: true } })).status, 400);
  assert.equal((await pedir('POST', '/api/servicios', { token, body: { title: 'A', category: 'B', price: -5 } })).status, 400);

  const creado = await pedir('POST', '/api/servicios', { token, body: { title: ' Coaching ', category: 'Coaching', price: '25000' } });
  assert.equal(creado.status, 201);
  assert.equal(creado.json.data.title, 'Coaching');
  assert.equal(creado.json.data.price, 25000);

  const id = creado.json.data.id;
  const editado = await pedir('PUT', `/api/servicios/${id}`, { token, body: { price: 27000 } });
  assert.equal(editado.json.data.price, 27000);
  assert.equal(editado.json.data.title, 'Coaching');
  assert.equal((await pedir('PUT', `/api/servicios/${id}`, { token, body: {} })).status, 400);
  assert.equal((await pedir('PUT', '/api/servicios/999', { token, body: { price: 1 } })).status, 404);

  assert.equal((await pedir('DELETE', `/api/servicios/${id}`, { token })).status, 200);
  assert.equal((await pedir('GET', `/api/servicios/${id}`)).status, 404);
});

test('rutas inexistentes devuelven 404 en JSON', async () => {
  const r = await pedir('GET', '/nada');
  assert.equal(r.status, 404);
  assert.equal(r.json.success, false);
});

test('todos los servicios de servicios.json pasan la validación (para npm run seed)', async () => {
  const { readFile } = await import('node:fs/promises');
  const { validarServicio } = await import('../src/services/servicio.service.js');
  const servicios = JSON.parse(await readFile(new URL('../../pages/Servicios/servicios.json', import.meta.url), 'utf-8'));
  for (const { id, ...resto } of servicios) {
    assert.equal(validarServicio(resto).error, undefined, `Servicio ${id}`);
  }
});

test('contacto: valida los campos y guarda el mensaje', async () => {
  assert.equal((await pedir('POST', '/api/contacto', { body: { nombre: 'Ana' } })).status, 400);
  assert.equal((await pedir('POST', '/api/contacto', { body: { nombre: 'Ana', email: 'no-es-email', mensaje: 'Hola' } })).status, 400);
  assert.equal((await pedir('POST', '/api/contacto', { body: { nombre: 'Ana', email: 'ana@x.test', mensaje: 'x'.repeat(3001) } })).status, 400);

  const ok = await pedir('POST', '/api/contacto', { body: { nombre: ' Ana ', email: 'ana@x.test', mensaje: 'Quiero una lectura' } });
  assert.equal(ok.status, 201);
  const guardado = [...mensajes.values()].at(-1);
  assert.equal(guardado.nombre, 'Ana');
  assert.equal(guardado.leido, false);
});

test('contacto: el campo trampa para bots no guarda nada', async () => {
  const antes = mensajes.size;
  const r = await pedir('POST', '/api/contacto', { body: { nombre: 'Bot', email: 'bot@x.test', mensaje: 'spam', sitio_web: 'http://spam' } });
  assert.equal(r.status, 201);
  assert.equal(mensajes.size, antes);
});

test('contacto: frena envíos repetidos con 429', async () => {
  let ultimo;
  for (let i = 0; i < 6; i++) {
    ultimo = await pedir('POST', '/api/contacto', { body: { nombre: 'Ana', email: 'ana@x.test', mensaje: 'Hola ' + i } });
  }
  assert.equal(ultimo.status, 429);
});

test('contacto: solo la administradora lee, marca y borra mensajes', async () => {
  assert.equal((await pedir('GET', '/api/contacto')).status, 401);
  const token = await login();
  const lista = await pedir('GET', '/api/contacto', { token });
  assert.equal(lista.status, 200);
  assert.ok(lista.json.count >= 1);
  const id = lista.json.data[0].id;

  assert.equal((await pedir('PATCH', `/api/contacto/${id}`, { token, body: { leido: true } })).status, 200);
  assert.equal(mensajes.get(id).leido, true);
  assert.equal((await pedir('PATCH', '/api/contacto/nada', { token, body: {} })).status, 404);
  assert.equal((await pedir('DELETE', `/api/contacto/${id}`, { token })).status, 200);
  assert.equal(mensajes.has(id), false);
});
