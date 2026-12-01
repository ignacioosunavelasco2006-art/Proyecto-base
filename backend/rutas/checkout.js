// =====================================================================
//  PAGO (CHECKOUT): es simulado, se aprueba al azar el 80 % de las veces
// =====================================================================

const express = require('express');
const { obtenerDb } = require('../conexion');
const { convertirEnId, manejarErrores } = require('../ayudas');
const { ErrorDeApi } = require('../errores');

const rutas = express.Router();

rutas.post('/carritos/:id/checkout', manejarErrores(async (peticion, respuesta) => {
  const db = obtenerDb();
  const { metodo, numero, cliente } = peticion.body;

  // Paso 1: buscar el carrito y comprobar que tenga productos
  const carrito = await db.collection('carritos').findOne({
    _id: convertirEnId(peticion.params.id, 'carrito'),
  });

  if (!carrito) {
    throw new ErrorDeApi(404, 'Carrito no encontrado');
  }

  if (!carrito.items.length) {
    throw new ErrorDeApi(400, 'Carrito vacío');
  }

  // Paso 2: "cobrar" (Math.random da un número entre 0 y 1)
  const aprobado = Math.random() < 0.8;

  // Paso 3: armar el pedido
  const pedidosAnteriores = await db.collection('pedidos').countDocuments();

  const pedido = {
    numero: pedidosAnteriores + 1,
    cliente: cliente,
    items: carrito.items,
    total: carrito.total,
    fecha: new Date(),
    pago: {
      metodo: metodo,
      referencia: String(numero).slice(-4),   // solo los últimos 4 caracteres
      aprobado: aprobado,
    },
    estado: aprobado ? 'pagado' : 'rechazado',
  };

  // Paso 4: guardar el pedido (aprobado o no)
  await db.collection('pedidos').insertOne(pedido);

  // Paso 5: solo si se aprobó, sumar las compras y cerrar el carrito
  if (aprobado) {
    for (const item of carrito.items) {
      await db.collection('productos').updateOne(
        { _id: item.productoId },
        { $inc: { 'contadores.compras': item.cantidad } },
      );
    }

    await db.collection('carritos').updateOne(
      { _id: carrito._id },
      { $set: { estado: 'convertido' } },
    );
  }

  respuesta.json(pedido);
}));

module.exports = rutas;
