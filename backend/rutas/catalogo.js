// =====================================================================
//  CATÁLOGO Y DETALLE DE PRODUCTO
// =====================================================================

const express = require('express');
const { obtenerDb } = require('../conexion');
const { convertirEnId, manejarErrores } = require('../ayudas');
const { ErrorDeApi } = require('../errores');

const rutas = express.Router();

// Comprueba que un dato de la dirección sea un texto corto (o no venga)
function leerTexto(valor, campo) {
  if (valor === undefined) {
    return '';
  }

  if (typeof valor !== 'string' || valor.length > 100) {
    throw new ErrorDeApi(400, `El campo "${campo}" debe ser un texto de hasta 100 caracteres`);
  }

  return valor;
}

// Hace que símbolos como ( ) * ? se busquen tal cual, sin significado especial
function escaparBusqueda(texto) {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Catálogo de la tienda. Ejemplo: /api/catalogo?categoria=relojes&q=acero
// (/api/productos es el CRUD y muestra también los inactivos)
rutas.get('/catalogo', manejarErrores(async (peticion, respuesta) => {
  const categoria = leerTexto(peticion.query.categoria, 'categoria');
  const busqueda = leerTexto(peticion.query.q, 'q');

  // Siempre mostramos solo los productos activos
  const filtro = { activo: true };

  // Si eligieron una categoría, la agregamos al filtro
  if (categoria) {
    filtro.categoriaSlug = categoria;
  }

  // Si escribieron algo, lo buscamos en el nombre O en la descripción
  // ('i' significa que no importan mayúsculas ni minúsculas)
  if (busqueda) {
    const patron = escaparBusqueda(busqueda);

    filtro.$or = [
      { nombre: { $regex: patron, $options: 'i' } },
      { descripcion: { $regex: patron, $options: 'i' } },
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

  // Si no existe, no se registra ninguna vista
  if (!producto) {
    throw new ErrorDeApi(404, 'Producto no encontrado');
  }

  // Paso 2: guardar el evento con la fecha (historial de vistas)
  await db.collection('eventos').insertOne({
    productoId: productoId,
    tipo: 'vista',
    fecha: new Date(),
  });

  respuesta.json(producto);
}));

module.exports = rutas;
