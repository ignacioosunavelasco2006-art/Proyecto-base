// =====================================================================
//  PAGO (CHECKOUT): es simulado, se aprueba al azar el 80 % de las veces
//
//  Pasos:
//    1. Revisar los datos del formulario
//    2. Reservar el carrito (así no se puede pagar dos veces)
//    3. Guardar al comprador
//    4. "Cobrar" y guardar el pedido
//    5. Si se aprobó, sumar las compras; si no, liberar el carrito
// =====================================================================

const express = require('express');
const { obtenerDb } = require('../conexion');
const { convertirEnId, manejarErrores, calcularTotal } = require('../ayudas');
const { ErrorDeApi } = require('../errores');
const { leerDatosDePago } = require('../validaciones');

const rutas = express.Router();

// Marca el carrito como "convertido" en una sola operación.
// Si llegan dos pagos a la vez, solo uno lo consigue.
async function reservarCarrito(id) {
  const carritos = obtenerDb().collection('carritos');

  const carrito = await carritos.findOneAndUpdate(
    { _id: id, estado: 'activo', 'items.0': { $exists: true } },   // con productos
    { $set: { estado: 'convertido' }, $inc: { version: 1 } },
    { returnDocument: 'after' },
  );

  if (carrito) {
    return carrito;
  }

  // No se pudo: averiguamos por qué
  const existente = await carritos.findOne({ _id: id });

  if (!existente) {
    throw new ErrorDeApi(404, 'Carrito no encontrado');
  }

  if (existente.estado !== 'activo') {
    throw new ErrorDeApi(409, 'Este carrito ya fue pagado');
  }

  throw new ErrorDeApi(400, 'Carrito vacío');
}

// El carrito vuelve a estar disponible para reintentar
async function liberarCarrito(id) {
  await obtenerDb().collection('carritos').updateOne(
    { _id: id },
    { $set: { estado: 'activo' } },
  );
}

// Crea el cliente, o actualiza su nombre si el correo ya existe
async function guardarCliente({ nombre, email }) {
  const cliente = await obtenerDb().collection('clientes').findOneAndUpdate(
    { email },
    { $set: { nombre }, $setOnInsert: { creadoEn: new Date() } },
    { upsert: true, returnDocument: 'after' },
  );

  // En el pedido se guarda una copia, más el id para relacionarlos
  return { clienteId: cliente._id, nombre, email };
}

// Guarda el pedido con el siguiente número libre.
// El índice único de "numero" impide repetidos: si dos pedidos eligen
// el mismo, uno recibe el error 11000 y prueba con el siguiente.
async function guardarPedido(datos) {
  const pedidos = obtenerDb().collection('pedidos');

  for (let intento = 1; intento <= 50; intento++) {
    const [ultimo] = await pedidos.find().sort({ numero: -1 }).limit(1).toArray();
    const pedido = { numero: (ultimo?.numero || 0) + 1, ...datos };

    try {
      await pedidos.insertOne(pedido);
      return pedido;
    } catch (error) {
      if (error.code !== 11000) {
        throw error;
      }
    }
  }

  throw new ErrorDeApi(409, 'Hay muchos pedidos a la vez. Intenta de nuevo');
}

// Suma las unidades vendidas a cada producto
async function sumarCompras(items) {
  for (const item of items) {
    await obtenerDb().collection('productos').updateOne(
      { _id: item.productoId },
      { $inc: { 'contadores.compras': item.cantidad } },
    );
  }
}

rutas.post('/carritos/:id/checkout', manejarErrores(async (peticion, respuesta) => {
  const carritoId = convertirEnId(peticion.params.id, 'carrito');
  const { metodo, referencia, cliente } = leerDatosDePago(peticion.body);

  const carrito = await reservarCarrito(carritoId);
  let pedido;

  try {
    const comprador = await guardarCliente(cliente);

    // "Cobrar" (Math.random da un número entre 0 y 1)
    const aprobado = Math.random() < 0.8;

    pedido = await guardarPedido({
      cliente: comprador,
      items: carrito.items,
      total: calcularTotal(carrito.items),
      fecha: new Date(),
      pago: { metodo, referencia, aprobado },
      estado: aprobado ? 'pagado' : 'rechazado',
    });
  } catch (error) {
    await liberarCarrito(carritoId);     // algo falló: no se pierde el carrito
    throw error;
  }

  if (pedido.pago.aprobado) {
    await sumarCompras(pedido.items);
  } else {
    await liberarCarrito(carritoId);
  }

  respuesta.json(pedido);
}));

module.exports = rutas;
