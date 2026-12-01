// =====================================================================
//  FUNCIONES DE AYUDA: las usan varios archivos de rutas
// =====================================================================

const { ObjectId } = require('mongodb');

// Convierte un texto en el tipo de id que usa MongoDB
function convertirEnId(texto) {
  return new ObjectId(texto);
}

// Envuelve una ruta: si algo falla, responde con un error 400
function manejarErrores(ruta) {
  return (peticion, respuesta) => {
    ruta(peticion, respuesta).catch(error => {
      respuesta.status(400).json({ error: error.message });
    });
  };
}

// Suma precio x cantidad de todos los productos, con 2 decimales
function calcularTotal(items) {
  let total = 0;

  for (const item of items) {
    total += item.precio * item.cantidad;
  }

  return Number(total.toFixed(2));
}

// El JSON solo tiene textos, pero la base exige ids y fechas reales.
// Esta función convierte los campos "productoId" y "fecha" que lleguen.
function convertirTipos(datos) {
  const resultado = { ...datos };

  if (typeof resultado.productoId === 'string') {
    resultado.productoId = convertirEnId(resultado.productoId);
  }

  // Si la fecha no es válida, se deja igual para que la base la rechace
  if (typeof resultado.fecha === 'string' && !isNaN(Date.parse(resultado.fecha))) {
    resultado.fecha = new Date(resultado.fecha);
  }

  // También los productos dentro de un carrito o pedido
  if (Array.isArray(resultado.items)) {
    resultado.items = resultado.items.map(convertirTipos);
  }

  return resultado;
}

module.exports = { convertirEnId, manejarErrores, calcularTotal, convertirTipos };
