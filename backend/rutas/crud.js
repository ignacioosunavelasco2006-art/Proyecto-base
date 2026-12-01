// =====================================================================
//  CRUD GENÉRICO: las mismas rutas sirven para todas las colecciones
//
//  OJO: en server.js este archivo se registra AL FINAL a propósito.
//  Express usa la primera ruta que coincide.
// =====================================================================

const express = require('express');
const { obtenerDb } = require('../conexion');
const { convertirEnId, manejarErrores, convertirTipos } = require('../ayudas');

const { ErrorDeApi } = require('../errores');

const rutas = express.Router();

// Comprueba que se haya enviado un objeto con al menos un campo
function leerDatos(cuerpo) {
  if (!cuerpo || Array.isArray(cuerpo) || Object.keys(cuerpo).length === 0) {
    throw new ErrorDeApi(400, 'Envía un objeto JSON con los datos');
  }

  return cuerpo;
}

// Respuesta común cuando el id no existe
function noEncontrado() {
  return new ErrorDeApi(404, 'No se encontró un registro con ese id');
}

const COLECCIONES = [
  'categorias',
  'productos',
  'clientes',
  'carritos',
  'pedidos',
  'eventos',
];

// Filtro previo: rechaza nombres de colección que no estén en la lista
rutas.use('/:col', (peticion, respuesta, siguiente) => {
  if (COLECCIONES.includes(peticion.params.col)) {
    siguiente();   // todo bien, continúa con la ruta
  } else {
    respuesta.status(404).json({ error: 'Colección inválida' });
  }
});

// LEER TODOS
rutas.get('/:col', manejarErrores(async (peticion, respuesta) => {
  const coleccion = obtenerDb().collection(peticion.params.col);

  const documentos = await coleccion.find().toArray();

  respuesta.json(documentos);
}));

// LEER UNO
rutas.get('/:col/:id', manejarErrores(async (peticion, respuesta) => {
  const coleccion = obtenerDb().collection(peticion.params.col);

  const documento = await coleccion.findOne({
    _id: convertirEnId(peticion.params.id),
  });

  if (!documento) {
    throw noEncontrado();
  }

  respuesta.json(documento);
}));

// CREAR
rutas.post('/:col', manejarErrores(async (peticion, respuesta) => {
  const coleccion = obtenerDb().collection(peticion.params.col);

  // "..." copia todos los campos que llegaron y añadimos la fecha
  const datos = leerDatos(peticion.body);
  const documento = { ...convertirTipos(datos), creadoEn: new Date() };

  const resultado = await coleccion.insertOne(documento);
  documento._id = resultado.insertedId;

  respuesta.status(201).json(documento);   // 201 = creado
}));

// ACTUALIZAR
rutas.put('/:col/:id', manejarErrores(async (peticion, respuesta) => {
  const coleccion = obtenerDb().collection(peticion.params.col);

  // El id no se puede cambiar: lo separamos del resto de datos
  const { _id, ...cambios } = peticion.body || {};

  const documento = await coleccion.findOneAndUpdate(
    { _id: convertirEnId(peticion.params.id) },
    { $set: convertirTipos(leerDatos(cambios)) },
    { returnDocument: 'after' },
  );

  if (!documento) {
    throw noEncontrado();
  }

  respuesta.json(documento);
}));

// BORRAR
rutas.delete('/:col/:id', manejarErrores(async (peticion, respuesta) => {
  const coleccion = obtenerDb().collection(peticion.params.col);

  const resultado = await coleccion.deleteOne({
    _id: convertirEnId(peticion.params.id),
  });

  if (resultado.deletedCount === 0) {
    throw noEncontrado();
  }

  respuesta.json(resultado);
}));

module.exports = rutas;
