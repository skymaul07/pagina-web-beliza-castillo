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

const pedidos = new Map();
mock.module('../src/models/pedido.model.js', {
  namedExports: {
    createPedido: async (d) => { const id = 'p' + (siguienteId++); pedidos.set(id, d); return { id, ...d }; },
    getPedidos: async () => [...pedidos.entries()].map(([id, d]) => ({ id, ...d })).reverse(),
    getPedidoById: async (id) => (pedidos.has(id) ? { id, ...pedidos.get(id) } : null),
    updatePedido: async (id, d) => { pedidos.set(id, { ...pedidos.get(id), ...d }); }
  }
});

// Mercado Pago falso: guarda la última preferencia y devuelve pagos inventados
const mpFalso = { configurado: true, ultimaPreferencia: null, pagos: new Map(), falla: false };
mock.module('../src/services/mercadopago.client.js', {
  namedExports: {
    mercadoPagoConfigurado: () => mpFalso.configurado,
    crearPreferencia: async (pref) => {
      if (mpFalso.falla) throw new Error('MP caído');
      mpFalso.ultimaPreferencia = pref;
      return { id: 'pref-1', init_point: 'https://www.mercadopago.com.ar/checkout/v1/redirect?pref_id=pref-1' };
    },
    obtenerPago: async (id) => mpFalso.pagos.get(String(id))
  }
});

process.env.JWT_SECRET_KEY = 'clave-de-prueba';
process.env.ADMIN_EMAIL = 'admin@prueba.test';
process.env.ADMIN_PASSWORD_HASH = await bcrypt.hash('clave-correcta', 4);
delete process.env.CORS_ORIGINS;
process.env.FRONTEND_URL = 'https://skymaul07.github.io/pagina-web-beliza-castillo/';
process.env.BACKEND_URL = 'https://api.prueba.test';
delete process.env.MP_WEBHOOK_SECRET;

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

const pedir = async (metodo, ruta, { body, token, ip } = {}) => {
  const res = await fetch(base + ruta, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }), ...(ip && { 'X-Forwarded-For': ip }) },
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

const comprador = { nombre: 'Ana', email: 'ana@x.test' };

test('pedidos: el servidor pone los precios y arma el pago', async () => {
  // Precios de la base: 1 = 20000, 2 = 30000. El precio que mande el navegador se ignora.
  const r = await pedir('POST', '/api/pedidos', { body: { comprador, items: [{ id: '1', cantidad: 2, price: 1 }, { id: 2 }] }, ip: '10.0.0.1' });
  assert.equal(r.status, 201);
  assert.equal(r.json.data.total, 70000);
  assert.match(r.json.data.init_point, /mercadopago/);

  const pedido = pedidos.get(r.json.data.id);
  assert.equal(pedido.estado, 'pendiente');
  assert.equal(pedido.mp_preferencia, 'pref-1');
  const pref = mpFalso.ultimaPreferencia;
  assert.equal(pref.external_reference, r.json.data.id);
  assert.deepEqual(pref.items.map(i => [i.title, i.unit_price, i.quantity]), [['Lectura de Amor', 20000, 2], ['Limpieza Energética', 30000, 1]]);
  assert.equal(pref.back_urls.success, 'https://skymaul07.github.io/pagina-web-beliza-castillo/pages/Carrito/Carrito.html?pago=aprobado');
  assert.equal(pref.notification_url, 'https://api.prueba.test/api/pedidos/webhook');
});

test('pedidos: rechaza carritos y datos inválidos', async () => {
  const intentos = [
    { comprador, items: [] },
    { comprador, items: [{ id: '1', cantidad: 0 }] },
    { comprador, items: [{ id: '1', cantidad: 1.5 }] },
    { comprador, items: [{ id: '1', cantidad: 6 }, { id: '1', cantidad: 6 }] },
    { comprador, items: [{ id: '999' }] },
    { comprador: { nombre: 'Ana' }, items: [{ id: '1' }] },
    { comprador: { nombre: 'Ana', email: 'malo' }, items: [{ id: '1' }] }
  ];
  for (const body of intentos) {
    assert.equal((await pedir('POST', '/api/pedidos', { body, ip: '10.0.0.2' })).status, 400, JSON.stringify(body));
  }
});

test('pedidos: si Mercado Pago falla o no está configurado, avisa sin romper', async () => {
  mpFalso.falla = true;
  const r = await pedir('POST', '/api/pedidos', { body: { comprador, items: [{ id: '1' }] }, ip: '10.0.0.3' });
  assert.equal(r.status, 502);
  assert.equal([...pedidos.values()].at(-1).estado, 'cancelado');
  mpFalso.falla = false;

  mpFalso.configurado = false;
  assert.equal((await pedir('POST', '/api/pedidos', { body: { comprador, items: [{ id: '1' }] }, ip: '10.0.0.4' })).status, 503);
  mpFalso.configurado = true;
});

