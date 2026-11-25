use("joyeria");

db.productos.updateOne({ sku: "COL-1" }, { $set: { precio: 960,  moneda: "BOB" } });
db.productos.updateOne({ sku: "ANI-1" }, { $set: { precio: 760,  moneda: "BOB" } });
db.productos.updateOne({ sku: "REL-1" }, { $set: { precio: 2480, moneda: "BOB" } });