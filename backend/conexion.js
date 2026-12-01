// =====================================================================
//  CONEXIÓN A MONGODB
// =====================================================================

const { MongoClient } = require('mongodb');

// Dirección de MongoDB (si no hay variable MONGO_URI, usa la local)
const URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017';

// Aquí se guarda la base de datos cuando nos conectemos
let db;

// Se llama una sola vez, al arrancar (ver server.js)
async function conectar() {
  const cliente = await MongoClient.connect(URI);
  db = cliente.db('joyeria');
}

// Las rutas usan esta función para llegar a la base de datos
function obtenerDb() {
  return db;
}

module.exports = { conectar, obtenerDb };
