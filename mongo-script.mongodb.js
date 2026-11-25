// VERSION FINAL (Bs + imágenes locales). Borra y recrea la base: ejecutar una sola vez.
// Script para mongosh o para la extensión MongoDB de VS Code (Playground)
use("joyeria");

// ---------- 1. Colecciones con validación flexible ----------
["categorias","productos","clientes","carritos","pedidos","eventos"].forEach(c => db.getCollection(c).drop());

db.createCollection("categorias", { validator: { $jsonSchema: {
  bsonType: "object", required: ["nombre","slug"],
  properties: { nombre: { bsonType: "string" }, slug: { bsonType: "string" } } } } });

db.createCollection("productos", { validator: { $jsonSchema: {
  bsonType: "object", required: ["sku","nombre","categoriaSlug","precio"],
  properties: {
    sku: { bsonType: "string" }, nombre: { bsonType: "string" },
    categoriaSlug: { bsonType: "string" }, precio: { bsonType: ["double","int"], minimum: 0 },
    imagenes: { bsonType: "array" },
    atributos: { bsonType: "object" }   // sin campos fijos: es la parte flexible
  } } } });

["clientes","carritos","pedidos","eventos"].forEach(c => db.createCollection(c));

// ---------- 2. Índices ----------
db.categorias.createIndex({ slug: 1 }, { unique: true });
db.productos.createIndex({ sku: 1 }, { unique: true });
db.productos.createIndex({ categoriaSlug: 1 });
db.productos.createIndex({ nombre: "text", descripcion: "text" });
db.eventos.createIndex({ productoId: 1, fecha: -1 });

// ---------- 3. Datos de ejemplo ----------
db.categorias.insertMany([
  { nombre: "Collares", slug: "collares", imagen: "/img/collar1.jpg" }, { nombre: "Pendientes", slug: "pendientes" },
  { nombre: "Pulseras", slug: "pulseras" }, { nombre: "Anillos", slug: "anillos", imagen: "/img/anillo1.jpg" },
  { nombre: "Relojes", slug: "relojes", imagen: "/img/reloj1.jpg" } ]);

db.productos.insertMany([
  { sku: "COL-1", nombre: "Collar perlas", descripcion: "Collar de perlas cultivadas", categoriaSlug: "collares",
    precio: 960, moneda: "BOB", imagenes: ["/img/collar1.jpg"],
    atributos: { material: "Plata 925", largo_cm: 45 }, contadores: { vistas: 0, compras: 0 }, activo: true },
  { sku: "ANI-1", nombre: "Anillo solitario", descripcion: "Anillo con circonita", categoriaSlug: "anillos",
    precio: 760, moneda: "BOB", imagenes: ["/img/anillo1.jpg"],
    atributos: { material: "Oro 18k", talla: 14, quilates: 0.5 }, contadores: { vistas: 0, compras: 0 }, activo: true },
  { sku: "REL-1", nombre: "Reloj clásico", descripcion: "Reloj de acero con correa de cuero", categoriaSlug: "relojes",
    precio: 2480, moneda: "BOB", imagenes: ["/img/reloj1.jpg"],
    atributos: { movimiento: "Cuarzo", resistenteAgua: true }, contadores: { vistas: 0, compras: 0 }, activo: true } ]);

// ---------- 4. CRUD de ejemplo ----------
db.clientes.insertOne({ nombre: "Ana Pérez", email: "ana@mail.com", direccion: "Cochabamba" });   // Create
db.productos.find({ categoriaSlug: "relojes" });                                                   // Read
db.productos.updateOne({ sku: "COL-1" }, { $set: { activo: true } });                               // Update
db.clientes.deleteOne({ email: "ana@mail.com" });                                                  // Delete

// ---------- 5. Consultas de la empresa ----------
db.productos.find({}, { nombre: 1, "contadores.vistas": 1 }).sort({ "contadores.vistas": -1 }).limit(5);   // más vistos
db.productos.find({}, { nombre: 1, "contadores.compras": 1 }).sort({ "contadores.compras": -1 }).limit(5); // más comprados