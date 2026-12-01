// =====================================================================
//  REPORTES: productos más vistos y más comprados
// =====================================================================

const express = require('express');
const { obtenerDb } = require('../conexion');
const { manejarErrores } = require('../ayudas');

const rutas = express.Router();

// GET /api/reportes
rutas.get('/reportes', manejarErrores(async (peticion, respuesta) => {
  const productos = obtenerDb().collection('productos');

  // Campos que queremos traer de cada producto
  const campos = { nombre: 1, categoriaSlug: 1, contadores: 1 };

  // Los 5 con más vistas (-1 significa de mayor a menor)
  const masVistos = await productos
    .find({}, { projection: campos })
    .sort({ 'contadores.vistas': -1 })
    .limit(5)
    .toArray();

  // Los 5 con más compras
  const masComprados = await productos
    .find({}, { projection: campos })
    .sort({ 'contadores.compras': -1 })
    .limit(5)
    .toArray();

  respuesta.json({ masVistos, masComprados });
}));

module.exports = rutas;
