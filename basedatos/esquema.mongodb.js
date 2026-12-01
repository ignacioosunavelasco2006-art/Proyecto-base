// =====================================================================
//  ESQUEMA DE LA BASE DE DATOS "joyeria"
//
//  ⚠️  ESTE SCRIPT BORRA TODAS LAS COLECCIONES Y TODOS SUS DATOS.
//
//  Orden de ejecución:
//    1. esquema.mongodb.js   (este archivo: reglas e índices)
//    2. datos.mongodb.js     (categorías y productos)
//
//  Se ejecuta completo en Studio 3T (IntelliShell) o en VS Code
//  con la extensión "MongoDB for VS Code".
//
//  "required"  = campos obligatorios
//  "bsonType"  = tipo de dato permitido
//  Se pueden guardar campos extra: el esquema es flexible.
// =====================================================================

// Trabajamos siempre en "joyeria", sin importar qué base esté seleccionada
var base = db.getSiblingDB("joyeria");


// ---------- Borrar lo anterior ----------

["categorias", "productos", "clientes", "carritos", "pedidos", "eventos"]
  .forEach(nombre => base.getCollection(nombre).drop());


// ---------- Piezas que se repiten ----------

var texto = { bsonType: "string", minLength: 1 };
var dinero = { bsonType: "number", minimum: 0 };
var contador = { bsonType: "number", minimum: 0 };

// Un producto dentro de un carrito o pedido.
// Se copian nombre y precio para que el historial no cambie.
var item = {
  bsonType: "object",
  required: ["productoId", "nombre", "precio", "cantidad"],
  properties: {
    productoId: { bsonType: "objectId" },
    nombre: texto,
    precio: dinero,
    cantidad: { bsonType: "number", minimum: 1, multipleOf: 1 },   // entero desde 1
  },
};


// ---------- 1. categorias ----------

base.createCollection("categorias", { validator: { $jsonSchema: {
  bsonType: "object",
  required: ["nombre", "slug"],
  properties: {
    nombre: texto,
    slug: texto,                         // nombre corto: "relojes"
    imagen: { bsonType: "string" },
  },
} } });


// ---------- 2. productos ----------

base.createCollection("productos", { validator: { $jsonSchema: {
  bsonType: "object",
  required: [
    "sku", "nombre", "descripcion", "categoriaSlug", "precio", "moneda",
    "imagenes", "atributos", "contadores", "activo",
  ],
  properties: {
    sku: texto,                          // código único: "REL-1"
    nombre: texto,
    descripcion: texto,
    categoriaSlug: texto,                // a qué categoría pertenece
    precio: dinero,
    moneda: { enum: ["BOB"] },
    imagenes: { bsonType: "array", minItems: 1, items: texto },
    atributos: { bsonType: "object" },   // PARTE FLEXIBLE: cada joya tiene las suyas
    contadores: {
      bsonType: "object",
      required: ["vistas", "compras"],
      properties: { vistas: contador, compras: contador },
    },
    activo: { bsonType: "bool" },        // false = no se muestra en la tienda
  },
} } });


// ---------- 3. clientes ----------

base.createCollection("clientes", { validator: { $jsonSchema: {
  bsonType: "object",
  required: ["nombre", "email"],
  properties: {
    nombre: texto,
    email: { bsonType: "string", pattern: "^[^@ ]+@[^@ ]+$" },
    direccion: { bsonType: "string" },
  },
} } });


// ---------- 4. carritos ----------

base.createCollection("carritos", { validator: { $jsonSchema: {
  bsonType: "object",
  required: ["items", "total", "estado"],
  properties: {
    items: { bsonType: "array", items: item },
    total: dinero,
    estado: { enum: ["activo", "convertido"] },   // convertido = ya se pagó
  },
} } });


// ---------- 5. pedidos ----------

base.createCollection("pedidos", { validator: { $jsonSchema: {
  bsonType: "object",
  required: ["numero", "items", "total", "fecha", "pago", "estado"],
  properties: {
    numero: { bsonType: "number", minimum: 1 },
    items: { bsonType: "array", minItems: 1, items: item },
    total: dinero,
    fecha: { bsonType: "date" },
    pago: {
      bsonType: "object",
      required: ["metodo", "referencia", "aprobado"],
      properties: {
        metodo: { enum: ["tarjeta", "paypal"] },
        referencia: { bsonType: "string", maxLength: 4 },   // nunca el número completo
        aprobado: { bsonType: "bool" },
      },
    },
    estado: { enum: ["pagado", "rechazado"] },
    cliente: {                           // copia del comprador + referencia a "clientes"
      bsonType: "object",
      properties: {
        clienteId: { bsonType: "objectId" },
        nombre: texto,
        email: texto,
      },
    },
  },
} } });


// ---------- 6. eventos ----------

base.createCollection("eventos", { validator: { $jsonSchema: {
  bsonType: "object",
  required: ["productoId", "tipo", "fecha"],
  properties: {
    productoId: { bsonType: "objectId" },
    tipo: { enum: ["vista"] },
    fecha: { bsonType: "date" },
  },
} } });


// ---------- Índices: aceleran búsquedas y evitan repetidos ----------

base.categorias.createIndex({ slug: 1 }, { unique: true });           // slug sin repetir

base.productos.createIndex({ sku: 1 }, { unique: true });             // sku sin repetir
base.productos.createIndex({ categoriaSlug: 1 });                     // filtrar por categoría
base.productos.createIndex({ nombre: "text", descripcion: "text" });  // búsqueda de texto
base.productos.createIndex({ "contadores.vistas": -1 });              // más vistos
base.productos.createIndex({ "contadores.compras": -1 });             // más comprados

base.clientes.createIndex({ email: 1 }, { unique: true });            // un cliente por correo

base.pedidos.createIndex({ numero: 1 }, { unique: true });            // número sin repetir
base.pedidos.createIndex({ fecha: -1 });                              // pedidos recientes

base.eventos.createIndex({ productoId: 1, fecha: -1 });               // historial por producto
