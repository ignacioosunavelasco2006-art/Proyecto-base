// =====================================================================
//  BACKEND DE LA JOYERÍA
//
//  Índice:
//    1. Preparación
//    2. Funciones de ayuda
//    3. Reportes
//    4. Catálogo y detalle de producto
//    5. Carrito
//    6. Pago (checkout)
//    7. CRUD genérico
//    8. Datos de ejemplo
//    9. Arranque
//
//  En cada ruta:
//    peticion  = lo que llega desde el navegador
//    respuesta = lo que el servidor devuelve
// =====================================================================


// ---------------------------------------------------------------------
// 1. PREPARACIÓN
// ---------------------------------------------------------------------

// Librerías que usa el proyecto
const express = require('express');                      // servidor web
const { MongoClient, ObjectId } = require('mongodb');    // base de datos

// Creamos la aplicación
const app = express();
app.use(express.json());                  // permite leer el JSON que llega
app.use(express.static('public'));        // entrega index.html y las imágenes

// Dirección de MongoDB (si no hay variable MONGO_URI, usa la local)
const URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017';

// Aquí se guarda la base de datos cuando nos conectemos (ver sección 9)
let db;


// ---------------------------------------------------------------------
// 2. FUNCIONES DE AYUDA
// ---------------------------------------------------------------------

// Convierte un texto en el tipo de id que usa MongoDB
function convertirEnId(texto) {
  return new ObjectId(texto);
}

// Envuelve una ruta: si algo falla, responde con un error 400
function manejarErrores(ruta) {
  return (peticion, respuesta) => {
    ruta(peticion, respuesta).catch(error => {
      respuesta.status(400).json({ error: error.message });
    });
  };
}

// Suma precio x cantidad de todos los productos, con 2 decimales
function calcularTotal(items) {
  let total = 0;

  for (const item of items) {
    total += item.precio * item.cantidad;
  }

  return Number(total.toFixed(2));
}


// ---------------------------------------------------------------------
// 3. REPORTES: productos más vistos y más comprados
// ---------------------------------------------------------------------

app.get('/api/reportes', manejarErrores(async (peticion, respuesta) => {
  const productos = db.collection('productos');

  // Campos que queremos traer de cada producto
  const campos = { nombre: 1, categoriaSlug: 1, contadores: 1 };

  // Los 5 con más vistas (-1 significa de mayor a menor)
  const masVistos = await productos
    .find({}, { projection: campos })
    .sort({ 'contadores.vistas': -1 })
    .limit(5)
    .toArray();

  // Los 5 con más compras
  const masComprados = await productos
    .find({}, { projection: campos })
    .sort({ 'contadores.compras': -1 })
    .limit(5)
    .toArray();

  respuesta.json({ masVistos, masComprados });
}));


// ---------------------------------------------------------------------
// 4. CATÁLOGO Y DETALLE DE PRODUCTO
// ---------------------------------------------------------------------

// Lista de productos. Ejemplo: /api/productos?categoria=relojes&q=acero
app.get('/api/productos', manejarErrores(async (peticion, respuesta) => {
  const categoria = peticion.query.categoria;
  const busqueda = peticion.query.q;

  // Siempre mostramos solo los productos activos
  const filtro = { activo: true };

  // Si eligieron una categoría, la agregamos al filtro
  if (categoria) {
    filtro.categoriaSlug = categoria;
  }

  // Si escribieron algo, lo buscamos en el nombre O en la descripción
  // ('i' significa que no importan mayúsculas ni minúsculas)
  if (busqueda) {
    filtro.$or = [
      { nombre: { $regex: busqueda, $options: 'i' } },
      { descripcion: { $regex: busqueda, $options: 'i' } },
    ];
  }

  const productos = await db.collection('productos').find(filtro).toArray();

  respuesta.json(productos);
}));

// Detalle de un producto. Además registra que alguien lo vio
app.get('/api/ver/:id', manejarErrores(async (peticion, respuesta) => {
  const productoId = convertirEnId(peticion.params.id);

  // Paso 1: sumar 1 al contador de vistas y traer el producto actualizado
  const producto = await db.collection('productos').findOneAndUpdate(
    { _id: productoId },
    { $inc: { 'contadores.vistas': 1 } },
    { returnDocument: 'after' },
  );

  // Paso 2: guardar el evento con la fecha (historial de vistas)
  await db.collection('eventos').insertOne({
    productoId: productoId,
    tipo: 'vista',
    fecha: new Date(),
  });

  respuesta.json(producto);
}));


