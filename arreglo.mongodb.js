use("joyeria");

db.productos.updateOne({ sku: "PEN-1" }, { $set: { imagenes: ["/img/aretes.jpg"] } });
db.productos.updateOne({ sku: "PUL-1" }, { $set: { imagenes: ["/img/manillas.jpg"] } });

db.categorias.updateOne({ slug: "pendientes" }, { $set: { imagen: "/img/aretes.jpg" } });
db.categorias.updateOne({ slug: "pulseras" },   { $set: { imagen: "/img/manillas.jpg" } });