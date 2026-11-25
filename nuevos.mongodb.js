use("joyeria");

db.productos.insertMany([
  { sku: "PEN-1", nombre: "Pendientes de perla", descripcion: "Pendientes con perla cultivada",
    categoriaSlug: "pendientes", precio: 480, moneda: "BOB",
    imagenes: ["/img/aretes.jpg"],
    atributos: { material: "Plata 925", cierre: "Presión" },
    contadores: { vistas: 0, compras: 0 }, activo: true },

  { sku: "PUL-1", nombre: "Pulsera de eslabones", descripcion: "Pulsera clásica de eslabones",
    categoriaSlug: "pulseras", precio: 640, moneda: "BOB",
    imagenes: ["/img/manillas.jpg"],
    atributos: { material: "Oro 18k", largo_cm: 18 },
    contadores: { vistas: 0, compras: 0 }, activo: true }
]);

// Fotos para el menú de categorías (opcional)
db.categorias.updateOne({ slug: "pendientes" }, { $set: { imagen: "/img/aretes.jpg" } });
db.categorias.updateOne({ slug: "pulseras" },   { $set: { imagen: "/img/manillas.jpg" } });