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
const { conectar } = require('./backend/conexion');
const { crearDatosDeEjemplo } = require('./backend/datosDeEjemplo');

// Creamos la aplicación
const app = express();
app.use(express.json());                  // permite leer el JSON que llega
app.use(express.static('public'));        // entrega index.html y las imágenes

// Rutas de la API (todas empiezan con /api). EL ORDEN IMPORTA
app.use('/api', require('./backend/rutas/reportes'));
app.use('/api', require('./backend/rutas/catalogo'));
app.use('/api', require('./backend/rutas/carrito'));
app.use('/api', require('./backend/rutas/checkout'));
app.use('/api', require('./backend/rutas/crud'));      // siempre al final

// Arranque: conectar a MongoDB y encender el servidor
async function arrancar() {
  await conectar();
  await crearDatosDeEjemplo();

  app.listen(3000, () => console.log('http://localhost:3000'));
}

arrancar();
