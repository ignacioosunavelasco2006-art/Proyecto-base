// =====================================================================
//  CATÁLOGO Y DETALLE DE PRODUCTO
// =====================================================================

const express = require('express');
const { obtenerDb } = require('../conexion');
const { convertirEnId, manejarErrores } = require('../ayudas');

const rutas = express.Router();

// Lista de productos. Ejemplo: /api/productos?categoria=relojes&q=acero
rutas.get('/productos', manejarErrores(async (peticion, respuesta) => {
  const categoria = peticion.query.categoria;
  const busqueda = peticion.query.q;

  // Siempre mostramos solo los productos activos
  const filtro = { activo: true };

  // Si eligieron una categoría, la agregamos al filtro
  if (categoria) {
    filtro.categoriaSlug = categoria;
  }

  // Si escribieron algo, lo buscamos en el nombre O en la descripción
  // ('i' significa que no importan mayúsculas ni minúsculas)
  if (busqueda) {
    filtro.$or = [
      { nombre: { $regex: busqueda, $options: 'i' } },
      { descripcion: { $regex: busqueda, $options: 'i' } },
    ];
  }

  const productos = await obtenerDb().collection('productos').find(filtro).toArray();

  respuesta.json(productos);
}));

// Detalle de un producto. Además registra que alguien lo vio
rutas.get('/ver/:id', manejarErrores(async (peticion, respuesta) => {
  const db = obtenerDb();
  const productoId = convertirEnId(peticion.params.id);

  // Paso 1: sumar 1 al contador de vistas y traer el producto actualizado
  const producto = await db.collection('productos').findOneAndUpdate(
    { _id: productoId },
    { $inc: { 'contadores.vistas': 1 } },
    { returnDocument: 'after' },
  );

  // Paso 2: guardar el evento con la fecha (historial de vistas)
  await db.collection('eventos').insertOne({
    productoId: productoId,
    tipo: 'vista',
    fecha: new Date(),
  });

  respuesta.json(producto);
}));

module.exports = rutas;
