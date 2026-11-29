// Límite simple de pedidos por IP, en memoria.
// Alcanza para frenar envíos repetidos del formulario en un servidor chico como el de Render.
export const rateLimit = ({ ventanaMs = 15 * 60 * 1000, max = 5 } = {}) => {
  const registros = new Map();

  return (req, res, next) => {
    const ahora = Date.now();
    const ip = req.ip || req.socket?.remoteAddress || 'desconocida';
    const recientes = (registros.get(ip) || []).filter(t => ahora - t < ventanaMs);

    if (recientes.length >= max) {
      return res.status(429).json({
        success: false,
        message: 'Enviaste muchos mensajes seguidos. Probá de nuevo en unos minutos o escribime por WhatsApp.'
      });
    }

    recientes.push(ahora);
    registros.set(ip, recientes);
    next();
  };
};
