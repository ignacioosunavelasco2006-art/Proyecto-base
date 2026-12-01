# 💎 Joyería & Relojería – Tienda Virtual

Aplicación web de una tienda en línea de joyas y relojes, hecha con **Node.js, Express y MongoDB**. Permite navegar por categorías, buscar productos, ver el detalle con galería de fotos, armar un carrito, pagar el pedido y consultar qué productos se ven y se compran más.

## Funcionalidades

- Catálogo organizado por categorías (Collares, Pendientes, Pulseras, Anillos, Relojes).
- Buscador por nombre o descripción.
- Tarjetas con foto, nombre, descripción, características y precio (en bolivianos).
- Detalle del producto con galería de fotos desde distintas perspectivas.
- Carrito de compras con número secuencial, producto, cantidad, precio y total. No reserva stock.
- Checkout con tarjeta de crédito o PayPal. El pago se aprueba de forma aleatoria con un **80 % de probabilidad**.
- Reportes de **productos más vistos** y **más comprados**, con filtro por fechas en la API.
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
│   ├── errores.js             # Qué responder cuando algo falla
│   ├── validaciones.js        # Cantidades y datos de pago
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
└── basedatos/
    ├── esquema.mongodb.js     # Reglas e índices de las 6 colecciones
    └── datos.mongodb.js       # Categorías y productos iniciales
```

## Requisitos

1. **Node.js** (versión LTS): https://nodejs.org
2. **MongoDB Community Server** corriendo en `mongodb://127.0.0.1:27017`: https://www.mongodb.com/try/download/community
   También sirve MongoDB Atlas (ver más abajo).
3. Opcional: **VS Code** con la extensión *MongoDB for VS Code*, o MongoDB Compass / Studio 3T, para ver y editar los datos.

## Instalación y ejecución

### 1. Crear la base de datos (solo la primera vez)

En Studio 3T (IntelliShell) o en VS Code (extensión MongoDB, botón ▶ **Play**), conectado a `mongodb://127.0.0.1:27017`, ejecuta completos y en este orden:

1. `basedatos/esquema.mongodb.js`
2. `basedatos/datos.mongodb.js`

> ⚠️ `esquema.mongodb.js` **borra todos los datos** de las colecciones de `joyeria`. Vuelve a ejecutarlo solo si quieres empezar de cero.

### 2. Arrancar la aplicación

```bash
npm install
npm start
```

Abre **http://localhost:3000** en el navegador.

Por seguridad, el servidor solo acepta conexiones desde el mismo equipo.

### Usar MongoDB Atlas (opcional)

```powershell
$env:MONGO_URI="mongodb+srv://usuario:clave@cluster.mongodb.net"
npm start
```

No escribas la cadena de conexión dentro del código.

## Imágenes

Las fotos están en `public/img` y se referencian en la base como `/img/archivo.jpg`. Para cambiarlas, copia la foto a esa carpeta y actualiza el campo `imagenes` del producto (ver las instrucciones en `basedatos/datos.mongodb.js`). Los nombres deben coincidir exactamente, incluida la extensión.

## Esquema de la base de datos

Base: `joyeria`. Colecciones:

| Colección | Contenido clave |
|---|---|
| `categorias` | `nombre`, `slug`, `imagen` (opcional) |
| `productos` | `sku`, `nombre`, `descripcion`, `categoriaSlug`, `precio`, `moneda`, `imagenes[]`, `atributos{}`, `contadores{vistas, compras}`, `activo` |
| `clientes` | `nombre`, `email`, `direccion` |
| `carritos` | `items[{productoId, nombre, precio, cantidad}]`, `total`, `estado` (activo / convertido) |
| `pedidos` | `numero`, `cliente{clienteId, nombre, email}`, `items` (copia), `total`, `pago{metodo, referencia, aprobado}`, `estado` (pagado / rechazado) |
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
- **Contadores en el producto:** `$inc` es atómico y cada producto muestra su total sin consultas extra.
- **Reportes desde el historial:** más vistos se calcula con `aggregate` sobre `eventos`, y más comprados sobre los `pedidos` pagados. Así se puede filtrar por fechas y no aparecen productos sin actividad.
- **Copia de nombre y precio en carrito y pedido:** si el precio cambia después, los pedidos históricos no se alteran, y no se necesitan joins.
- **Categorías por `slug`:** filtros sin joins y URLs legibles.
- **Seguridad del pago:** nunca se guarda el número completo; `referencia` tiene los últimos 4 dígitos de la tarjeta o la cuenta PayPal oculta (`an**`).
- **Comprador:** se guarda una vez en `clientes` (por correo) y cada pedido lleva una copia con su `clienteId`.
- **Sin pagos dobles:** el carrito se reserva con una sola operación atómica antes de crear el pedido.
- **Cambios simultáneos:** el carrito tiene un número de `version` para no perder productos.
- **Número de pedido:** el índice único impide repetidos; si dos pedidos coinciden, uno toma el siguiente.
- **Validación en las 6 colecciones:** `$jsonSchema` exige los campos y tipos necesarios, pero permite campos extra.
- **Índices:** `sku`, `slug` y `email` únicos; `categoriaSlug` para el listado; texto en nombre y descripción; contadores para los reportes; `numero` único y fecha en `pedidos` y `eventos`.
- **Sin control de stock**, según lo pedido en el enunciado.

