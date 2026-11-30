// Panel de administración de Beliza Castillo.
// Habla con el backend usando el token que da el login. El token dura 2 horas
// y se guarda solo en esta pestaña (sessionStorage): al cerrarla hay que volver a entrar.
const API_URL = window.BELIZA_API_URL || '';
const CLAVE_TOKEN = 'belizaAdminToken';

const $ = (id) => document.getElementById(id);

// Crea elementos sin usar innerHTML, así nada de lo que escriban en un mensaje o pedido se ejecuta.
function el(tag, props = {}, hijos = []) {
    const nodo = document.createElement(tag);
    for (const [clave, valor] of Object.entries(props)) {
        if (valor === undefined || valor === null || valor === false) continue;
        if (clave === 'class') nodo.className = valor;
        else if (clave === 'text') nodo.textContent = valor;
        else if (clave.startsWith('on')) nodo.addEventListener(clave.slice(2), valor);
        else nodo.setAttribute(clave, valor === true ? '' : valor);
    }
    for (const hijo of [].concat(hijos)) {
        if (hijo === null || hijo === undefined || hijo === false) continue;
        nodo.append(hijo instanceof Node ? hijo : document.createTextNode(String(hijo)));
    }
    return nodo;
}

const pesos = (n) => `$${Number(n || 0).toLocaleString('es-AR')}`;
const fecha = (iso) => iso ? new Date(iso).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' }) : '';
const soloNumeros = (tel) => String(tel || '').replace(/\D/g, '');

let avisoTimer;
function avisar(texto, esError = false) {
    const aviso = $('aviso');
    aviso.textContent = texto;
    aviso.className = esError ? 'aviso error-aviso' : 'aviso';
    aviso.hidden = false;
    clearTimeout(avisoTimer);
    avisoTimer = setTimeout(() => { aviso.hidden = true; }, 3500);
}

// ==========================================
// SESIÓN
// ==========================================
function tokenGuardado() {
    const token = sessionStorage.getItem(CLAVE_TOKEN);
    if (!token) return null;
    try {
        const { exp } = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
        if (exp && exp * 1000 < Date.now()) throw new Error('vencido');
        return token;
    } catch {
        sessionStorage.removeItem(CLAVE_TOKEN);
        return null;
    }
}

function mostrarVista() {
    const conectado = Boolean(API_URL);
    const token = conectado && tokenGuardado();
    $('sin-backend').hidden = conectado;
    $('vista-login').hidden = !conectado || Boolean(token);
    $('vista-panel').hidden = !token;
    $('btn-salir').hidden = !token;
    if (token) cargarTodo();
}

function salir(mensaje) {
    sessionStorage.removeItem(CLAVE_TOKEN);
    mostrarVista();
    if (mensaje) $('error-login').textContent = mensaje;
}

async function api(metodo, ruta, body) {
    const token = tokenGuardado();
    if (!token) { salir('Tu sesión venció. Volvé a entrar.'); throw new Error('sin sesión'); }
    const res = await fetch(`${API_URL}${ruta}`, {
        method: metodo,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: body === undefined ? undefined : JSON.stringify(body)
    });
    const json = await res.json().catch(() => ({}));
    if (res.status === 401 || res.status === 403) { salir('Tu sesión venció. Volvé a entrar.'); throw new Error('sin sesión'); }
    if (!res.ok) throw new Error(json.message || 'Algo salió mal');
    return json;
}

// Ejecuta una acción mostrando el error si falla
async function intentar(accion, textoOk) {
    try {
        await accion();
        if (textoOk) avisar(textoOk);
    } catch (error) {
        if (error.message !== 'sin sesión') avisar(error.message, true);
    }
}

