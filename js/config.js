// URL del backend (por ejemplo https://beliza-castillo-api.onrender.com), sin barra al final.
// Mientras esté vacía, Servicios usa servicios.json y Contacto envía por Formspree.
window.BELIZA_API_URL = 'https://pagina-web-beliza-castillo-api.onrender.com';

// El plan gratis de Render "duerme" el servidor tras 15 minutos sin uso y tarda ~1 minuto en despertar.
// Le avisamos apenas alguien entra a la página, así cuando llegue al carrito o al contacto ya está despierto.
if (window.BELIZA_API_URL) {
    fetch(window.BELIZA_API_URL + '/', { mode: 'no-cors' }).catch(() => {});
}
