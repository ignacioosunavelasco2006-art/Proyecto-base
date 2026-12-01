// =====================================================================
//  ERRORES: aquí se decide qué responder cuando algo falla
//
//  Códigos que usamos:
//    400  los datos enviados están mal
//    404  no se encontró lo que se pedía
//    409  ya existe un registro con ese valor
//    500  fallo interno del servidor
//    503  no hay conexión con la base de datos
// =====================================================================

// Error que lanzamos nosotros, con su código y un mensaje claro
class ErrorDeApi extends Error {
  constructor(estado, mensaje) {
    super(mensaje);
    this.estado = estado;
  }
}

// Busca en la respuesta de MongoDB qué campos no cumplieron las reglas
function camposInvalidos(detalle, prefijo = '') {
  const campos = [];

  for (const regla of detalle?.schemaRulesNotSatisfied || []) {
    // Campos obligatorios que faltan
    for (const nombre of regla.missingProperties || []) {
      campos.push(`${prefijo}${nombre} (falta)`);
    }

    // Campos con un valor incorrecto
    for (const propiedad of regla.propertiesNotSatisfied || []) {
      campos.push(prefijo + propiedad.propertyName);
    }
  }

  return campos;
}

// Convierte cualquier error en { estado, mensaje }
function traducirError(error) {
  if (error instanceof ErrorDeApi) {
    return { estado: error.estado, mensaje: error.message };
  }

  // El texto recibido no es un JSON correcto
  if (error.type === 'entity.parse.failed') {
    return { estado: 400, mensaje: 'El JSON enviado está mal escrito' };
  }

  // MongoDB: valor repetido en un índice único
  if (error.code === 11000) {
    const campo = Object.keys(error.keyPattern || {}).join(', ');
    return { estado: 409, mensaje: `Ya existe un registro con ese valor en: ${campo}` };
  }

  // MongoDB: no se cumplen las reglas del esquema
  if (error.code === 121) {
    const campos = camposInvalidos(error.errInfo?.details);
    const lista = campos.length ? `. Revisa: ${campos.join(', ')}` : '';
    return { estado: 400, mensaje: `Los datos no cumplen las reglas de la base${lista}` };
  }

  // MongoDB apagado o sin conexión
  if (error.name === 'MongoServerSelectionError' || error.name?.startsWith('MongoNetwork')) {
    return { estado: 503, mensaje: 'No hay conexión con la base de datos' };
  }

  // Otro rechazo de MongoDB (por ejemplo, un nombre de campo no permitido)
  if (error.name === 'MongoServerError') {
    return { estado: 400, mensaje: 'La base de datos rechazó la operación' };
  }

  // Otros errores de la petición que detecta Express
  if (error.status >= 400 && error.status < 500) {
    return { estado: error.status, mensaje: 'La petición no es válida' };
  }

  return { estado: 500, mensaje: 'Error interno del servidor' };
}

// Último paso de Express: todos los errores terminan aquí
function responderError(error, peticion, respuesta, siguiente) {
  const { estado, mensaje } = traducirError(error);

  // El detalle técnico se muestra solo en la terminal, no al usuario
  if (estado >= 500) {
    console.error(error);
  }

  respuesta.status(estado).json({ error: mensaje });
}

module.exports = { ErrorDeApi, responderError };