$('form-login').addEventListener('submit', async (e) => {
    e.preventDefault();
    const boton = e.target.querySelector('button');
    boton.disabled = true;
    $('error-login').textContent = '';
    try {
        const res = await fetch(`${API_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: $('login-email').value, password: $('login-password').value })
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.data?.token) throw new Error(json.message === 'Credenciales inválidas' ? 'Email o contraseña incorrectos.' : (json.message || 'No se pudo entrar.'));
        sessionStorage.setItem(CLAVE_TOKEN, json.data.token);
        $('login-password').value = '';
        mostrarVista();
    } catch (error) {
        $('error-login').textContent = error.message === 'Failed to fetch' ? 'No se pudo conectar con el servidor.' : error.message;
    } finally {
        boton.disabled = false;
    }
});

$('btn-salir').addEventListener('click', () => salir());

// ==========================================
// PESTAÑAS
// ==========================================
document.querySelectorAll('.pestana').forEach(boton => {
    boton.addEventListener('click', () => {
        document.querySelectorAll('.pestana').forEach(b => b.classList.toggle('activa', b === boton));
        document.querySelectorAll('.vista').forEach(v => { v.hidden = v.id !== `vista-${boton.dataset.vista}`; });
    });
});
document.querySelectorAll('[data-recargar]').forEach(boton => {
    boton.addEventListener('click', () => ({ pedidos: cargarPedidos, mensajes: cargarMensajes })[boton.dataset.recargar]());
});

function cargarTodo() {
    cargarPedidos();
    cargarMensajes();
    cargarServicios();
}

function badge(id, n) {
    $(id).textContent = n;
    $(id).hidden = !n;
}

// ==========================================
// PEDIDOS
// ==========================================
const ESTADOS = {
    pagado: 'Pagado',
    pendiente: 'Pendiente',
    revisar: 'Para revisar',
    completado: 'Completado',
    rechazado: 'Rechazado',
    devuelto: 'Devuelto',
    cancelado: 'Cancelado'
};
let pedidos = [];

async function cargarPedidos() {
    await intentar(async () => {
        pedidos = (await api('GET', '/api/pedidos')).data || [];
        badge('badge-pedidos', pedidos.filter(p => p.estado === 'pagado' || p.estado === 'revisar').length);
        dibujarPedidos();
    });
}

$('filtro-estado').addEventListener('change', dibujarPedidos);

function dibujarPedidos() {
    const filtro = $('filtro-estado').value;
    const lista = pedidos.filter(p => !filtro || p.estado === filtro);
    const contenedor = $('lista-pedidos');
    contenedor.replaceChildren();
    if (!lista.length) {
        contenedor.append(el('p', { class: 'vacio', text: filtro ? 'No hay pedidos con ese estado.' : 'Todavía no hay pedidos.' }));
        return;
    }
    contenedor.append(el('div', { class: 'lista' }, lista.map(tarjetaPedido)));
}

function tarjetaPedido(pedido) {
    const c = pedido.comprador || {};
    const tel = soloNumeros(c.telefono);
    const selector = el('select', {
        'aria-label': 'Cambiar estado',
        onchange: (e) => intentar(async () => {
            await api('PATCH', `/api/pedidos/${encodeURIComponent(pedido.id)}`, { estado: e.target.value });
            pedido.estado = e.target.value;
            cargarPedidos();
        }, 'Pedido actualizado')
    }, Object.entries(ESTADOS).map(([valor, texto]) => el('option', { value: valor, selected: valor === pedido.estado, text: texto })));

    return el('article', { class: 'tarjeta pedido' }, [
        el('div', {}, [
            el('div', { class: 'pedido-cabecera' }, [
                el('strong', { text: c.nombre || 'Sin nombre' }),
                el('span', { class: `estado estado-${pedido.estado}`, text: ESTADOS[pedido.estado] || pedido.estado }),
                el('span', { class: 'fecha', text: fecha(pedido.fecha) })
            ]),
            el('div', { class: 'contacto' }, [
                c.email && el('a', { href: `mailto:${c.email}`, text: c.email }),
                tel && el('a', { href: `https://wa.me/${tel}`, target: '_blank', rel: 'noopener' }, [el('i', { class: 'fa-brands fa-whatsapp' }), ` ${c.telefono}`])
            ]),
            el('ul', { class: 'items' }, (pedido.items || []).map(i => el('li', { text: `${i.title} x${i.quantity} (${pesos(i.unit_price)})` }))),
            pedido.estado === 'revisar' && el('p', { class: 'error', text: 'El monto pagado no coincide con el total. Revisalo en Mercado Pago.' })
        ]),
        el('div', { class: 'pedido-lado' }, [
            el('span', { class: 'total', text: pesos(pedido.total) }),
            selector,
            pedido.mp_pago && el('span', { class: 'fecha', text: `Pago MP #${pedido.mp_pago}` })
        ])
    ]);
}

