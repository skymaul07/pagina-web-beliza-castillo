document.addEventListener('DOMContentLoaded', () => {
    const tablaCarrito = document.getElementById('tabla_carrito');
    const totalGeneral = document.getElementById('total_general');
    const btnVaciar = document.getElementById('btn-vaciar');
    const btnFinalizar = document.getElementById('btn-finalizar');
    const contadorCarrito = document.getElementById('contador-carrito');
    
    const toast = document.getElementById('toast');
    const toastMensaje = document.getElementById('toastMensaje');
    const btnCerrarToast = document.getElementById('btnCerrarToast');

    function mostrarToast(mensaje) {
        if (toast && toastMensaje) {
            toastMensaje.textContent = mensaje;
            toast.style.display = 'block';
            setTimeout(() => { toast.style.display = 'none'; }, 4000);
        }
    }

    if (btnCerrarToast) {
        btnCerrarToast.addEventListener('click', () => { toast.style.display = 'none'; });
    }

    function actualizarContadorNav(carrito) {
        if (contadorCarrito) {
            const totalItems = carrito.reduce((acc, prod) => acc + (parseInt(prod.cantidad) || 1), 0);
            contadorCarrito.textContent = totalItems;
        }
    }

    function cargarProductosCarrito() {
        const carrito = JSON.parse(localStorage.getItem('carritoDeCompras')) || [];
        actualizarContadorNav(carrito);

        if (!tablaCarrito) return;
        tablaCarrito.innerHTML = '';

        if (carrito.length === 0) {
            tablaCarrito.innerHTML = `
                <tr>
                    <td colspan="6" style="padding: 40px; color: #777; font-size: 16px;">
                         Tu carrito está vacío. ¡Visita la sección de Servicios para añadir uno!
                    </td>
                </tr>
            `;
            if (totalGeneral) totalGeneral.textContent = '$0';
            return;
        }

        let totalAcumulado = 0;

        carrito.forEach((producto, index) => {
            const nombreServicio = producto.titulo || producto.nombre || producto.title || producto.name || 'Servicio Personalizado';
            
            let precioBruto = producto.precio || producto.price || 0;
            if (typeof precioBruto === 'string') {
                precioBruto = precioBruto.replace(/[^0-9.,]/g, '').replace('.', '').replace(',', '.');
            }
            const precio = parseFloat(precioBruto) || 0;
            
            const cantidad = parseInt(producto.cantidad) || 1;
            const subtotal = precio * cantidad;
            totalAcumulado += subtotal;

            // Usamos la imagen guardada con el producto (rutas locales de servicios.json)
            let rutaFinalImagen = producto.image || '../../img/Logo%20Blanco.png';

            const fila = document.createElement('tr');
            fila.innerHTML = `
                <td>
                    <button class="btn-remover" data-index="${index}">
                        <i class="fa-solid fa-trash-can"></i>
                    </button>
                </td>
                <td>
                    <img src="${rutaFinalImagen}" alt="${nombreServicio}" class="img-producto-carrito" onerror="this.src='../../img/Logo%20Blanco.png';">
                </td>
                <td class="nombre-servicio-td">
                    ${nombreServicio}
                </td>
                <td>
                    $${precio.toLocaleString('es-AR')}
                </td>
                <td>
                    <input type="number" class="input-cantidad" min="1" value="${cantidad}" data-index="${index}">
                </td>
                <td class="subtotal-celda">
                    $${subtotal.toLocaleString('es-AR')}
                </td>
            `;
            tablaCarrito.appendChild(fila);
        });

        if (totalGeneral) {
            totalGeneral.textContent = `$${totalAcumulado.toLocaleString('es-AR')}`;
        }

        mostrarPagoInternacional(carrito);
        asignarEventosAcciones();
    }


    // Hotmart cobra un servicio por compra, así que mostramos un link por cada servicio del carrito.
    // Los links se leen de servicios.json para que siempre estén actualizados.
    async function mostrarPagoInternacional(carrito) {
        const bloque = document.getElementById('bloque-internacional');
        const lista = document.getElementById('lista-internacional');
        if (!bloque || !lista) return;
        if (carrito.length === 0) { bloque.style.display = 'none'; return; }

        let catalogo = [];
        try {
            catalogo = await (await fetch('../Servicios/servicios.json')).json();
        } catch (error) {
            console.error('No se pudo leer servicios.json:', error);
        }

        lista.innerHTML = carrito.map(item => {
            const servicio = catalogo.find(s => String(s.id) === String(item.id) || s.title === item.title);
            const link = servicio?.hotmart;
            const nombre = item.title || item.titulo || item.nombre || 'Servicio';
            return `
                <div class="fila-internacional">
                    <span>${nombre}</span>
                    ${link
                        ? `<a href="${link}" target="_blank" rel="noopener">Pagar</a>`
                        : `<span class="sin-link">Consultame por WhatsApp</span>`}
                </div>`;
        }).join('');
        bloque.style.display = 'block';
    }

    function asignarEventosAcciones() {
        const carrito = JSON.parse(localStorage.getItem('carritoDeCompras')) || [];

        const inputsCantidad = document.querySelectorAll('.input-cantidad');
        inputsCantidad.forEach(input => {
            input.addEventListener('change', (e) => {
                const idx = e.target.getAttribute('data-index');
                let nuevaCantidad = parseInt(e.target.value);
                
                if (nuevaCantidad < 1 || isNaN(nuevaCantidad)) nuevaCantidad = 1;
                
                carrito[idx].cantidad = nuevaCantidad;
                localStorage.setItem('carritoDeCompras', JSON.stringify(carrito));
                cargarProductosCarrito();
            });
        });

        const botonesRemover = document.querySelectorAll('.btn-remover');
        botonesRemover.forEach(boton => {
            boton.addEventListener('click', (e) => {
                const idx = e.currentTarget.getAttribute('data-index');
                carrito.splice(idx, 1);
                localStorage.setItem('carritoDeCompras', JSON.stringify(carrito));
                mostrarToast('Producto eliminado.');
                cargarProductosCarrito();
            });
        });
    }

    if (btnVaciar) {
        btnVaciar.addEventListener('click', () => {
            const carrito = JSON.parse(localStorage.getItem('carritoDeCompras')) || [];
            if (carrito.length === 0) return;
            localStorage.removeItem('carritoDeCompras');
            mostrarToast('Se ha vaciado el carrito.');
            cargarProductosCarrito();
        });
    }

    // ==========================================
    // PAGO EN ARGENTINA
    // Con backend: pedimos nombre y email, el servidor arma el pago y vamos a Mercado Pago.
    // Sin backend: enviamos el pedido por WhatsApp.
    // ==========================================
    const API_URL = window.BELIZA_API_URL || '';
    const WHATSAPP = '5491166180304';
    const formComprador = document.getElementById('datos-comprador');
    const errorPago = document.getElementById('error-pago');

    function leerCarrito() {
        return JSON.parse(localStorage.getItem('carritoDeCompras')) || [];
    }

    function pedirPorWhatsApp(carrito) {
        const lineas = carrito.map(p => `• ${p.title || p.titulo || p.nombre || 'Servicio'} x${parseInt(p.cantidad) || 1}`);
        const texto = `Hola Beliza! Quiero reservar:\n${lineas.join('\n')}\nTotal: ${totalGeneral ? totalGeneral.textContent : ''}`;
        window.open(`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(texto)}`, '_blank');
    }

    if (btnFinalizar) {
        btnFinalizar.addEventListener('click', () => {
            const carrito = leerCarrito();
            if (carrito.length === 0) {
                mostrarToast('El carrito está vacío.');
                return;
            }
            if (!API_URL || !formComprador) {
                pedirPorWhatsApp(carrito);
                return;
            }
            formComprador.style.display = 'block';
            formComprador.scrollIntoView({ behavior: 'smooth', block: 'center' });
            document.getElementById('comprador-nombre').focus();
        });
    }

    if (formComprador) {
        formComprador.addEventListener('submit', async (e) => {
            e.preventDefault();
            const carrito = leerCarrito();
            if (carrito.length === 0) {
                mostrarToast('El carrito está vacío.');
                return;
            }
            const boton = formComprador.querySelector('button[type="submit"]');
            boton.disabled = true;
            boton.textContent = 'Preparando el pago...';
            errorPago.textContent = '';

            try {
                const res = await fetch(`${API_URL}/api/pedidos`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        items: carrito.map(p => ({ id: String(p.id), cantidad: parseInt(p.cantidad) || 1 })),
                        comprador: {
                            nombre: formComprador.nombre.value,
                            email: formComprador.email.value,
                            telefono: formComprador.telefono.value
                        }
                    })
                });
                const json = await res.json().catch(() => ({}));
                // Si los pagos online todavía no están activados, seguimos por WhatsApp
                if (res.status === 503) {
                    pedirPorWhatsApp(carrito);
                    boton.disabled = false;
                    boton.textContent = 'Ir a Mercado Pago';
                    return;
                }
                if (res.ok && json.data?.init_point) {
                    window.location.href = json.data.init_point;
                    return;
                }
                errorPago.textContent = json.message || 'No se pudo iniciar el pago. Probá de nuevo o escribime por WhatsApp.';
            } catch {
                errorPago.textContent = 'No se pudo iniciar el pago. Probá de nuevo o escribime por WhatsApp.';
            }
            boton.disabled = false;
            boton.textContent = 'Ir a Mercado Pago';
        });
    }

    // Al volver de Mercado Pago la dirección trae ?pago=aprobado | pendiente | rechazado
    function mostrarResultadoPago() {
        const aviso = document.getElementById('aviso-pago');
        const resultado = new URLSearchParams(window.location.search).get('pago');
        const textos = {
            aprobado: '✨ ¡Gracias! Tu pago fue aprobado. Escribime por WhatsApp para que coordinemos el día y horario de tu sesión.',
            pendiente: '⏳ Tu pago quedó pendiente. Apenas Mercado Pago lo confirme, te escribo para coordinar.',
            rechazado: 'El pago no se completó. Podés intentarlo de nuevo o escribirme por WhatsApp.'
        };
        if (!aviso || !textos[resultado]) return;

        aviso.textContent = textos[resultado];
        aviso.className = `aviso-pago ${resultado}`;
        aviso.style.display = 'block';
        if (resultado !== 'rechazado') localStorage.removeItem('carritoDeCompras');
        history.replaceState(null, '', window.location.pathname);
    }

    mostrarResultadoPago();
    cargarProductosCarrito();
});