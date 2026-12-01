// =====================================================================
//  CARRITO: crear, añadir productos y quitarlos
// =====================================================================

const express = require('express');
const { obtenerDb } = require('../conexion');
const { convertirEnId, manejarErrores, calcularTotal } = require('../ayudas');
const { ErrorDeApi } = require('../errores');
const { CANTIDAD_MAXIMA, leerCantidad } = require('../validaciones');

const rutas = express.Router();

// Busca un carrito por su id. Si no existe, responde 404
async function buscarCarrito(id) {
  const carrito = await obtenerDb().collection('carritos').findOne({
    _id: convertirEnId(id, 'carrito'),
  });

  if (!carrito) {
    throw new ErrorDeApi(404, 'Carrito no encontrado');
  }

  return carrito;
}

// Cambia los productos de un carrito activo sin perder cambios simultáneos.
//
// Cada carrito tiene un número de "version". Solo se guarda si nadie
// lo modificó desde que lo leímos; si alguien lo hizo, se vuelve a leer.
async function modificarCarrito(id, cambiar) {
  const carritos = obtenerDb().collection('carritos');

  for (let intento = 1; intento <= 20; intento++) {
    const carrito = await buscarCarrito(id);

    if (carrito.estado !== 'activo') {
      throw new ErrorDeApi(409, 'Este carrito ya fue pagado');
    }

    const versionLeida = carrito.version ?? null;   // null = aún sin versión

    cambiar(carrito);
    carrito.total = calcularTotal(carrito.items);
    carrito.version = (versionLeida || 0) + 1;

    const resultado = await carritos.updateOne(
      { _id: carrito._id, estado: 'activo', version: versionLeida },
      { $set: { items: carrito.items, total: carrito.total, version: carrito.version } },
    );

    if (resultado.matchedCount === 1) {
      return carrito;
    }
  }

  throw new ErrorDeApi(409, 'El carrito está cambiando. Intenta de nuevo');
}

// Crear un carrito vacío (es lo que hace la tienda)
// Si se envían datos, la petición pasa al CRUD, que crea el carrito con ellos
rutas.post('/carritos', manejarErrores(async (peticion, respuesta, siguiente) => {
  const datos = peticion.body;

  if (datos && Object.keys(datos).length > 0) {
    siguiente();
    return;
  }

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
  const cantidad = leerCantidad(peticion.body.cantidad);

  const producto = await obtenerDb().collection('productos').findOne({
    _id: convertirEnId(peticion.body.productoId, 'productoId'),
  });

  if (!producto || !producto.activo) {
    throw new ErrorDeApi(404, 'Producto no disponible');
  }

  const carrito = await modificarCarrito(peticion.params.id, actual => {
    // ¿El producto ya estaba en el carrito?
    const itemExistente = actual.items.find(
      item => String(item.productoId) === String(producto._id),
    );

    if (!itemExistente) {
      // No estaba: lo agregamos copiando su nombre y precio
      actual.items.push({
        productoId: producto._id,
        nombre: producto.nombre,
        precio: producto.precio,
        cantidad: cantidad,
      });
      return;
    }

    if (itemExistente.cantidad + cantidad > CANTIDAD_MAXIMA) {
      throw new ErrorDeApi(400, `Máximo ${CANTIDAD_MAXIMA} unidades por producto`);
    }

    // Ya estaba: solo aumentamos la cantidad
    itemExistente.cantidad += cantidad;
  });

  respuesta.json(carrito);
}));

// Quitar un producto del carrito (:pid es el id del producto)
rutas.delete('/carritos/:id/items/:pid', manejarErrores(async (peticion, respuesta) => {
  const carrito = await modificarCarrito(peticion.params.id, actual => {
    // Nos quedamos con todos los productos MENOS el que queremos quitar
    actual.items = actual.items.filter(
      item => String(item.productoId) !== peticion.params.pid,
    );
  });

  respuesta.json(carrito);
}));

module.exports = rutas;
