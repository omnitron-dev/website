---
sidebar_position: 1
id: "es/reference/packages"
slug: "/es/docs/reference/packages"
title: "Índice de paquetes"
description: "Cada paquete distribuido desde el monorrepositorio, agrupado por rol."
locale: "es"
canonicalId: "reference/packages"
canonicalSha256: "250b2f53b434bb82"
---

# Índice de paquetes {#package-index}

Estos paquetes provienen del [registro privado de Omnitron](../getting-started/package-registry.md). Configura tu proyecto y comprueba el acceso de lectura antes de ejecutar los comandos de instalación.

Elige un paquete según la parte del sistema que estés construyendo. El [índice de API](./api-index.mdx) enumera los puntos de entrada públicos y las declaraciones de símbolos en el commit indexado. Para un SDK de código fuente o una aplicación con versiones mixtas, consulta la [guía de compatibilidad](./compatibility.md) y los [límites de composición](../foundations/composition.md).

## Lado del servidor / Backend {#server-side--backend}

### Framework principal {#core-framework}

| Paquete | Qué incluye | ¿Requerido? |
| ------- | ----------- | :---------: |
| [`@omnitron-dev/titan`](../titan/overview.md) | Framework de backend — DI, módulos, ciclo de vida, **Netron del lado del servidor con los 4 transportes (HTTP/WS/TCP/Unix) integrados**, validación, errores | ✓ |

`@omnitron-dev/titan` es **autosuficiente**. Netron del lado del servidor —incluido cada transporte— se distribuye en su interior como exportaciones de subrutas (`@omnitron-dev/titan/netron`, `@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`). No se necesita ningún paquete adicional para el servidor.

### Módulos de backend (opcionales) {#backend-modules-opt-in}

Paquetes instalables por separado pertenecientes a la misma publicación del espacio de trabajo. Instala los pares declarados y los controladores opcionales para el backend seleccionado; no infieras compatibilidad de versiones independiente a partir del límite del paquete.

| Paquete | Propósito |
| ------- | --------- |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | Autenticación JWT/JWKS (HS256 / RS256 / ES256), presets de sesión compartida, autoridad de sesión y `service-token`, transportes de cookie/token bearer y recuperación de propietario |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | LRU/LFU y adaptador L2 opcional proporcionado por el llamador |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + migraciones + complemento RLS |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | Descubrimiento de servicios respaldado por Redis + latidos (heartbeats) |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | Bus de eventos en proceso con historial |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | Sondas de salud + disponibilidad (con formato k8s) |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | Bloqueos distribuidos en Redis (scripts Lua, propiedad por UUID) |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Servicios de documentos alojados en Titan, filtrado de acceso, edición en vivo y adaptador MCP |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | Servicio SMTP, plantillas y trabajador opcional de bandeja de salida SQL duradera |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | Contadores / medidores / histogramas nativos y almacenamiento de series temporales; exportación de texto opcional |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | Entrega multicanal + DLQ + mensajería rotif |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | Gestor de procesos / grupos de trabajadores / autoescalado |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | Cubeta de tokens / ventana deslizante / ventana fija |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Cliente Redis (clústeres, sentinel, instancias con nombre) |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | Adaptadores de objetos locales y S3 |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | Cron / intervalo / tiempo de espera con persistencia |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | Telemetría de almacenamiento y reenvío (respaldada por WAL) |

## Lado del navegador / Frontend {#browser-side--frontend}

| Paquete | Framework | Requerido cuando |
| ------- | --------- | ---------------- |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **Agnóstico al framework** — JS puro, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | Construyes un cliente de navegador que llama a un backend Titan |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **Solo React** — capa opcional sobre netron-browser | Tu frontend usa React |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **Solo React** — sistema de diseño MUI v9 | Tu frontend usa React y quieres componentes preconstruidos |

**Matriz de uso:**

| Stack de frontend | Instalar |
| ----------------- | -------- |
| JS puro / TypeScript | Solo `netron-browser` |
| Vue 3 | Solo `netron-browser` (envolver en `reactive`/`ref`) |
| Svelte | Solo `netron-browser` (envolver en stores) |
| Solid | Solo `netron-browser` (envolver en signals) |
| Angular | Solo `netron-browser` (envolver en servicios / RxJS) |
| Lit | Solo `netron-browser` |
| React 19 (Prism) | `netron-browser` + `netron-react` (+ `prism` opcional) |
| Web Worker | Solo `netron-browser` |

