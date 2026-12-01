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
//    9. Ventana emergente
// =====================================================================


// ---------------------------------------------------------------------
// 1. VARIABLES: lo que la página necesita recordar
// ---------------------------------------------------------------------

// Cómo se muestra la moneda en pantalla (en la base se guarda como "BOB")
const MONEDA = 'Bs.';

// Nombres bonitos para las características de los productos.
// Si una no está aquí, se arma el nombre automáticamente.
const NOMBRES_DE_ATRIBUTOS = {
  largo_cm: ['Largo', 'cm'],
  peso_g: ['Peso', 'g'],
  resistenteAgua: ['Resistente al agua'],
};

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
//   ruta:   por ejemplo '/catalogo'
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

// Convierte un texto para mostrarlo sin que se interprete como HTML.
// Úsala siempre con datos que vienen de la base o del usuario.
function limpiar(valor) {
  const simbolos = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

  return String(valor ?? '').replace(/[&<>"']/g, simbolo => simbolos[simbolo]);
}

// 2480 -> "2.480 Bs."     10.5 -> "10,50 Bs."
function formatearPrecio(numero) {
  const decimales = Number.isInteger(numero) ? 0 : 2;

  const texto = new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: decimales,
    maximumFractionDigits: 2,
  }).format(numero);

  return `${texto} ${MONEDA}`;
}

// { largo_cm: 45 } -> [{ nombre: 'Largo', valor: '45 cm' }]
function leerAtributos(atributos = {}) {
  return Object.entries(atributos).map(([clave, valor]) => {
    // "resistenteAgua" o "alto_total" -> "Resistente agua", "Alto total"
    const automatico = clave
      .replace(/_/g, ' ')
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .toLowerCase();

    const [nombre, unidad] = NOMBRES_DE_ATRIBUTOS[clave]
      || [automatico.charAt(0).toUpperCase() + automatico.slice(1)];

    let texto = valor;

    if (typeof valor === 'boolean') {
      texto = valor ? 'Sí' : 'No';
    } else if (unidad) {
      texto = `${valor} ${unidad}`;
    }

    return { nombre, valor: texto };
  });
}


// ---------------------------------------------------------------------
// 3. INICIO DE LA PÁGINA
// ---------------------------------------------------------------------