// ---------------------------------------------------------------------
// 5. CARRITO
// ---------------------------------------------------------------------

// Crear un carrito vacío
app.post('/api/carritos', manejarErrores(async (peticion, respuesta) => {
  const carrito = {
    items: [],
    total: 0,
    estado: 'activo',
    creadoEn: new Date(),
  };

  const resultado = await db.collection('carritos').insertOne(carrito);
  carrito._id = resultado.insertedId;

  respuesta.json(carrito);
}));

// Añadir un producto al carrito
app.post('/api/carritos/:id/items', manejarErrores(async (peticion, respuesta) => {
  const carritos = db.collection('carritos');

  // Paso 1: buscar el carrito y el producto
  const carrito = await carritos.findOne({
    _id: convertirEnId(peticion.params.id),
  });

  const producto = await db.collection('productos').findOne({
    _id: convertirEnId(peticion.body.productoId),
  });

  // Si no indican cantidad, es 1
  const cantidad = peticion.body.cantidad || 1;

  // Paso 2: ¿el producto ya estaba en el carrito?
  const itemExistente = carrito.items.find(
    item => String(item.productoId) === String(producto._id),
  );

  if (itemExistente) {
    // Ya estaba: solo aumentamos la cantidad
    itemExistente.cantidad += cantidad;
  } else {
    // No estaba: lo agregamos copiando su nombre y precio
    carrito.items.push({
      productoId: producto._id,
      nombre: producto.nombre,
      precio: producto.precio,
      cantidad: cantidad,
    });
  }

  // Paso 3: recalcular el total y guardar
  carrito.total = calcularTotal(carrito.items);

  await carritos.updateOne(
    { _id: carrito._id },
    { $set: { items: carrito.items, total: carrito.total } },
  );

  respuesta.json(carrito);
}));

// Quitar un producto del carrito (:pid es el id del producto)
app.delete('/api/carritos/:id/items/:pid', manejarErrores(async (peticion, respuesta) => {
  const carritos = db.collection('carritos');

  const carrito = await carritos.findOne({
    _id: convertirEnId(peticion.params.id),
  });

  // Nos quedamos con todos los productos MENOS el que queremos quitar
  carrito.items = carrito.items.filter(
    item => String(item.productoId) !== peticion.params.pid,
  );

  carrito.total = calcularTotal(carrito.items);

  await carritos.updateOne(
    { _id: carrito._id },
    { $set: { items: carrito.items, total: carrito.total } },
  );

  respuesta.json(carrito);
}));


// ---------------------------------------------------------------------
// 6. PAGO (CHECKOUT): es simulado, se aprueba al azar el 80 % de las veces
// ---------------------------------------------------------------------

