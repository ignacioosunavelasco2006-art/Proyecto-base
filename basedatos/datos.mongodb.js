// =====================================================================
//  DATOS INICIALES: categorías y productos
//
//  Ejecutar UNA vez, después de esquema.mongodb.js.
//  Si lo ejecutas dos veces dará error de "duplicate key": es normal,
//  porque no se permiten slug ni sku repetidos.
//
//  PARA AÑADIR UN PRODUCTO:
//    1. Copia sus fotos en public/img
//    2. Copia un bloque { ... } de abajo y cambia sus datos
//    3. Usa un sku nuevo (COL-2, COL-3, ...)
//    4. En "imagenes" pon una o varias: ["/img/a.jpg", "/img/b.jpg"]
//       La primera es la foto principal.
//    5. En "categoriaSlug" usa uno de los slug de las categorías
//    6. Ejecuta otra vez los dos scripts, en orden
// =====================================================================

// Trabajamos siempre en "joyeria", sin importar qué base esté seleccionada
var base = db.getSiblingDB("joyeria");


// ---------- Categorías ----------

base.categorias.insertMany([
  { nombre: "Collares",   slug: "collares",   imagen: "/img/collar1.jpg" },
  { nombre: "Pendientes", slug: "pendientes", imagen: "/img/aretes.jpg" },
  { nombre: "Pulseras",   slug: "pulseras",   imagen: "/img/manillas.jpg" },
  { nombre: "Anillos",    slug: "anillos",    imagen: "/img/anillo1.jpg" },
  { nombre: "Relojes",    slug: "relojes",    imagen: "/img/reloj1.jpg" },
]);


// ---------- Productos (precios en bolivianos) ----------

base.productos.insertMany([
  {
    sku: "COL-1",
    nombre: "Collar perlas",
    descripcion: "Collar de perlas cultivadas",
    categoriaSlug: "collares",
    precio: 960,
    moneda: "BOB",
    imagenes: ["/img/collar1.jpg"],
    atributos: { material: "Plata 925", largo_cm: 45 },
    contadores: { vistas: 0, compras: 0 },
    activo: true,
  },
  {
    sku: "PEN-1",
    nombre: "Pendientes de perla",
    descripcion: "Pendientes con perla cultivada",
    categoriaSlug: "pendientes",
    precio: 480,
    moneda: "BOB",
    imagenes: ["/img/aretes.jpg"],
    atributos: { material: "Plata 925", cierre: "Presión" },
    contadores: { vistas: 0, compras: 0 },
    activo: true,
  },
  {
    sku: "PUL-1",
    nombre: "Pulsera de eslabones",
    descripcion: "Pulsera clásica de eslabones",
    categoriaSlug: "pulseras",
    precio: 640,
    moneda: "BOB",
    imagenes: ["/img/manillas.jpg"],
    atributos: { material: "Oro 18k", largo_cm: 18 },
    contadores: { vistas: 0, compras: 0 },
    activo: true,
  },
  {
    sku: "ANI-1",
    nombre: "Anillo solitario",
    descripcion: "Anillo con circonita",
    categoriaSlug: "anillos",
    precio: 760,
    moneda: "BOB",
    imagenes: ["/img/anillo1.jpg"],
    atributos: { material: "Oro 18k", talla: 14, quilates: 0.5 },
    contadores: { vistas: 0, compras: 0 },
    activo: true,
  },
  {
    sku: "REL-1",
    nombre: "Reloj clásico",
    descripcion: "Reloj de acero con correa de cuero",
    categoriaSlug: "relojes",
    precio: 2480,
    moneda: "BOB",
    imagenes: ["/img/reloj1.jpg"],
    atributos: { movimiento: "Cuarzo", resistenteAgua: true },
    contadores: { vistas: 0, compras: 0 },
    activo: true,
  },
]);