// ==========================================
// MENSAJES
// ==========================================
let mensajes = [];

async function cargarMensajes() {
    await intentar(async () => {
        const json = await api('GET', '/api/contacto');
        mensajes = json.data || [];
        badge('badge-mensajes', json.sinLeer || 0);
        dibujarMensajes();
    });
}

function dibujarMensajes() {
    const contenedor = $('lista-mensajes');
    contenedor.replaceChildren();
    if (!mensajes.length) {
        contenedor.append(el('p', { class: 'vacio', text: 'No hay mensajes.' }));
        return;
    }
    contenedor.append(el('div', { class: 'lista' }, mensajes.map(tarjetaMensaje)));
}

function tarjetaMensaje(m) {
    const tel = soloNumeros(m.telefono);
    return el('article', { class: `tarjeta mensaje${m.leido ? '' : ' sin-leer'}` }, [
        el('div', { class: 'pedido-cabecera' }, [
            el('strong', { text: m.nombre }),
            !m.leido && el('span', { class: 'estado estado-pendiente', text: 'Nuevo' }),
            el('span', { class: 'fecha', text: fecha(m.fecha) })
        ]),
        el('div', { class: 'contacto' }, [
            el('a', { href: `mailto:${m.email}`, text: m.email }),
            tel && el('a', { href: `https://wa.me/${tel}`, target: '_blank', rel: 'noopener' }, [el('i', { class: 'fa-brands fa-whatsapp' }), ` ${m.telefono}`]),
            m.servicio && el('span', { text: `Servicio: ${m.servicio}` })
        ]),
        el('p', { class: 'mensaje-texto', text: m.mensaje }),
        el('div', { class: 'acciones' }, [
            el('a', { class: 'btn-secundario', href: `mailto:${m.email}?subject=${encodeURIComponent('Re: tu consulta a Beliza Castillo')}` }, 'Responder por email'),
            el('button', {
                class: 'btn-secundario',
                text: m.leido ? 'Marcar como no leído' : 'Marcar como leído',
                onclick: () => intentar(async () => {
                    await api('PATCH', `/api/contacto/${encodeURIComponent(m.id)}`, { leido: !m.leido });
                    await cargarMensajes();
                })
            }),
            el('button', {
                class: 'btn-secundario btn-peligro',
                text: 'Borrar',
                onclick: () => {
                    if (!confirm(`¿Borrar el mensaje de ${m.nombre}? No se puede deshacer.`)) return;
                    intentar(async () => {
                        await api('DELETE', `/api/contacto/${encodeURIComponent(m.id)}`);
                        await cargarMensajes();
                    }, 'Mensaje borrado');
                }
            })
        ])
    ]);
}

// ==========================================
// SERVICIOS
// ==========================================
const CAMPOS_SERVICIO = [
    { campo: 'title', etiqueta: 'Nombre', requerido: true },
    { campo: 'category', etiqueta: 'Categoría', requerido: true },
    { campo: 'price', etiqueta: 'Precio (ARS)', tipo: 'number', requerido: true },
    { campo: 'description', etiqueta: 'Descripción', tipo: 'textarea', ancho: true },
    { campo: 'image', etiqueta: 'Imagen (ruta o link)', ancho: true },
    { campo: 'hotmart', etiqueta: 'Link de pago internacional (Hotmart)', ancho: true }
];