async function iniciar() {
  // Paso 1: crear los botones de categorías
  const categorias = await llamarApi('/categorias');

  const todas = [{ slug: '', nombre: 'Todo' }, ...categorias];

  elemento('cats').innerHTML = todas.map(categoria => `
    <button type="button" class="${categoria.slug === '' ? 'on' : ''}"
            data-slug="${limpiar(categoria.slug)}" onclick="elegirCategoria(this)">
      ${limpiar(categoria.nombre)}
    </button>`).join('');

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
function elegirCategoria(botonElegido) {
  categoriaActual = botonElegido.dataset.slug;

  // Quitar el resaltado a todos y ponerlo solo en el elegido
  document.querySelectorAll('#cats button').forEach(boton => {
    boton.className = '';
  });
  botonElegido.className = 'on';

  elemento('titulo').textContent = categoriaActual
    ? botonElegido.textContent.trim()
    : 'Todos los productos';

  cargarProductos();
}

// Se ejecuta al enviar el buscador
function buscar(evento) {
  evento.preventDefault();       // evita que la página se recargue
  cargarProductos();
}

// Pide los productos (según categoría y búsqueda) y los dibuja
async function cargarProductos() {
  const categoria = encodeURIComponent(categoriaActual);
  const busqueda = encodeURIComponent(elemento('q').value);

  const productos = await llamarApi(`/catalogo?categoria=${categoria}&q=${busqueda}`);

  if (productos.error) {
    elemento('resultados').textContent = '';
    elemento('lista').innerHTML = `<p class="vacio">${limpiar(productos.error)}</p>`;
    return;
  }

  elemento('resultados').textContent =
    productos.length === 1 ? '1 producto' : `${productos.length} productos`;

  elemento('lista').innerHTML = productos.map(crearTarjeta).join('')
    || '<p class="vacio">Sin resultados. Prueba con otra búsqueda o categoría.</p>';
}

// Devuelve el HTML de la tarjeta de un producto
function crearTarjeta(producto) {
  const etiquetas = leerAtributos(producto.atributos)
    .map(({ nombre, valor }) => `<li>${limpiar(nombre)}: ${limpiar(valor)}</li>`)
    .join('');

  return `
    <article class="tarjeta">
      <button type="button" class="foto" onclick="verDetalle('${producto._id}')"
              aria-label="Ver detalle de ${limpiar(producto.nombre)}">
        <img src="${limpiar(producto.imagenes[0])}" alt="${limpiar(producto.nombre)}" loading="lazy">
      </button>
      <div class="tarjeta-texto">
        <h3>${limpiar(producto.nombre)}</h3>
        <p class="tenue">${limpiar(producto.descripcion)}</p>
        <ul class="etiquetas">${etiquetas}</ul>
        <div class="tarjeta-pie">
          <span class="precio">${formatearPrecio(producto.precio)}</span>
          <button type="button" class="boton" onclick="agregarAlCarrito('${producto._id}')">Añadir</button>
        </div>
      </div>
    </article>`;
}


// ---------------------------------------------------------------------
// 5. DETALLE DE UN PRODUCTO (ventana emergente)
// ---------------------------------------------------------------------

async function verDetalle(id) {
  // Pedir el producto (el backend aprovecha para contar la vista)
  const producto = await llamarApi('/ver/' + id);

  if (producto.error) {
    mostrarMensaje('no', producto.error);
    return;
  }

  // Fotos pequeñas (solo si hay más de una): cambian la foto grande
  const miniaturas = producto.imagenes.length < 2 ? '' : producto.imagenes
    .map((imagen, posicion) => `
      <button type="button" class="foto" onclick="cambiarFoto(this)" aria-label="Foto ${posicion + 1}">
        <img src="${limpiar(imagen)}" alt="">
      </button>`)
    .join('');

  const caracteristicas = leerAtributos(producto.atributos)
    .map(({ nombre, valor }) => `<div><dt>${limpiar(nombre)}</dt><dd>${limpiar(valor)}</dd></div>`)
    .join('');

  abrirVentana(`
    <div class="detalle">
      <div>
        <img class="foto-grande" id="big" src="${limpiar(producto.imagenes[0])}" alt="${limpiar(producto.nombre)}">
        <div class="miniaturas">${miniaturas}</div>
      </div>
      <div class="detalle-texto">
        <h2>${limpiar(producto.nombre)}</h2>
        <p class="tenue">${limpiar(producto.descripcion)}</p>
        <p class="precio">${formatearPrecio(producto.precio)}</p>
        <dl class="caracteristicas">${caracteristicas}</dl>
        <button type="button" class="boton ancho"
                onclick="agregarAlCarrito('${producto._id}'); cerrarVentana()">Añadir al carrito</button>
      </div>
    </div>`);
}

function cambiarFoto(miniatura) {
  elemento('big').src = miniatura.querySelector('img').src;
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

  // Número de unidades junto al botón "Carrito" de la cabecera
  elemento('contador').textContent =
    carrito.items.reduce((suma, item) => suma + item.cantidad, 0);

  // El formulario de pago solo se ve si hay productos
  elemento('pago').style.display = hayProductos ? 'block' : 'none';

  if (!hayProductos) {
    elemento('carrito').innerHTML = '<p class="vacio">Tu carrito está vacío</p>';
    return;
  }

  // Una fila por producto, numeradas 1, 2, 3...
  const filas = carrito.items.map((item, posicion) => `
    <li class="item">
      <span class="item-numero">${posicion + 1}</span>
      <div>
        <p class="item-nombre">${limpiar(item.nombre)}</p>
        <p class="tenue">${item.cantidad} × ${formatearPrecio(item.precio)}</p>
      </div>
      <span class="item-subtotal">${formatearPrecio(item.precio * item.cantidad)}</span>
      <button type="button" class="quitar" onclick="quitarDelCarrito('${limpiar(item.productoId)}')"
              aria-label="Quitar ${limpiar(item.nombre)}">✕</button>
    </li>`);

  elemento('carrito').innerHTML = `
    <ol class="items">${filas.join('')}</ol>
    <p class="total"><span>Total</span> <span class="precio">${formatearPrecio(carrito.total)}</span></p>`;
}

function irAlCarrito() {
  elemento('panelCarrito').scrollIntoView();
}


// ---------------------------------------------------------------------
// 7. PAGO
// ---------------------------------------------------------------------

// Cambia el texto del último campo según el método elegido
function cambiarMetodo() {
  const esTarjeta = elemento('met').value === 'tarjeta';
  const campo = elemento('num');

  elemento('etiquetaNum').textContent = esTarjeta ? 'Número de tarjeta' : 'Cuenta PayPal';
  campo.placeholder = esTarjeta ? 'De 13 a 19 dígitos' : 'correo@ejemplo.com';
  campo.inputMode = esTarjeta ? 'numeric' : 'email';
  campo.value = '';
}

async function pagar(evento) {
  evento?.preventDefault();      // evita que la página se recargue

  if (pagando) return;
  pagando = true;

  const boton = elemento('botonPagar');
  boton.disabled = true;
  boton.textContent = 'Procesando…';

  try {
    await enviarPago();
  } finally {
    pagando = false;
    boton.disabled = false;
    boton.textContent = 'Pagar pedido';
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
    mostrarMensaje('ok', `Pedido #${pedido.numero} pagado. Total: ${formatearPrecio(pedido.total)}`);

    // Borrar el número de tarjeta o cuenta del formulario
    elemento('num').value = '';

    // Ese carrito ya se usó: empezamos uno nuevo
    localStorage.removeItem('cartId');
    carritoId = null;
    await prepararCarrito();
  } else {
    mostrarMensaje('no', `Pago rechazado (pedido #${pedido.numero}). Intenta de nuevo.`);
  }
}

// tipo: 'ok' (verde) o 'no' (rojo)
function mostrarMensaje(tipo, texto) {
  elemento('res').innerHTML = `<div class="msg ${tipo}">${limpiar(texto)}</div>`;
  elemento('res').scrollIntoView({ block: 'nearest' });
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

  const vistos = reportes.masVistos.map(producto =>
    [producto.nombre, producto.vistas]
  );

  const comprados = reportes.masComprados.map(producto =>
    [producto.nombre, producto.unidades, formatearPrecio(producto.ingresos)]
  );

  abrirVentana(
    crearTablaReporte('Más vistos', ['Producto', 'Vistas'], vistos) +
    crearTablaReporte('Más comprados', ['Producto', 'Unidades', 'Ingresos'], comprados)
  );
}

// columnas: títulos de la tabla; filas: lista de listas con los valores
function crearTablaReporte(titulo, columnas, filas) {
  if (filas.length === 0) {
    return `<section class="reporte"><h2>${titulo}</h2><p class="tenue">Todavía no hay datos</p></section>`;
  }

  const cabecera = ['#', ...columnas].map(columna => `<th>${columna}</th>`).join('');

  const cuerpo = filas.map((fila, posicion) => {
    const celdas = [posicion + 1, ...fila].map(valor => `<td>${limpiar(valor)}</td>`).join('');
    return `<tr>${celdas}</tr>`;
  }).join('');

  return `
    <section class="reporte">
      <h2>${titulo}</h2>
      <table><tr>${cabecera}</tr>${cuerpo}</table>
    </section>`;
}


// ---------------------------------------------------------------------
// 9. VENTANA EMERGENTE
// ---------------------------------------------------------------------

function abrirVentana(contenido) {
  elemento('det').innerHTML = contenido;
  elemento('modal').classList.add('abierta');
  document.documentElement.classList.add('sin-desplazar');
}

function cerrarVentana() {
  elemento('modal').classList.remove('abierta');
  document.documentElement.classList.remove('sin-desplazar');
}

document.addEventListener('keydown', evento => {
  if (evento.key === 'Escape') {
    cerrarVentana();
  }
});


// ---------------------------------------------------------------------
// ARRANQUE: esto es lo primero que se ejecuta
// ---------------------------------------------------------------------

iniciar();