app.post('/api/carritos/:id/checkout', manejarErrores(async (peticion, respuesta) => {
  const { metodo, numero, cliente } = peticion.body;

  // Paso 1: buscar el carrito y comprobar que tenga productos
  const carrito = await db.collection('carritos').findOne({
    _id: convertirEnId(peticion.params.id),
  });

  if (!carrito || !carrito.items.length) {
    throw new Error('Carrito vacío');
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


// ---------------------------------------------------------------------
// 7. CRUD GENÉRICO: las mismas rutas sirven para todas las colecciones
//
//    OJO: estas rutas van DESPUÉS de las anteriores a propósito.
//    Express usa la primera ruta que coincide.
// ---------------------------------------------------------------------

const COLECCIONES = [
  'categorias',
  'productos',
  'clientes',
  'carritos',
  'pedidos',
  'eventos',
];

// Filtro previo: rechaza nombres de colección que no estén en la lista
app.use('/api/:col', (peticion, respuesta, siguiente) => {
  if (COLECCIONES.includes(peticion.params.col)) {
    siguiente();   // todo bien, continúa con la ruta
  } else {
    respuesta.status(404).json({ error: 'Colección inválida' });
  }
});

// LEER TODOS
app.get('/api/:col', manejarErrores(async (peticion, respuesta) => {
  const coleccion = db.collection(peticion.params.col);

  const documentos = await coleccion.find().toArray();

  respuesta.json(documentos);
}));

// LEER UNO
app.get('/api/:col/:id', manejarErrores(async (peticion, respuesta) => {
  const coleccion = db.collection(peticion.params.col);

  const documento = await coleccion.findOne({
    _id: convertirEnId(peticion.params.id),
  });

  respuesta.json(documento);
}));

// CREAR
app.post('/api/:col', manejarErrores(async (peticion, respuesta) => {
  const coleccion = db.collection(peticion.params.col);

  // "..." copia todos los campos que llegaron y añadimos la fecha
  const documento = { ...peticion.body, creadoEn: new Date() };

  const resultado = await coleccion.insertOne(documento);
  documento._id = resultado.insertedId;

  respuesta.status(201).json(documento);   // 201 = creado
}));

// ACTUALIZAR
app.put('/api/:col/:id', manejarErrores(async (peticion, respuesta) => {
  const coleccion = db.collection(peticion.params.col);

  delete peticion.body._id;   // el id no se puede cambiar

  const documento = await coleccion.findOneAndUpdate(
    { _id: convertirEnId(peticion.params.id) },
    { $set: peticion.body },
    { returnDocument: 'after' },
  );

  respuesta.json(documento);
}));

// BORRAR
app.delete('/api/:col/:id', manejarErrores(async (peticion, respuesta) => {
  const coleccion = db.collection(peticion.params.col);

  const resultado = await coleccion.deleteOne({
    _id: convertirEnId(peticion.params.id),
  });

  respuesta.json(resultado);
}));


// ---------------------------------------------------------------------
// 8. DATOS DE EJEMPLO (solo si no hay ningún producto)
// ---------------------------------------------------------------------

async function crearDatosDeEjemplo() {
  const cantidadDeProductos = await db.collection('productos').countDocuments();

  // Si ya hay productos, no hacemos nada
  if (cantidadDeProductos) {
    return;
  }

  // Paso 1: crear las categorías
  const slugs = ['collares', 'pendientes', 'pulseras', 'anillos', 'relojes'];

  const categorias = slugs.map(slug => ({
    nombre: slug[0].toUpperCase() + slug.slice(1),   // primera letra en mayúscula
    slug: slug,
  }));

  await db.collection('categorias').insertMany(categorias);

  // Paso 2: armar 4 productos por cada categoría
  const materiales = ['Oro 18k', 'Plata 925', 'Acero', 'Oro rosa'];
  const productos = [];

  for (const slug of slugs) {
    const singular = slug.slice(0, -1);            // quita la última letra
    const esReloj = slug === 'relojes';

    for (const n of [1, 2, 3, 4]) {
      const nombre = `${singular} modelo ${n}`;

      productos.push({
        sku: `${slug.slice(0, 3).toUpperCase()}-${n}`,          // ej: COL-1
        nombre: nombre[0].toUpperCase() + nombre.slice(1),
        descripcion: `Elegante ${singular} de la colección ${n}.`,
        categoriaSlug: slug,
        precio: 40 + n * 35 + (esReloj ? 200 : 0),
        moneda: 'EUR',
        imagenes: [1, 2, 3].map(
          k => `https://picsum.photos/seed/${slug}${n}${k}/400/400`,
        ),
        atributos: esReloj
          ? { material: 'Acero', resistenteAgua: true, movimiento: 'Cuarzo' }
          : { material: materiales[n - 1], peso_g: 2 + n },
        contadores: { vistas: 0, compras: 0 },
        activo: true,
        creadoEn: new Date(),
      });
    }
  }

  await db.collection('productos').insertMany(productos);

  // Paso 3: crear índices
  await db.collection('productos').createIndex({ categoriaSlug: 1 });
  await db.collection('productos').createIndex({ nombre: 'text', descripcion: 'text' });
}


// ---------------------------------------------------------------------
// 9. ARRANQUE: conectar a MongoDB y encender el servidor
// ---------------------------------------------------------------------

MongoClient.connect(URI).then(async cliente => {
  db = cliente.db('joyeria');

  await crearDatosDeEjemplo();

  app.listen(3000, () => console.log('http://localhost:3000'));
});