async function cargarServicios() {
    await intentar(async () => {
        // La lista es pública, pero usamos la misma conexión
        const servicios = (await api('GET', '/api/servicios')).data || [];
        const contenedor = $('lista-servicios');
        contenedor.replaceChildren();
        if (!servicios.length) {
            contenedor.append(el('p', { class: 'vacio', text: 'No hay servicios cargados. Podés cargarlos con "npm run seed" o con "Nuevo servicio".' }));
            return;
        }
        contenedor.append(el('div', { class: 'lista' }, servicios.map(s => formularioServicio(s))));
    });
}

// Las imágenes de servicios.json tienen rutas relativas a pages/Servicios/
const rutaImagen = (img) => !img ? '../../img/Logo%20Blanco.png' : /^https?:/.test(img) ? img : `../Servicios/${img}`;

function formularioServicio(servicio = null) {
    const nuevo = !servicio;
    const vista = el('img', { src: rutaImagen(servicio?.image), alt: '', onerror: (e) => { e.target.src = '../../img/Logo%20Blanco.png'; } });

    const campos = CAMPOS_SERVICIO.map(({ campo, etiqueta, tipo, requerido, ancho }) => {
        const id = `srv-${servicio?.id ?? 'nuevo'}-${campo}`;
        const props = { id, name: campo, required: requerido, value: tipo === 'textarea' ? undefined : (servicio?.[campo] ?? '') };
        if (tipo === 'number') Object.assign(props, { type: 'number', min: '1', step: '1' });
        const input = tipo === 'textarea' ? el('textarea', props, servicio?.[campo] ?? '') : el('input', props);
        if (campo === 'image') input.addEventListener('change', () => { vista.src = rutaImagen(input.value.trim()); });
        return el('div', { class: ancho ? 'ancho' : '' }, [el('label', { for: id, text: etiqueta }), input]);
    });

    const form = el('form', { class: 'tarjeta servicio-form' }, [
        vista,
        el('div', { class: 'campos' }, campos),
        el('div', { class: 'acciones' }, [
            nuevo
                ? el('button', { type: 'button', class: 'btn-secundario', text: 'Cancelar', onclick: () => form.remove() })
                : el('button', {
                    type: 'button',
                    class: 'btn-secundario btn-peligro',
                    text: 'Eliminar',
                    onclick: () => {
                        if (!confirm(`¿Eliminar "${servicio.title}" de la página? No se puede deshacer.`)) return;
                        intentar(async () => {
                            await api('DELETE', `/api/servicios/${encodeURIComponent(servicio.id)}`);
                            await cargarServicios();
                        }, 'Servicio eliminado');
                    }
                }),
            el('button', { type: 'submit', class: 'btn-principal chico', text: nuevo ? 'Crear servicio' : 'Guardar cambios' })
        ])
    ]);

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        const datos = {};
        for (const { campo } of CAMPOS_SERVICIO) {
            const valor = form.elements[campo].value.trim();
            if (campo === 'price') datos.price = Number(valor);
            else if (valor) datos[campo] = valor;
        }
        // Los campos opcionales vacíos no se mandan (al editar, quedan como estaban)
        intentar(async () => {
            if (nuevo) await api('POST', '/api/servicios', datos);
            else await api('PUT', `/api/servicios/${encodeURIComponent(servicio.id)}`, datos);
            await cargarServicios();
        }, nuevo ? 'Servicio creado' : 'Cambios guardados');
    });

    return form;
}

$('btn-nuevo-servicio').addEventListener('click', () => {
    const contenedor = $('lista-servicios');
    if (contenedor.querySelector('form[data-nuevo]')) return;
    const form = formularioServicio();
    form.dataset.nuevo = '1';
    contenedor.prepend(form);
    form.querySelector('input').focus();
});

mostrarVista();
