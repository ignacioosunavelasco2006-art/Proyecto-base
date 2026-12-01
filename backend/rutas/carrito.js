// =====================================================================
//  CARRITO: crear, añadir productos y quitarlos
// =====================================================================

const express = require('express');
const { obtenerDb } = require('../conexion');
const { convertirEnId, manejarErrores, calcularTotal } = require('../ayudas');

const rutas = express.Router();

// Crear un carrito vacío
rutas.post('/carritos', manejarErrores(async (peticion, respuesta) => {
  const carrito = {
    items: [],
    total: 0,
    estado: 'activo',
    creadoEn: new Date(),
  };

  const resultado = await obtenerDb().collection('carritos').insertOne(carrito);
  carrito._id = resultado.insertedId;

  respuesta.json(carrito);
}));

// Añadir un producto al carrito
rutas.post('/carritos/:id/items', manejarErrores(async (peticion, respuesta) => {
  const db = obtenerDb();
  const carritos = db.collection('carritos');

  // Paso 1: buscar el carrito y el producto
  const carrito = await carritos.findOne({
    _id: convertirEnId(peticion.params.id),
  });

  const producto = await db.collection('productos').findOne({
    _id: convertirEnId(peticion.body.productoId),
  });

  // Si no indican cantidad, es 1
  const cantidad = peticion.body.cantidad || 1;

  // Paso 2: ¿el producto ya estaba en el carrito?
  const itemExistente = carrito.items.find(
    item => String(item.productoId) === String(producto._id),
  );

  if (itemExistente) {
    // Ya estaba: solo aumentamos la cantidad
    itemExistente.cantidad += cantidad;
  } else {
    // No estaba: lo agregamos copiando su nombre y precio
    carrito.items.push({
      productoId: producto._id,
      nombre: producto.nombre,
      precio: producto.precio,
      cantidad: cantidad,
    });
  }

  // Paso 3: recalcular el total y guardar
  carrito.total = calcularTotal(carrito.items);

  await carritos.updateOne(
    { _id: carrito._id },
    { $set: { items: carrito.items, total: carrito.total } },
  );

  respuesta.json(carrito);
}));

// Quitar un producto del carrito (:pid es el id del producto)
rutas.delete('/carritos/:id/items/:pid', manejarErrores(async (peticion, respuesta) => {
  const carritos = obtenerDb().collection('carritos');

  const carrito = await carritos.findOne({
    _id: convertirEnId(peticion.params.id),
  });

  // Nos quedamos con todos los productos MENOS el que queremos quitar
  carrito.items = carrito.items.filter(
    item => String(item.productoId) !== peticion.params.pid,
  );

  carrito.total = calcularTotal(carrito.items);

  await carritos.updateOne(
    { _id: carrito._id },
    { $set: { items: carrito.items, total: carrito.total } },
  );

  respuesta.json(carrito);
}));

module.exports = rutas;