## API REST

### Operaciones de negocio

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/catalogo?categoria=&q=` | Productos activos de la tienda, por categoría y/o búsqueda |
| GET | `/api/ver/:id` | Detalle del producto; registra la vista |
| POST | `/api/carritos` | Crea un carrito |
| POST | `/api/carritos/:id/items` | Añade un producto (`{productoId, cantidad}`) |
| DELETE | `/api/carritos/:id/items/:pid` | Quita un producto del carrito |
| POST | `/api/carritos/:id/checkout` | Paga el pedido (`{metodo, numero, cliente}`) |
| GET | `/api/reportes?desde=&hasta=` | Más vistos y más comprados (fechas opcionales `AAAA-MM-DD`, hora de Bolivia) |

### CRUD de todas las colecciones

Válido para `categorias`, `productos`, `clientes`, `carritos`, `pedidos` y `eventos`:

| Método | Ruta | Operación |
|---|---|---|
| POST | `/api/:coleccion` | Crear |
| GET | `/api/:coleccion` | Leer todos |
| GET | `/api/:coleccion/:id` | Leer uno |
| PUT | `/api/:coleccion/:id` | Actualizar |
| DELETE | `/api/:coleccion/:id` | Borrar |

`POST /api/carritos` sin datos crea un carrito vacío (responde 200). Con datos (`items`, `total`, `estado`) lo crea con ellos (responde 201). `GET /api/productos` incluye los productos inactivos.

Ejemplo (PowerShell):

```powershell
Invoke-RestMethod -Method Post -Uri http://localhost:3000/api/categorias -ContentType "application/json" -Body '{"nombre":"Broches","slug":"broches"}'
Invoke-RestMethod http://localhost:3000/api/categorias
```

### Respuestas de error

Los errores llegan como `{ "error": "mensaje" }`.

| Código | Significa |
|---|---|
| 400 | Los datos enviados están mal |
| 404 | No se encontró lo que se pedía |
| 409 | Valor repetido, o carrito ya pagado |
| 413 | El envío es demasiado grande |
| 500 | Fallo interno del servidor |
| 503 | No hay conexión con la base de datos |

## Flujo de compra

1. El cliente navega o busca y abre el detalle (se cuenta una **vista**).
2. Añade productos al carrito y puede seguir buscando.
3. Al pagar escribe nombre y correo, elige tarjeta (13 a 19 dígitos) o PayPal (correo de la cuenta). Cada producto admite de 1 a 99 unidades.
4. El sistema aprueba o rechaza el pago al azar (80 % de aprobación).
5. Si se aprueba: el pedido queda `pagado`, se suman las **compras** de cada producto y el carrito se cierra. Si se rechaza: el pedido queda `rechazado` y el carrito sigue activo para reintentar.

## Limitaciones conocidas

- La API no pide usuario ni contraseña.
- El CRUD genérico permite cambiar a mano precios, carritos y pedidos.
- Pago y contadores no usan transacciones: un corte a mitad del proceso podría dejarlos incompletos.
- No hay panel de administración visual: el CRUD se usa por la API o desde el cliente de MongoDB.
- El pago es una simulación; no hay pasarela real.
