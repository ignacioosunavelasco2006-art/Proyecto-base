// =====================================================================
//  REPORTES: productos más vistos y más comprados
//
//  GET /api/reportes
//  GET /api/reportes?desde=2026-12-01&hasta=2026-12-31
//
//  Los datos salen del historial:
//    más vistos    -> colección "eventos" (una entrada por cada vista)
//    más comprados -> colección "pedidos" (solo los pagados)
//
//  Se usa "aggregate": una cadena de pasos que filtra, agrupa y ordena.
// =====================================================================

const express = require('express');
const { obtenerDb } = require('../conexion');
const { manejarErrores } = require('../ayudas');
const { ErrorDeApi } = require('../errores');

const rutas = express.Router();

const CUANTOS = 5;                    // productos en cada lista
const HORA_BOLIVIA = '-04:00';

// Comprueba que la fecha venga como AAAA-MM-DD y que exista
function leerDia(valor, campo) {
  if (valor === undefined || valor === '') {
    return null;
  }

  const forma = typeof valor === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(valor);
  const fecha = new Date(`${valor}T00:00:00Z`);

  // La segunda condición descarta días que no existen, como 2026-02-31
  if (!forma || isNaN(fecha) || !fecha.toISOString().startsWith(valor)) {
    throw new ErrorDeApi(400, `El campo "${campo}" debe ser una fecha AAAA-MM-DD`);
  }

  return new Date(`${valor}T00:00:00${HORA_BOLIVIA}`);   // inicio del día en Bolivia
}

// Arma el filtro de fechas. Devuelve {} si no se pidió ninguna
function filtroDeFechas({ desde, hasta }) {
  const inicio = leerDia(desde, 'desde');
  const ultimoDia = leerDia(hasta, 'hasta');

  if (inicio && ultimoDia && inicio > ultimoDia) {
    throw new ErrorDeApi(400, '"desde" no puede ser posterior a "hasta"');
  }

  const rango = {};

  if (inicio) {
    rango.$gte = inicio;                                  // desde ese día
  }

  if (ultimoDia) {
    const diaSiguiente = ultimoDia.getTime() + 24 * 60 * 60 * 1000;
    rango.$lt = new Date(diaSiguiente);                   // incluye todo el día "hasta"
  }

  return inicio || ultimoDia ? { fecha: rango } : {};
}

function buscarMasVistos(fechas) {
  return obtenerDb().collection('eventos').aggregate([
    // 1. Solo las vistas del periodo
    { $match: { tipo: 'vista', ...fechas } },

    // 2. Contar cuántas tiene cada producto
    { $group: { _id: '$productoId', vistas: { $sum: 1 } } },

    // 3. Traer los datos del producto (como un JOIN)
    { $lookup: { from: 'productos', localField: '_id', foreignField: '_id', as: 'producto' } },
    { $unwind: '$producto' },             // descarta productos ya borrados

    // 4. Ordenar de mayor a menor y quedarse con los primeros
    { $sort: { vistas: -1, _id: 1 } },
    { $limit: CUANTOS },

    // 5. Elegir qué campos se devuelven
    { $project: { nombre: '$producto.nombre', categoriaSlug: '$producto.categoriaSlug', vistas: 1 } },
  ]).toArray();
}

function buscarMasComprados(fechas) {
  return obtenerDb().collection('pedidos').aggregate([
    // 1. Solo los pedidos pagados del periodo
    { $match: { estado: 'pagado', ...fechas } },

    // 2. Separar cada producto de cada pedido
    { $unwind: '$items' },

    // 3. Sumar por producto. El nombre sale de la copia guardada en el pedido
    { $group: {
      _id: '$items.productoId',
      nombre: { $last: '$items.nombre' },
      unidades: { $sum: '$items.cantidad' },
      pedidos: { $addToSet: '$_id' },
      ingresos: { $sum: { $multiply: ['$items.precio', '$items.cantidad'] } },
    } },

    // 4. Ordenar y quedarse con los primeros
    { $sort: { unidades: -1, ingresos: -1, _id: 1 } },
    { $limit: CUANTOS },

    // 5. Dar formato: cantidad de pedidos e ingresos con 2 decimales
    { $project: {
      nombre: 1,
      unidades: 1,
      pedidos: { $size: '$pedidos' },
      ingresos: { $round: ['$ingresos', 2] },
    } },
  ]).toArray();
}

rutas.get('/reportes', manejarErrores(async (peticion, respuesta) => {
  const fechas = filtroDeFechas(peticion.query);

  respuesta.json({
    masVistos: await buscarMasVistos(fechas),
    masComprados: await buscarMasComprados(fechas),
  });
}));

module.exports = rutas;
