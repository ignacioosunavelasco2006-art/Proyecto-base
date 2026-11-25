const express = require('express');
const { MongoClient, ObjectId } = require('mongodb');
const app = express();
app.use(express.json());
app.use(express.static('public'));
const URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017';
let db;
const oid = s => new ObjectId(s);
const wrap = f => (q, r) => f(q, r).catch(e => r.status(400).json({ error: e.message }));
const calc = items => +items.reduce((t, i) => t + i.precio * i.cantidad, 0).toFixed(2);

// ---------- Reportes: más vistos y más comprados ----------
app.get('/api/reportes', wrap(async (q, r) => {
  const p = db.collection('productos');
  const proj = { nombre: 1, categoriaSlug: 1, contadores: 1 };
  r.json({
    masVistos: await p.find({}, { projection: proj }).sort({ 'contadores.vistas': -1 }).limit(5).toArray(),
    masComprados: await p.find({}, { projection: proj }).sort({ 'contadores.compras': -1 }).limit(5).toArray(),
  });
}));

// ---------- Catálogo: por categoría y búsqueda ----------
app.get('/api/productos', wrap(async (q, r) => {
  const f = { activo: true };
  if (q.query.categoria) f.categoriaSlug = q.query.categoria;
  if (q.query.q) f.$or = ['nombre', 'descripcion'].map(c => ({ [c]: { $regex: q.query.q, $options: 'i' } }));
  r.json(await db.collection('productos').find(f).toArray());
}));

// Detalle: registra la vista (contador + evento para análisis)
app.get('/api/ver/:id', wrap(async (q, r) => {
  const prod = await db.collection('productos').findOneAndUpdate(
    { _id: oid(q.params.id) }, { $inc: { 'contadores.vistas': 1 } }, { returnDocument: 'after' });
  await db.collection('eventos').insertOne({ productoId: oid(q.params.id), tipo: 'vista', fecha: new Date() });
  r.json(prod);
}));

// ---------- Carrito ----------
app.post('/api/carritos', wrap(async (q, r) => {
  const c = { items: [], total: 0, estado: 'activo', creadoEn: new Date() };
  c._id = (await db.collection('carritos').insertOne(c)).insertedId;
  r.json(c);
}));
app.post('/api/carritos/:id/items', wrap(async (q, r) => {
  const col = db.collection('carritos');
  const c = await col.findOne({ _id: oid(q.params.id) });
  const p = await db.collection('productos').findOne({ _id: oid(q.body.productoId) });
  const ex = c.items.find(i => String(i.productoId) === String(p._id));
  if (ex) ex.cantidad += q.body.cantidad || 1;
  else c.items.push({ productoId: p._id, nombre: p.nombre, precio: p.precio, cantidad: q.body.cantidad || 1 });
  c.total = calc(c.items);
  await col.updateOne({ _id: c._id }, { $set: { items: c.items, total: c.total } });
  r.json(c);
}));
app.delete('/api/carritos/:id/items/:pid', wrap(async (q, r) => {
  const col = db.collection('carritos');
  const c = await col.findOne({ _id: oid(q.params.id) });
  c.items = c.items.filter(i => String(i.productoId) !== q.params.pid);
  c.total = calc(c.items);
  await col.updateOne({ _id: c._id }, { $set: { items: c.items, total: c.total } });
  r.json(c);
}));

// ---------- Checkout: aprobación aleatoria 80% ----------
app.post('/api/carritos/:id/checkout', wrap(async (q, r) => {
  const { metodo, numero, cliente } = q.body;
  const c = await db.collection('carritos').findOne({ _id: oid(q.params.id) });
  if (!c || !c.items.length) throw new Error('Carrito vacío');
  const aprobado = Math.random() < 0.8;
  const pedido = {
    numero: (await db.collection('pedidos').countDocuments()) + 1,
    cliente, items: c.items, total: c.total, fecha: new Date(),
    pago: { metodo, referencia: String(numero).slice(-4), aprobado }, // nunca se guarda el número completo
    estado: aprobado ? 'pagado' : 'rechazado',
  };
  await db.collection('pedidos').insertOne(pedido);
  if (aprobado) {
    for (const i of c.items) await db.collection('productos').updateOne({ _id: i.productoId }, { $inc: { 'contadores.compras': i.cantidad } });
    await db.collection('carritos').updateOne({ _id: c._id }, { $set: { estado: 'convertido' } });
  }
  r.json(pedido);
}));

// ---------- CRUD genérico para todas las colecciones ----------
const COLS = ['categorias', 'productos', 'clientes', 'carritos', 'pedidos', 'eventos'];
app.use('/api/:col', (q, r, n) => COLS.includes(q.params.col) ? n() : r.status(404).json({ error: 'Colección inválida' }));
app.get('/api/:col', wrap(async (q, r) => r.json(await db.collection(q.params.col).find().toArray())));
app.get('/api/:col/:id', wrap(async (q, r) => r.json(await db.collection(q.params.col).findOne({ _id: oid(q.params.id) }))));
app.post('/api/:col', wrap(async (q, r) => { const d = { ...q.body, creadoEn: new Date() }; d._id = (await db.collection(q.params.col).insertOne(d)).insertedId; r.status(201).json(d); }));
app.put('/api/:col/:id', wrap(async (q, r) => { delete q.body._id; r.json(await db.collection(q.params.col).findOneAndUpdate({ _id: oid(q.params.id) }, { $set: q.body }, { returnDocument: 'after' })); }));
app.delete('/api/:col/:id', wrap(async (q, r) => r.json(await db.collection(q.params.col).deleteOne({ _id: oid(q.params.id) }))));

// ---------- Datos de ejemplo ----------
async function seed() {
  if (await db.collection('productos').countDocuments()) return;
  const cats = ['collares', 'pendientes', 'pulseras', 'anillos', 'relojes'];
  await db.collection('categorias').insertMany(cats.map(s => ({ nombre: s[0].toUpperCase() + s.slice(1), slug: s })));
  const mat = ['Oro 18k', 'Plata 925', 'Acero', 'Oro rosa'];
  const prods = [];
  cats.forEach(c => [1, 2, 3, 4].forEach(n => prods.push({
    sku: `${c.slice(0, 3).toUpperCase()}-${n}`, nombre: `${c.slice(0, -1)} modelo ${n}`.replace(/^./, x => x.toUpperCase()),
    descripcion: `Elegante ${c.slice(0, -1)} de la colección ${n}.`, categoriaSlug: c,
    precio: 40 + n * 35 + (c === 'relojes' ? 200 : 0), moneda: 'EUR',
    imagenes: [1, 2, 3].map(k => `https://picsum.photos/seed/${c}${n}${k}/400/400`),
    atributos: c === 'relojes' ? { material: 'Acero', resistenteAgua: true, movimiento: 'Cuarzo' } : { material: mat[n - 1], peso_g: 2 + n },
    contadores: { vistas: 0, compras: 0 }, activo: true, creadoEn: new Date(),
  })));
  await db.collection('productos').insertMany(prods);
  await db.collection('productos').createIndex({ categoriaSlug: 1 });
  await db.collection('productos').createIndex({ nombre: 'text', descripcion: 'text' });
}

MongoClient.connect(URI).then(async cl => {
  db = cl.db('joyeria');
  await seed();
  app.listen(3000, () => console.log('http://localhost:3000'));
});