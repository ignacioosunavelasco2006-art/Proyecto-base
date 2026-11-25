use("joyeria");

db.productos.updateOne({ sku: "COL-1" }, { $set: { imagenes: ["/img/collar1.jpg"] } });
db.productos.updateOne({ sku: "ANI-1" }, { $set: { imagenes: ["/img/anillo1.jpg"] } });
db.productos.updateOne({ sku: "REL-1" }, { $set: { imagenes: ["/img/reloj1.jpg"] } });