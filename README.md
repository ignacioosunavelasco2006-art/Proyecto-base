# 💎 Joyería & Relojería – Tienda Virtual

Aplicación web de una tienda en línea de joyas y relojes, hecha con **Node.js, Express y MongoDB**. Permite navegar por categorías, buscar productos, ver el detalle con galería de fotos, armar un carrito, pagar el pedido y consultar qué productos se ven y se compran más.

## Funcionalidades

- Catálogo organizado por categorías (Collares, Pendientes, Pulseras, Anillos, Relojes).
- Buscador por nombre o descripción.
- Tarjetas con foto, nombre, descripción, características y precio (en bolivianos).
- Detalle del producto con galería de fotos desde distintas perspectivas.
- Carrito de compras con número secuencial, producto, cantidad, precio y total. No reserva stock.
- Checkout con tarjeta de crédito o PayPal. El pago se aprueba de forma aleatoria con un **80 % de probabilidad**.
- Reportes de **productos más vistos** y **más comprados**.
- CRUD completo (API REST) de todas las colecciones.

## Tecnologías

| Parte | Tecnología |
|---|---|
| Backend | Node.js + Express |
| Base de datos | MongoDB (driver oficial `mongodb`) |
| Frontend | HTML, CSS y JavaScript puro (sin frameworks) |

## Estructura del proyecto

```
Joyeria/
├── server.js                  # Arranque: une las piezas y enciende el servidor
├── backend/
│   ├── conexion.js            # Conexión a MongoDB
│   ├── ayudas.js              # Funciones compartidas
│   ├── datosDeEjemplo.js      # Datos iniciales si la base está vacía
│   └── rutas/
│       ├── reportes.js        # Más vistos y más comprados
│       ├── catalogo.js        # Lista, búsqueda y detalle de productos
│       ├── carrito.js         # Crear carrito, añadir y quitar
│       ├── checkout.js        # Pago y pedido
│       └── crud.js            # CRUD de todas las colecciones
├── package.json               # Dependencias y script de arranque
├── .gitignore                 # Excluye node_modules
├── public/                    # Frontend (lo sirve Express)
│   ├── index.html             # Estructura de la página
│   ├── estilos.css            # Diseño: colores y distribución
│   ├── app.js                 # Comportamiento: catálogo, carrito, pago y reportes
│   └── img/                   # Fotos de productos y categorías
├── mongo-script.mongodb.js    # Crea la base, validaciones, índices y datos de ejemplo
├── nuevos.mongodb.js          # Agrega productos (pendientes y pulseras)
├── precios.mongodb.js         # Cambia precios
├── imagenes.mongodb.js        # Cambia fotos de productos
├── arreglo.mongodb.js         # Corrige rutas de imágenes
└── moneda.mongodb.js          # Convierte precios de EUR a BOB (ejecutar UNA sola vez)
```

## Requisitos

1. **Node.js** (versión LTS): https://nodejs.org
2. **MongoDB Community Server** corriendo en `mongodb://127.0.0.1:27017`: https://www.mongodb.com/try/download/community
   También sirve MongoDB Atlas (ver más abajo).
3. Opcional: **VS Code** con la extensión *MongoDB for VS Code*, o MongoDB Compass / Studio 3T, para ver y editar los datos.

## Instalación y ejecución

```bash
npm install
npm start
```

Abre **http://localhost:3000** en el navegador.

La primera vez, si la base `joyeria` está vacía, el servidor crea solo las categorías y 20 productos de ejemplo.

### Usar MongoDB Atlas (opcional)

```powershell
$env:MONGO_URI="mongodb+srv://usuario:clave@cluster.mongodb.net"
npm start
```

No escribas la cadena de conexión dentro del código.

### Cargar los datos con el script de MongoDB (opcional)

1. Conecta VS Code (extensión MongoDB) a `mongodb://127.0.0.1:27017`.
2. Abre `mongo-script.mongodb.js` y pulsa ▶ **Play**.

> ⚠️ Este script **borra y recrea** la base `joyeria`. Úsalo una sola vez, antes de arrancar la app.
> ⚠️ `moneda.mongodb.js` multiplica los precios cada vez que se ejecuta. Ejecútalo una sola vez.

## Imágenes

Las fotos están en `public/img` y se referencian en la base como `/img/archivo.jpg`. Para cambiarlas, copia la foto a esa carpeta y actualiza el campo `imagenes` del producto (ver `imagenes.mongodb.js`). Los nombres deben coincidir exactamente, incluida la extensión.

## Esquema de la base de datos

