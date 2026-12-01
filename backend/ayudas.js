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

module.exports = { convertirEnId, manejarErrores, calcularTotal };
