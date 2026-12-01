// =====================================================================
//  VALIDACIONES: cantidades y datos de pago
// =====================================================================

const { ErrorDeApi } = require('./errores');

const CANTIDAD_MAXIMA = 99;                       // por producto
const CORREO = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;      // algo@algo.algo

// Devuelve la cantidad pedida (1 si no se indica)
function leerCantidad(valor) {
  if (valor === undefined) {
    return 1;
  }

  if (!Number.isInteger(valor) || valor < 1 || valor > CANTIDAD_MAXIMA) {
    throw new ErrorDeApi(400, `La cantidad debe ser un número entero entre 1 y ${CANTIDAD_MAXIMA}`);
  }

  return valor;
}

// Devuelve un texto sin espacios sobrantes, o lanza error si está vacío
function leerTextoObligatorio(valor, mensaje) {
  if (typeof valor !== 'string' || !valor.trim() || valor.trim().length > 100) {
    throw new ErrorDeApi(400, mensaje);
  }

  return valor.trim();
}

// Revisa el formulario de pago.
// Devuelve solo lo que se puede guardar: nunca el número completo.
function leerDatosDePago({ metodo, numero, cliente } = {}) {
  if (metodo !== 'tarjeta' && metodo !== 'paypal') {
    throw new ErrorDeApi(400, 'Elige un método de pago: tarjeta o paypal');
  }

  const nombre = leerTextoObligatorio(cliente?.nombre, 'Escribe tu nombre');

  const mensajeCorreo = 'Escribe un correo válido';
  const email = leerTextoObligatorio(cliente?.email, mensajeCorreo).toLowerCase();

  if (!CORREO.test(email)) {
    throw new ErrorDeApi(400, mensajeCorreo);
  }

  let referencia;

  if (metodo === 'tarjeta') {
    // Se permiten espacios y guiones: "4111 1111 1111 1111"
    const digitos = typeof numero === 'string' ? numero.replace(/[\s-]/g, '') : '';

    if (!/^\d{13,19}$/.test(digitos)) {
      throw new ErrorDeApi(400, 'El número de tarjeta debe tener entre 13 y 19 dígitos');
    }

    referencia = digitos.slice(-4);                 // últimos 4 dígitos
  } else {
    const cuenta = typeof numero === 'string' ? numero.trim() : '';

    if (!CORREO.test(cuenta)) {
      throw new ErrorDeApi(400, 'La cuenta PayPal debe ser un correo válido');
    }

    referencia = cuenta.split('@')[0].slice(0, 2) + '**';   // ej: "an**"
  }

  return { metodo, referencia, cliente: { nombre, email } };
}

module.exports = { CANTIDAD_MAXIMA, leerCantidad, leerDatosDePago };
