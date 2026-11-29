// Formulario de Contacto: si hay backend configurado, envía a la API; si no, sigue con Formspree.
document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('form-contacto');
    const aviso = document.getElementById('aviso-contacto');
    const API_URL = window.BELIZA_API_URL || '';
    if (!form || !API_URL) return;

    const mostrar = (texto, tipo) => {
        aviso.textContent = texto;
        aviso.className = `aviso-contacto ${tipo}`;
    };

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const boton = form.querySelector('.btn-enviar');
        boton.disabled = true;
        boton.textContent = 'Enviando...';

        const datos = {
            nombre: form.nombre.value,
            email: form.email.value,
            mensaje: form.mensaje.value,
            sitio_web: form.sitio_web.value
        };

        try {
            const res = await fetch(`${API_URL}/api/contacto`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(datos)
            });
            const json = await res.json().catch(() => ({}));
            if (res.ok) {
                mostrar(json.message || '¡Gracias! Te respondo a la brevedad.', 'ok');
                form.reset();
            } else {
                mostrar(json.message || 'No se pudo enviar. Probá de nuevo o escribime por WhatsApp.', 'error');
            }
        } catch {
            mostrar('No se pudo enviar. Probá de nuevo o escribime por WhatsApp.', 'error');
        } finally {
            boton.disabled = false;
            boton.textContent = 'Enviar Mensaje';
        }
    });
});