test('pedidos: el aviso de Mercado Pago marca el pedido según el pago real', async () => {
  const r = await pedir('POST', '/api/pedidos', { body: { comprador, items: [{ id: '1' }] }, ip: '10.0.0.5' });
  const id = r.json.data.id;

  mpFalso.pagos.set('111', { id: 111, status: 'approved', external_reference: id, transaction_amount: 20000, currency_id: 'ARS' });
  assert.equal((await pedir('POST', '/api/pedidos/webhook?data.id=111&type=payment', { body: { type: 'payment', data: { id: '111' } } })).status, 200);
  assert.equal(pedidos.get(id).estado, 'pagado');
  assert.equal(pedidos.get(id).mp_pago, '111');

  // Pago por menos plata de la que corresponde: queda para revisar
  mpFalso.pagos.set('112', { id: 112, status: 'approved', external_reference: id, transaction_amount: 10, currency_id: 'ARS' });
  await pedir('POST', '/api/pedidos/webhook', { body: { type: 'payment', data: { id: '112' } } });
  assert.equal(pedidos.get(id).estado, 'revisar');

  // Otros avisos se ignoran
  assert.equal((await pedir('POST', '/api/pedidos/webhook', { body: { type: 'merchant_order', data: { id: '5' } } })).status, 200);
});

test('pedidos: con clave secreta, el aviso necesita firma válida', async () => {
  const { createHmac } = await import('node:crypto');
  process.env.MP_WEBHOOK_SECRET = 'secreto-de-prueba';
  const r = await pedir('POST', '/api/pedidos', { body: { comprador, items: [{ id: '2' }] }, ip: '10.0.0.6' });
  const id = r.json.data.id;
  mpFalso.pagos.set('abc123', { id: 'abc123', status: 'approved', external_reference: id, transaction_amount: 30000, currency_id: 'ARS' });
  const ruta = '/api/pedidos/webhook?data.id=ABC123&type=payment';
  const cuerpo = JSON.stringify({ type: 'payment', data: { id: 'ABC123' } });

  const sinFirma = await fetch(base + ruta, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: cuerpo });
  assert.equal(sinFirma.status, 401);
  assert.equal(pedidos.get(id).estado, 'pendiente');

  const v1 = createHmac('sha256', 'secreto-de-prueba').update('id:abc123;request-id:req-1;ts:1700;').digest('hex');
  mpFalso.pagos.set('ABC123', mpFalso.pagos.get('abc123'));
  const conFirma = await fetch(base + ruta, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-signature': `ts=1700,v1=${v1}`, 'x-request-id': 'req-1' },
    body: cuerpo
  });
  assert.equal(conFirma.status, 200);
  assert.equal(pedidos.get(id).estado, 'pagado');
  delete process.env.MP_WEBHOOK_SECRET;
});

test('pedidos: solo la administradora los ve y cambia su estado', async () => {
  assert.equal((await pedir('GET', '/api/pedidos')).status, 401);
  const token = await login();
  const lista = await pedir('GET', '/api/pedidos', { token });
  assert.equal(lista.status, 200);
  const id = lista.json.data[0].id;
  assert.equal((await pedir('GET', `/api/pedidos/${id}`, { token })).json.data.id, id);
  assert.equal((await pedir('PATCH', `/api/pedidos/${id}`, { token, body: { estado: 'inventado' } })).status, 400);
  assert.equal((await pedir('PATCH', `/api/pedidos/${id}`, { token, body: { estado: 'completado' } })).status, 200);
  assert.equal(pedidos.get(id).estado, 'completado');
  assert.equal((await pedir('GET', '/api/pedidos/nada', { token })).status, 404);
});

test('pedidos: frena muchos pedidos seguidos desde la misma IP', async () => {
  let ultimo;
  for (let i = 0; i < 11; i++) {
    ultimo = await pedir('POST', '/api/pedidos', { body: { comprador, items: [{ id: '1' }] }, ip: '10.9.9.9' });
  }
  assert.equal(ultimo.status, 429);
});

test('carga inicial: llena la base vacía y no pisa servicios existentes', async () => {
  const { cargarServiciosIniciales } = await import('../src/services/seed.service.js');
  const silencio = () => {};
  const copia = new Map(memoria);

  assert.equal((await cargarServiciosIniciales({ soloSiVacio: true, log: silencio })).omitido, true);

  memoria.clear();
  const r = await cargarServiciosIniciales({ soloSiVacio: true, log: silencio });
  assert.equal(r.cargados, 7);
  assert.equal(memoria.get('4').price, 45000);

  memoria.clear();
  for (const [k, v] of copia) memoria.set(k, v);
});
