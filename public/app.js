// =====================================================================
//  JAVASCRIPT DE LA TIENDA (corre en el navegador)
//
//  Índice:
//    1. Variables
//    2. Funciones de ayuda
//    3. Inicio de la página
//    4. Catálogo
//    5. Detalle de un producto
//    6. Carrito
//    7. Pago
//    8. Reportes
// =====================================================================


// ---------------------------------------------------------------------
// 1. VARIABLES: lo que la página necesita recordar
// ---------------------------------------------------------------------

// Cómo se muestra la moneda en pantalla (en la base se guarda como "BOB")
const MONEDA = 'Bs.';

// Categoría elegida ('' significa "Todo")
let categoriaActual = '';

// Id del carrito. Se guarda en el navegador para no perderlo al recargar
let carritoId = localStorage.getItem('cartId');

// Contenido del carrito
let carrito = { items: [], total: 0 };

// true mientras se está pagando (evita enviar el pago dos veces)
let pagando = false;


// ---------------------------------------------------------------------
// 2. FUNCIONES DE AYUDA
// ---------------------------------------------------------------------

// Busca un elemento del HTML por su id
function elemento(id) {
  return document.getElementById(id);
}

// Habla con el backend (server.js) y devuelve su respuesta
//   ruta:   por ejemplo '/productos'
//   metodo: 'GET' (pedir), 'POST' (enviar) o 'DELETE' (borrar)
//   datos:  lo que se envía, si hace falta
async function llamarApi(ruta, metodo = 'GET', datos) {
  const respuesta = await fetch('/api' + ruta, {
    method: metodo,
    headers: { 'Content-Type': 'application/json' },
    body: datos ? JSON.stringify(datos) : undefined,
  });

  return respuesta.json();
}


// ---------------------------------------------------------------------
// 3. INICIO DE LA PÁGINA
// ---------------------------------------------------------------------

async function iniciar() {
  // Paso 1: crear los botones de categorías
  const categorias = await llamarApi('/categorias');

  const botonTodo = `<button class="on" onclick="elegirCategoria('', this)">Todo</button>`;

  const botones = categorias.map(categoria =>
    `<button onclick="elegirCategoria('${categoria.slug}', this)">${categoria.nombre}</button>`
  );

  elemento('cats').innerHTML = botonTodo + botones.join('');

  // Paso 2: recuperar o crear el carrito
  await prepararCarrito();

  // Paso 3: mostrar productos
  cargarProductos();
}

// Recupera el carrito guardado; si ya no sirve, crea uno nuevo
async function prepararCarrito() {
  if (carritoId) {
    carrito = await llamarApi('/carritos/' + carritoId);

    // Si ya no existe o ya se pagó, no sirve
    if (!carrito || carrito.estado !== 'activo') {
      carritoId = null;
    }
  }

  if (!carritoId) {
    carrito = await llamarApi('/carritos', 'POST');
    carritoId = carrito._id;
    localStorage.setItem('cartId', carritoId);
  }

  dibujarCarrito();
}


// ---------------------------------------------------------------------
// 4. CATÁLOGO
// ---------------------------------------------------------------------

// Se ejecuta al hacer clic en una categoría
function elegirCategoria(slug, botonElegido) {
  categoriaActual = slug;

  // Quitar el resaltado a todos y ponerlo solo en el elegido
  document.querySelectorAll('nav button').forEach(boton => {
    boton.className = '';
  });
  botonElegido.className = 'on';

  cargarProductos();
}

// Pide los productos (según categoría y búsqueda) y los dibuja
async function cargarProductos() {
  const busqueda = encodeURIComponent(elemento('q').value);

  const productos = await llamarApi(
    `/catalogo?categoria=${categoriaActual}&q=${busqueda}`
  );

  const tarjetas = productos.map(crearTarjeta).join('');

  elemento('lista').innerHTML = tarjetas || '<p>Sin resultados</p>';
}

// Devuelve el HTML de la tarjeta de un producto
function crearTarjeta(producto) {
  // Ejemplo: "material: Plata 925 · largo_cm: 45"
  const caracteristicas = Object.entries(producto.atributos)
    .map(([nombre, valor]) => nombre + ': ' + valor)
    .join(' · ');

  return `
    <div class="card">
      <img src="${producto.imagenes[0]}" onclick="verDetalle('${producto._id}')">
      <h3>${producto.nombre}</h3>
      <small>${producto.descripcion}</small><br>
      <small>${caracteristicas}</small>
      <p>
        <b>${producto.precio} ${MONEDA}</b>
        <button onclick="agregarAlCarrito('${producto._id}')">Añadir</button>
      </p>
    </div>`;
}


// ---------------------------------------------------------------------
// 5. DETALLE DE UN PRODUCTO (ventana emergente)
// ---------------------------------------------------------------------

async function verDetalle(id) {
  // Pedir el producto (el backend aprovecha para contar la vista)
  const producto = await llamarApi('/ver/' + id);

  // Fotos pequeñas: al hacer clic cambian la foto grande
  const miniaturas = producto.imagenes
    .map(imagen => `<img src="${imagen}" onclick="elemento('big').src='${imagen}'">`)
    .join('');

  const caracteristicas = Object.entries(producto.atributos)
    .map(([nombre, valor]) => nombre + ': ' + valor)
    .join('<br>');

  elemento('det').innerHTML = `
    <img class="main" id="big" src="${producto.imagenes[0]}">
    <div class="thumbs">${miniaturas}</div>
    <h2>${producto.nombre}</h2>
    <p>${producto.descripcion}</p>
    <p>${caracteristicas}</p>
    <p>
      <b>${producto.precio} ${MONEDA}</b>
      <button onclick="agregarAlCarrito('${producto._id}')">Añadir al carrito</button>
    </p>`;

  // Mostrar la ventana
  elemento('modal').style.display = 'flex';
}