## Documentación y publicación (Lumen) {#documentation-and-publishing-lumen}

| Paquete | Rol |
| ------- | --- |
| [`@omnitron-dev/lumen`](../lumen/overview.md) | Compilador de documentación estática, grafo de corpus, puertas de verificación, búsqueda con Pagefind y CLI |
| [`@omnitron-dev/lumen-ast`](../lumen/authoring.md) | Analizador Markdown/PDX, AST tipado, transformaciones HTML/Markdown/Typst, resaltado, diagramas y contrato MCP |
| [`@omnitron-dev/lumen-ui`](../lumen/this-site.md) | Diseños de documentación, diálogo de búsqueda localizado y entorno de ejecución de hidratación selectiva de islas |
| [`@omnitron-dev/lumen-migrate`](../lumen/this-site.md#layout-search-and-migration-packages) | Migración de contenido de Docusaurus y comparación de contratos de rutas/anclas |

## Supervisor (opcional) {#supervisor-opt-in}

| Paquete | Qué incluye |
| ------- | ----------- |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | Supervisor de aplicaciones + CLI + consola web + servidor MCP. Opcional. Consulta [Titan frente a Omnitron](../foundations/titan-vs-omnitron.md). |

## Utilidades compartidas (agnósticas al framework) {#shared-utilities-framework-agnostic}

Paquetes enfocados. Utilizados internamente por todo lo anterior; reutilizables en proyectos que no usan Omnitron.

| Paquete | Propósito |
| ------- | --------- |
| [`@omnitron-dev/access`](../auth/access-policy.md) | Roles sin dependencias, catálogos de permisos y comprobaciones compiladas |
| [`@omnitron-dev/common`](../utilities/common.md) | Predicados de tipo, utilidades de promesas, herramientas de objetos, estructuras de datos |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | Identificadores únicos seguros para URL y resistentes a colisiones |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | Emisor de eventos asíncrono con ejecución paralela/serial/reduce |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | MessagePack extensible con tipos nativos de JS (Date, Map, Set, BigInt, Error) |
| [`@omnitron-dev/kb`](../utilities/kb.md) | Framework de base de conocimiento (respalda `omnitron kb mcp`) |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | Utilidades de pruebas multi-entorno (Node + Bun + Deno) |

### Componentes internos compartidos {#shared-internals}

Existen y se publican dos paquetes más, pero no instalas ninguno de ellos: tanto `titan` como `netron-browser` dependen de ellos, y ese es precisamente el objetivo — cada uno es una definición única que antes era un par de copias que divergían a ambos lados de la red.

| Paquete | Propósito |
| ------- | --------- |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | Paquetes de red, definiciones de servicios, identificadores y la jerarquía de errores compartida. Sin dependencias |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | Primitivas HTTP neutrales al entorno — gestor de caché, gestor de reintentos, constructor de consultas, proxy de solicitudes configurable |

Sus versiones avanzan junto con los paquetes que los consumen; fija la versión de esos, no de estos.

Consulta [Protocolo y primitivas HTTP](./protocol.md) para estos paquetes y el [índice de API](./api-index.mdx) para todos los puntos de entrada declarados.

## Licencia {#license}

MIT en todos los paquetes.

## Matrices de instalación {#install-matrices}

### Solo servicio de backend {#backend-service-only}

```bash
pnpm add @omnitron-dev/titan
# + any titan-* modules you need
```

### Backend + cliente de navegador (cualquier framework) {#backend--browser-client-any-framework}

```bash
# Backend (server Netron + 4 transports already inside):
pnpm add @omnitron-dev/titan

# Browser (works with any framework):
pnpm add @omnitron-dev/netron-browser
```

### Backend + frontend en React {#backend--react-frontend}

```bash
# Backend:
pnpm add @omnitron-dev/titan

# React frontend:
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react @omnitron-dev/prism
```

### Plataforma completa supervisada por Omnitron {#full-omnitron-supervised-platform}

```bash
pnpm add @omnitron-dev/titan
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react
pnpm add -D @omnitron-dev/omnitron
```

## Ver también {#see-also}

- [Instalación](../getting-started/installation.md) — rutas de instalación detalladas + importaciones de subrutas
- [Titan frente a Omnitron](../foundations/titan-vs-omnitron.md) — qué se ejecuta sin Omnitron
- [Arquitectura](../foundations/architecture.md) — cómo se componen las capas
- [Comparación](../comparison.md) — frente a stacks alternativos
