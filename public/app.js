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

// Categoría elegida ('' significa "Todo")
let categoriaActual = '';

// Id del carrito. Se guarda en el navegador para no perderlo al recargar
let carritoId = localStorage.getItem('cartId');

// Contenido del carrito
let carrito = { items: [], total: 0 };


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

  // Paso 2: si ya teníamos un carrito, recuperarlo
  if (carritoId) {
    carrito = await llamarApi('/carritos/' + carritoId);

    // Si ya no existe o ya se pagó, no sirve
    if (!carrito || carrito.estado !== 'activo') {
      carritoId = null;
    }
  }

  // Paso 3: si no hay carrito, crear uno nuevo
  if (!carritoId) {
    carrito = await llamarApi('/carritos', 'POST');
    carritoId = carrito._id;
    localStorage.setItem('cartId', carritoId);
  }

  // Paso 4: mostrar productos y carrito
  cargarProductos();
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
    `/productos?categoria=${categoriaActual}&q=${busqueda}`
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
        <b>${producto.precio} BOB</b>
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
      <b>${producto.precio} BOB</b>
      <button onclick="agregarAlCarrito('${producto._id}')">Añadir al carrito</button>
    </p>`;

  // Mostrar la ventana
  elemento('modal').style.display = 'flex';
}


// ---------------------------------------------------------------------
// 6. CARRITO
// ---------------------------------------------------------------------

async function agregarAlCarrito(productoId) {
  carrito = await llamarApi(`/carritos/${carritoId}/items`, 'POST', {
    productoId: productoId,
    cantidad: 1,
  });

  dibujarCarrito();
}

async function quitarDelCarrito(productoId) {
  carrito = await llamarApi(`/carritos/${carritoId}/items/${productoId}`, 'DELETE');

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
      <tr><th>#</th><th>Producto</th><th>Cant</th><th>BOB</th><th></th></tr>
      ${filas.join('')}
    </table>
    <p><b>Total: ${carrito.total.toFixed(2)} BOB</b></p>`;
}


// ---------------------------------------------------------------------
// 7. PAGO
// ---------------------------------------------------------------------

async function pagar() {
  // Paso 1: enviar los datos del formulario al backend
  const pedido = await llamarApi(`/carritos/${carritoId}/checkout`, 'POST', {
    metodo: elemento('met').value,
    numero: elemento('num').value || '0000',
    cliente: {
      nombre: elemento('nom').value,
      email: elemento('mail').value,
    },
  });

  // Paso 2: mostrar el resultado
  if (pedido.error) {
    mostrarMensaje('no', pedido.error);
    return;
  }

  if (pedido.pago.aprobado) {
    mostrarMensaje('ok', `✅ Pedido #${pedido.numero} pagado. Total ${pedido.total} BOB`);

    // Ese carrito ya se usó: empezamos uno nuevo
    localStorage.removeItem('cartId');
    carritoId = null;
    iniciar();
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

  elemento('det').innerHTML =
    crearTablaReporte('👁 Más vistos', reportes.masVistos, 'vistas') +
    crearTablaReporte('🛍 Más comprados', reportes.masComprados, 'compras');

  elemento('modal').style.display = 'flex';
}

// contador: 'vistas' o 'compras'
function crearTablaReporte(titulo, productos, contador) {
  const filas = productos.map(producto =>
    `<tr><td>${producto.nombre}</td><td>${producto.contadores[contador]}</td></tr>`
  );

  return `<h3>${titulo}</h3><table>${filas.join('')}</table>`;
}


// ---------------------------------------------------------------------
// ARRANQUE: esto es lo primero que se ejecuta
// ---------------------------------------------------------------------

iniciar();
