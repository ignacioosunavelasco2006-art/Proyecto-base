// =====================================================================
//  FUNCIONES DE AYUDA: las usan varios archivos de rutas
// =====================================================================

const { ObjectId } = require('mongodb');
const { ErrorDeApi } = require('./errores');

// Convierte un texto en el tipo de id que usa MongoDB
// Un id válido tiene 24 caracteres: números y letras de la "a" a la "f"
function convertirEnId(texto, campo = 'id') {
  if (typeof texto !== 'string' || !/^[0-9a-f]{24}$/i.test(texto)) {
    throw new ErrorDeApi(400, `El campo "${campo}" no es un identificador válido`);
  }

  return new ObjectId(texto);
}

// Envuelve una ruta: si algo falla, envía el error a errores.js
function manejarErrores(ruta) {
  return (peticion, respuesta, siguiente) => {
    ruta(peticion, respuesta, siguiente).catch(siguiente);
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
    resultado.productoId = convertirEnId(resultado.productoId, 'productoId');
  }

  if (typeof resultado.clienteId === 'string') {
    resultado.clienteId = convertirEnId(resultado.clienteId, 'clienteId');
  }

  // El comprador dentro de un pedido
  if (resultado.cliente && typeof resultado.cliente === 'object') {
    resultado.cliente = convertirTipos(resultado.cliente);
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
