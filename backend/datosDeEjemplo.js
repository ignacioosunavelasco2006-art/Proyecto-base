// =====================================================================
//  DATOS DE EJEMPLO: se crean solo si no hay ningún producto
// =====================================================================

const { obtenerDb } = require('./conexion');

async function crearDatosDeEjemplo() {
  const db = obtenerDb();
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

module.exports = { crearDatosDeEjemplo };
