use("joyeria");

const TASA = 8;   // Bs por cada 1 EUR: pon aquí el tipo de cambio que quieras usar

db.productos.updateMany({}, [
  { $set: { precio: { $round: [{ $multiply: ["$precio", TASA] }, 0] }, moneda: "BOB" } }
]);