// ---------------------------------------------------------------------
// 6. CARRITO
// ---------------------------------------------------------------------

async function agregarAlCarrito(productoId) {
  if (pagando) return;

  const respuesta = await llamarApi(`/carritos/${carritoId}/items`, 'POST', {
    productoId: productoId,
    cantidad: 1,
  });

  await actualizarCarrito(respuesta);
}

async function quitarDelCarrito(productoId) {
  if (pagando) return;

  const respuesta = await llamarApi(`/carritos/${carritoId}/items/${productoId}`, 'DELETE');

  await actualizarCarrito(respuesta);
}

// Muestra el carrito que devolvió el backend, o el error si algo falló
async function actualizarCarrito(respuesta) {
  if (respuesta.error) {
    mostrarMensaje('no', respuesta.error);
    await prepararCarrito();     // por si el carrito ya se pagó en otra pestaña
    return;
  }

  carrito = respuesta;
  elemento('res').innerHTML = '';
  dibujarCarrito();
}

// Muestra el contenido del carrito en la pantalla
function dibujarCarrito() {
  const hayProductos = carrito.items.length > 0;

  // El formulario de pago solo se ve si hay productos
  elemento('pago').style.display = hayProductos ? 'block' : 'none';

  if (!hayProductos) {
    elemento('carrito').innerHTML = '<p>Vacío</p>';
    return;
  }

  // Una fila por producto, numeradas 1, 2, 3...
  const filas = carrito.items.map((item, posicion) => `
    <tr>
      <td>${posicion + 1}</td>
      <td>${item.nombre}</td>
      <td>${item.cantidad}</td>
      <td>${(item.precio * item.cantidad).toFixed(2)}</td>
      <td><a href="#" onclick="quitarDelCarrito('${item.productoId}'); return false">✕</a></td>
    </tr>`);

  elemento('carrito').innerHTML = `
    <table>
      <tr><th>#</th><th>Producto</th><th>Cant</th><th>${MONEDA}</th><th></th></tr>
      ${filas.join('')}
    </table>
    <p><b>Total: ${carrito.total.toFixed(2)} ${MONEDA}</b></p>`;
}


// ---------------------------------------------------------------------
// 7. PAGO
// ---------------------------------------------------------------------

async function pagar() {
  if (pagando) return;
  pagando = true;

  try {
    await enviarPago();
  } finally {
    pagando = false;
  }
}

async function enviarPago() {
  // Paso 1: enviar los datos del formulario al backend
  const pedido = await llamarApi(`/carritos/${carritoId}/checkout`, 'POST', {
    metodo: elemento('met').value,
    numero: elemento('num').value,
    cliente: {
      nombre: elemento('nom').value,
      email: elemento('mail').value,
    },
  });

  // Paso 2: mostrar el resultado
  if (pedido.error) {
    mostrarMensaje('no', pedido.error);
    await prepararCarrito();
    return;
  }

  if (pedido.pago.aprobado) {
    mostrarMensaje('ok', `✅ Pedido #${pedido.numero} pagado. Total ${pedido.total} ${MONEDA}`);

    // Ese carrito ya se usó: empezamos uno nuevo
    localStorage.removeItem('cartId');
    carritoId = null;
    await prepararCarrito();
  } else {
    mostrarMensaje('no', `❌ Pago rechazado (pedido #${pedido.numero}). Intenta de nuevo.`);
  }
}

// tipo: 'ok' (verde) o 'no' (rojo)
function mostrarMensaje(tipo, texto) {
  elemento('res').innerHTML = `<div class="msg ${tipo}">${texto}</div>`;
}


// ---------------------------------------------------------------------
// 8. REPORTES (ventana emergente)
// ---------------------------------------------------------------------

async function mostrarReportes() {
  const reportes = await llamarApi('/reportes');

  if (reportes.error) {
    mostrarMensaje('no', reportes.error);
    return;
  }

  const vistos = reportes.masVistos.map(producto => [producto.nombre, producto.vistas]);

  const comprados = reportes.masComprados.map(producto =>
    [producto.nombre, producto.unidades, producto.ingresos.toFixed(2)]
  );

  elemento('det').innerHTML =
    crearTablaReporte('👁 Más vistos', ['Producto', 'Vistas'], vistos) +
    crearTablaReporte('🛍 Más comprados', ['Producto', 'Unidades', MONEDA], comprados);

  elemento('modal').style.display = 'flex';
}

// columnas: títulos de la tabla; filas: lista de listas con los valores
function crearTablaReporte(titulo, columnas, filas) {
  if (filas.length === 0) {
    return `<h3>${titulo}</h3><p>Todavía no hay datos</p>`;
  }

  const cabecera = columnas.map(columna => `<th>${columna}</th>`).join('');

  const cuerpo = filas.map(fila =>
    `<tr>${fila.map(valor => `<td>${valor}</td>`).join('')}</tr>`
  ).join('');

  return `<h3>${titulo}</h3><table><tr>${cabecera}</tr>${cuerpo}</table>`;
}


// ---------------------------------------------------------------------
// ARRANQUE: esto es lo primero que se ejecuta
// ---------------------------------------------------------------------

iniciar();
