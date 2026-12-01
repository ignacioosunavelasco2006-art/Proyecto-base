// =====================================================================
//  SERVIDOR DE LA JOYERÍA
//
//  Este archivo solo une las piezas y arranca. La lógica está en backend/
//
//  En cada ruta:
//    peticion  = lo que llega desde el navegador
//    respuesta = lo que el servidor devuelve
// =====================================================================

const express = require('express');
const { conectar, obtenerDb } = require('./backend/conexion');
const { ErrorDeApi, responderError } = require('./backend/errores');

const PUERTO = 3000;
const SOLO_ESTE_EQUIPO = '127.0.0.1';     // otros equipos de la red no pueden entrar

// Creamos la aplicación
const app = express();
app.use(express.json());                  // permite leer el JSON que llega
app.use(express.static('public'));        // entrega index.html y las imágenes

// Rutas de la API (todas empiezan con /api). EL ORDEN IMPORTA
app.use('/api', require('./backend/rutas/reportes'));
app.use('/api', require('./backend/rutas/catalogo'));
app.use('/api', require('./backend/rutas/carrito'));
app.use('/api', require('./backend/rutas/checkout'));
app.use('/api', require('./backend/rutas/crud'));      // la última ruta de datos

// Si ninguna ruta de la API coincidió
app.use('/api', (peticion, respuesta, siguiente) => {
  siguiente(new ErrorDeApi(404, 'Ruta no encontrada'));
});

// Todos los errores terminan aquí. Debe ir AL FINAL
app.use(responderError);

// Arranque: conectar a MongoDB y encender el servidor
async function arrancar() {
  await conectar();

  // Aviso si todavía no se cargaron los datos
  const cantidadDeProductos = await obtenerDb().collection('productos').countDocuments();

  if (cantidadDeProductos === 0) {
    console.log('La base está vacía. Ejecuta los scripts de la carpeta basedatos/ (ver README).');
  }

  const servidor = app.listen(PUERTO, SOLO_ESTE_EQUIPO, () => {
    console.log(`http://localhost:${PUERTO}`);
  });

  servidor.on('error', error => {
    const motivo = error.code === 'EADDRINUSE'
      ? `El puerto ${PUERTO} está ocupado. ¿La aplicación ya está abierta en otra terminal?`
      : error.message;

    console.error(`No se pudo encender el servidor. ${motivo}`);
    process.exit(1);
  });
}

arrancar().catch(error => {
  console.error('No se pudo arrancar. Comprueba que MongoDB esté encendido.');
  console.error(error.message);
  process.exit(1);
});