Base: `joyeria`. Colecciones:

| Colección | Contenido clave |
|---|---|
| `categorias` | `nombre`, `slug`, `imagen` (opcional) |
| `productos` | `sku`, `nombre`, `descripcion`, `categoriaSlug`, `precio`, `moneda`, `imagenes[]`, `atributos{}`, `contadores{vistas, compras}`, `activo` |
| `clientes` | `nombre`, `email`, `direccion` |
| `carritos` | `items[{productoId, nombre, precio, cantidad}]`, `total`, `estado` (activo / convertido) |
| `pedidos` | `numero`, `cliente`, `items` (copia), `total`, `pago{metodo, referencia, aprobado}`, `estado` (pagado / rechazado) |
| `eventos` | `productoId`, `tipo: "vista"`, `fecha` |

Ejemplo de producto:

```js
{
  sku: "REL-1", nombre: "Reloj clásico", categoriaSlug: "relojes",
  precio: 2480, moneda: "BOB",
  imagenes: ["/img/reloj1.jpg"],
  atributos: { movimiento: "Cuarzo", resistenteAgua: true },
  contadores: { vistas: 0, compras: 0 }, activo: true
}
```

### Decisiones de diseño

- **`atributos` flexible:** cada tipo de joya tiene características distintas (talla y quilates en anillos, movimiento en relojes). En MongoDB cada documento guarda solo las suyas, sin columnas vacías ni migraciones.
- **Imágenes incrustadas** en el producto: siempre se leen juntas, así se obtienen en una sola consulta.
- **Contadores en el producto + colección `eventos`:** `$inc` es atómico y el ranking de más vistos o comprados es una consulta con `sort`. `eventos` conserva el historial con fecha para análisis futuros.
- **Copia de nombre y precio en carrito y pedido:** si el precio cambia después, los pedidos históricos no se alteran, y no se necesitan joins.
- **Categorías por `slug`:** filtros sin joins y URLs legibles.
- **Seguridad del pago:** solo se guardan los últimos 4 dígitos (`referencia`), nunca el número completo.
- **Índices:** `categoriaSlug` para el listado, índice de texto en nombre y descripción, `sku` único.
- **Sin control de stock**, según lo pedido en el enunciado.

## API REST

### Operaciones de negocio

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/productos?categoria=&q=` | Lista productos por categoría y/o búsqueda |
| GET | `/api/ver/:id` | Detalle del producto; registra la vista |
| POST | `/api/carritos` | Crea un carrito |
| POST | `/api/carritos/:id/items` | Añade un producto (`{productoId, cantidad}`) |
| DELETE | `/api/carritos/:id/items/:pid` | Quita un producto del carrito |
| POST | `/api/carritos/:id/checkout` | Paga el pedido (`{metodo, numero, cliente}`) |
| GET | `/api/reportes` | Más vistos y más comprados |

### CRUD de todas las colecciones

Válido para `categorias`, `productos`, `clientes`, `carritos`, `pedidos` y `eventos`:

| Método | Ruta | Operación |
|---|---|---|
| POST | `/api/:coleccion` | Crear |
| GET | `/api/:coleccion` | Leer todos |
| GET | `/api/:coleccion/:id` | Leer uno |
| PUT | `/api/:coleccion/:id` | Actualizar |
| DELETE | `/api/:coleccion/:id` | Borrar |

Ejemplo (PowerShell):

```powershell
Invoke-RestMethod -Method Post -Uri http://localhost:3000/api/categorias -ContentType "application/json" -Body '{"nombre":"Broches","slug":"broches"}'
Invoke-RestMethod http://localhost:3000/api/categorias
```

## Flujo de compra

1. El cliente navega o busca y abre el detalle (se cuenta una **vista**).
2. Añade productos al carrito y puede seguir buscando.
3. Al pagar elige tarjeta o PayPal e ingresa su número o cuenta.
4. El sistema aprueba o rechaza el pago al azar (80 % de aprobación).
5. Si se aprueba: el pedido queda `pagado`, se suman las **compras** de cada producto y el carrito se cierra. Si se rechaza: el pedido queda `rechazado` y el carrito sigue activo para reintentar.

## Limitaciones conocidas

- El CRUD genérico no valida los datos (en producción conviene validación de esquema o Joi).
- El número de pedido se calcula con `countDocuments`; con compras simultáneas podría repetirse (en producción, usar un contador atómico).
- No hay panel de administración visual: el CRUD se usa por la API o desde el cliente de MongoDB.
- El pago es una simulación; no hay pasarela real.
