---
sidebar_position: 1
id: "es/getting-started/installation"
slug: "/es/docs/getting-started/installation"
title: "Instalación"
description: "Instala solo lo que necesitas. Netron del lado del servidor viene incluido dentro de Titan; el cliente para navegador es un paquete independiente."
locale: "es"
canonicalId: "getting-started/installation"
canonicalSha256: "56d6e5a4e729b5ac"
---

# Instalación {#installation}

[Configura el registro del proyecto](./package-registry.md#project) en `https://registry.omnitron.dev/`. Sirve los paquetes de Omnitron y actúa como proxy para dependencias de terceros. Puedes instalarlos sin iniciar sesión.

Elige un paquete a continuación o ejecuta la [guía de inicio rápido](./quickstart.md).

| Tarea | Paquete | Qué obtienes |
| --- | --- | --- |
| Ejecutar un servicio | `@omnitron-dev/titan` | Netron del lado del servidor sobre HTTP, WebSocket, TCP y sockets Unix |
| Llamarlo desde un navegador | `@omnitron-dev/netron-browser` | Un cliente utilizable con cualquier framework de interfaz de usuario |
| Agregar hooks de React | `@omnitron-dev/netron-react` | Proveedores, hooks e integración de caché para el cliente de navegador |
| Gestionar procesos y stacks | `@omnitron-dev/omnitron` | La CLI y el demonio |

## Requisitos previos {#prerequisites}

| Herramienta | Versión | Por qué |
| ---- | ------- | --- |
| **Node.js para Titan** | 22+ | Ejecuta los servicios principales de Titan en la guía de inicio rápido. |
| **Node.js para Lumen, `netron-react` y `testing`** | 22.12+ | `engines.node: ">=22.12.0"` declarado en los paquetes de Lumen, `titan-lumen`, `netron-react` y `@omnitron-dev/testing`. |
| **Node.js para Omnitron** | 22.14+ en 22.x, 23.6+ en 23.x, o 24+ | El demonio y la CLI usan SQLite mediante un enlace nativo Node-API 10. |
| **pnpm** | 12.31.0 | Usa el pin `packageManager` del checkout de la plataforma. El sitio de documentación tiene su propio pin. La guía de inicio rápido usa npm. |
| **TypeScript** | compilador nativo 7.x | Las compilaciones desde el código fuente usan `tsc` nativo. Las bibliotecas que consumen la Compiler API usan el paquete fijado de compatibilidad con TypeScript 6. |
| **Bun** (opcional) | 1.2+ | Las aplicaciones Titan (`engines.bun: ">=1.2.0"`) pueden ejecutarse en Bun; el demonio de Omnitron necesita Node |
| **Deno** (opcional) | 2.x | Las aplicaciones Titan pueden ejecutarse en Deno; el demonio de Omnitron necesita Node |
| **Docker** (opcional) | última versión | Requerido para el aprovisionamiento con `omnitron infra` |

## Backend — `@omnitron-dev/titan` {#backend--omnitron-devtitan}

El framework de backend. **Este es el único paquete necesario para
construir un servicio Titan.** Netron del lado del servidor —incluyendo cada
transporte— ya viene incluido.

```bash
pnpm add @omnitron-dev/titan
```

Importaciones por subruta (usa cualquiera de estas; todas forman parte del
único paquete `@omnitron-dev/titan`):

```typescript
// Core framework:
import { Application, Module, Service, Injectable }
  from '@omnitron-dev/titan';

// Lifecycle interfaces. The root exports OnInit and OnDestroy only;
// the other two come from the application subpath:
import { OnInit, OnDestroy }   from '@omnitron-dev/titan';
import { OnStart, OnStop }     from '@omnitron-dev/titan/application';

// Server-side Netron API. The auth managers live under their own
// subpath — `netron` itself does not re-export them:
import { Netron } from '@omnitron-dev/titan/netron';
import { AuthenticationManager, AuthorizationManager }
  from '@omnitron-dev/titan/netron/auth';

// Per-transport server (each can be enabled independently):
import { HttpTransport }      from '@omnitron-dev/titan/netron/transport/http';
import { WebSocketTransport } from '@omnitron-dev/titan/netron/transport/websocket';
import { TcpTransport }       from '@omnitron-dev/titan/netron/transport/tcp';
import { UnixTransport }      from '@omnitron-dev/titan/netron/transport/unix';

// Server-side HTTP middleware. Authentication is a factory, and the
// built-ins (rate limiting among them) are static methods on one class:
import { createAuthMiddleware, NetronBuiltinMiddleware }
  from '@omnitron-dev/titan/netron/transport/http/middleware';

// Multi-backend (server-side):
import { MultiBackendClient, createMultiBackendClient }
  from '@omnitron-dev/titan/netron/multi-backend';

// Built-in modules:
import { ConfigModule } from '@omnitron-dev/titan/module/config';
import { LoggerModule } from '@omnitron-dev/titan/module/logger';

// DI container primitives (advanced):
import { Container, createToken } from '@omnitron-dev/titan/nexus';

// Validation (`@Validate` is a decorator — see below):
import { z, Contract } from '@omnitron-dev/titan/validation';

// Typed errors:
import { Errors, ErrorCode, TitanError } from '@omnitron-dev/titan/errors';

// Decorators. The root re-exports only the nine DI ones; every
// other decorator — @Public, @Validate, @Auth, @Cache,
// @RateLimit, @Memoize, @Retry — is available ONLY from here:
import { Public, Validate, Memoize, Retry, Timeout }
  from '@omnitron-dev/titan/decorators';
```

Para un descriptor compartido con clientes de navegador o React, agrega `@omnitron-dev/netron-protocol` al paquete de contrato e importa `ServiceDescriptor` desde allí. El descriptor empareja el nombre de red y la versión con la interfaz del servicio. [Contratos de servicio](../titan/netron/services.md)

Los puntos de entrada públicos de Titan incluyen los siguientes.

| Subruta | Contiene |
| ------- | -------- |
| `@omnitron-dev/titan` | `Application`, `startApp` / `createApp` / `createModule` / `defineModule` / `createToken`, y exactamente nueve decoradores reexportados desde `/decorators`: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy`. **No** es una importación raíz para todo: `@Public`, `@Validate`, `@Auth`, `@Cache`, `@RateLimit`, `@Memoize` y el resto solo están en `/decorators` |
| `@omnitron-dev/titan/application` | `Application.create`, y las interfaces `OnInit` / `OnStart` / `OnStop` / `OnDestroy` |
| `@omnitron-dev/titan/lifecycle` | La *maquinaria* del ciclo de vida: `LifecycleController`, `LifecycleTimeoutError`, `PreparedWork`, `PreparedOperation`, `bucketOf`, `LifecyclePhase`. Las interfaces que implementas están en `/application` |
| `@omnitron-dev/titan/decorators` | Todos los decoradores principales (`@Service`, `@Public`, `@Validate`, `@Memoize`, etc.) |
| `@omnitron-dev/titan/netron` | **API de servidor de Netron** — pares, servicios, descriptores |
| `@omnitron-dev/titan/netron/transport/http` | Transporte de servidor HTTP |
| `@omnitron-dev/titan/netron/transport/websocket` | Transporte de servidor WebSocket |
| `@omnitron-dev/titan/netron/transport/tcp` | Transporte de servidor TCP |
| `@omnitron-dev/titan/netron/transport/unix` | Transporte de servidor por socket Unix |
| `@omnitron-dev/titan/netron/transport/http/middleware` | Middleware de transporte HTTP (autenticación, limitación de tasa, …) |
| `@omnitron-dev/titan/netron/auth` | `AuthenticationManager`, verificación de JWT, mapeo de contexto RLS |
| `@omnitron-dev/titan/netron/multi-backend` | Enrutamiento multibackend del lado del servidor |
| `@omnitron-dev/titan/nexus` | Primitivas del contenedor DI |
| `@omnitron-dev/titan/validation` | Reexportación de zod (`z`), `Contract` / `contract` / `ContractBuilder`, `checkResponseCompatibility`, `ValidationEngine`, `ValidationMiddleware`. `@Validate` está en `/decorators` |
| `@omnitron-dev/titan/module/config` | `ConfigModule` (integrado) |
| `@omnitron-dev/titan/module/logger` | `LoggerModule` (integrado) |
| `@omnitron-dev/titan/module/rls` | Decoradores RLS |
| `@omnitron-dev/titan/errors` | Factorías `Errors` + `TitanError` |
| `@omnitron-dev/titan/diagnostics` | Instantáneas de diagnóstico en tiempo de ejecución y utilidades de inspección |
| `@omnitron-dev/titan/types` | Exportaciones públicas solo de tipos |
| `@omnitron-dev/titan/utils` | Utilidades internas |
| `@omnitron-dev/titan/tracing` | Primitivas de trazado al estilo OpenTelemetry |

El tree-shaking funciona en cada subruta. Los paquetes de producción importan
el alcance mínimo que necesitan.

## Módulos opcionales de backend {#backend-modules-optional-14-packages}

Instala los módulos que utiliza tu aplicación y mantenlos en la versión seleccionada para Titan. Por ejemplo, una aplicación que expone sondas de disponibilidad y registra series temporales puede instalar juntos los módulos de salud y métricas.

```bash
pnpm add @omnitron-dev/titan-health @omnitron-dev/titan-metrics
```

El [catálogo de módulos de Titan](../titan/modules) enumera los paquetes publicados, sus puntos de integración y los controladores adicionales que requieren.

## Cliente para navegador — `@omnitron-dev/netron-browser` {#browser-client--omnitron-devnetron-browser}

**Cliente RPC agnóstico de framework para el navegador.** Funciona con
cualquier frontend: JS nativo, React, Vue, Svelte, Solid, Angular,
Lit, JS plano en un Web Worker, proceso de renderizado de Electron, etc.

```bash
pnpm add @omnitron-dev/netron-browser
```

Úsalo directamente (sin framework):

```typescript
import { createClient } from '@omnitron-dev/netron-browser';

const client = createClient({
  url:       'https://api.example.com',
  transport: 'http',                       // 'http' | 'websocket'
});

await client.connect();

// Type-safe service proxy (type from your shared types package):
import type { UsersService } from '@your-app/contracts';
const users = client.service<UsersService>('users');
const user  = await users.findById('u_42');
```

Incluye:

- Transportes HTTP + WebSocket con reconexión automática.
- Canalización de middleware (autenticación, error de autenticación, CSRF, registro, temporización, transformación de errores).
- `AuthenticationClient` con renovación de tokens y sincronización entre pestañas.
- `BackendPool` para enrutamiento multibackend.
- Caché LRU con stale-while-revalidate.
- Errores tipados que viajan de ida y vuelta desde el servidor intactos.

Subrutas:

| Subruta | Contiene |
| ------- | -------- |
| `@omnitron-dev/netron-browser` | Raíz — `createClient`, `watchAuthScope`, `AuthenticationClient`, almacenamiento de tokens y transportes |
| `@omnitron-dev/netron-browser/client` | `NetronClient`, `HttpClient`, `HttpRefusalError`, `WebSocketClient`, `BackendPool` |
| `@omnitron-dev/netron-browser/client/backend` | `BackendClient` con carga diferida por transporte |
| `@omnitron-dev/netron-browser/client/multi-backend` | `MultiBackendClient` y `createMultiBackendClient` con carga diferida por transporte |
| `@omnitron-dev/netron-browser/client/http` | Cliente de transporte HTTP independiente `HttpClient` |
| `@omnitron-dev/netron-browser/client/websocket` | Cliente de transporte WebSocket independiente `WebSocketClient` |
| `@omnitron-dev/netron-browser/middleware` | Todo el middleware integrado y `errorStatus` |
| `@omnitron-dev/netron-browser/errors` | Jerarquía de errores tipados (`NetronError`, `TitanError`, `ErrorCode`, `Errors`, `toTitanError`; `HttpRefusalError` se exporta como tipo desde la raíz y `/client`) |
| `@omnitron-dev/netron-browser/packet` | Codificadores/decodificadores de paquetes de red y tipos |
| `@omnitron-dev/netron-browser/types` | Tipos de TypeScript para cliente, autenticación, transporte y multibackend |
| `@omnitron-dev/netron-browser/utils` | Utilidades auxiliares del cliente para navegador |

→ Referencia completa: [netron-browser](../frontend/netron/browser.md).

### Cuándo omitirlo {#when-youd-skip-this}

- Tu cliente no es un navegador. Dentro de otra aplicación Titan (Node /
  Bun / Deno), usa `@omnitron-dev/titan/netron` directamente:
  las API de servidor y de cliente en Node comparten la misma forma.

## Enlaces para React — `@omnitron-dev/netron-react` (solo para aplicaciones React) {#react-bindings--omnitron-devnetron-react-only-for-react-apps}

**Hooks de React, proveedores e integración de caché sobre
`netron-browser`.** Instálalo **solo** si tu frontend usa
React.

```bash
pnpm add @omnitron-dev/netron-react
```

`@omnitron-dev/netron-react` declara `@omnitron-dev/netron-browser` como dependencia
directa (y `react` / `react-dom` `>=18.0.0 || >=19.0.0` como dependencias
pares). Agrega también `@omnitron-dev/netron-browser` a tu propio `package.json`
siempre que tu aplicación importe directamente desde él (por ejemplo,
`AuthenticationClient` o subrutas de transporte).

```tsx
import { NetronReactClient, NetronProvider, useService }
  from '@omnitron-dev/netron-react';

const client = new NetronReactClient({ url: 'https://api.example.com' });

function App() {
  return <NetronProvider client={client}>...</NetronProvider>;
}

function UserCard({ id }: { id: string }) {
  const users = useService<UsersService>('users');
  const { data, isLoading } = users.findById.useQuery([id]);
  return isLoading ? <Skeleton /> : <div>{data?.email}</div>;
}
```

Proporciona:

- `useQuery` / `useMutation` / `useSubscription` /
  `useInfiniteQuery` / `useQueries` / `useService`
- `<NetronProvider>` / `<MultiBackendProvider>`
- `<AuthProvider>` + `<AuthGuard>` + `<GuestGuard>` + `useAuth` (exportado desde `@omnitron-dev/netron-react/auth`)
- `<NetronDevtools>` (actualmente un marcador de posición que devuelve `null`, exportado desde `@omnitron-dev/netron-react/devtools`)
- `TestNetronProvider` para pruebas (exportado desde `@omnitron-dev/netron-react/test`)

→ Referencia completa: [netron-react](../frontend/netron/react.md).

### Para Vue / Svelte / Solid / Angular / Lit {#for-vue--svelte--solid--angular--lit}

Usa `@omnitron-dev/netron-browser` directamente. El objeto cliente
tiene métodos idénticos sin importar el framework: envuélvelos en las
primitivas de reactividad de tu framework (p. ej., `reactive` de Vue,
stores de Svelte, señales de Solid).

Los paquetes comunitarios `netron-vue` / `netron-svelte` podrían replicar
con exactitud la API de `netron-react`. Hasta que se publiquen, la API directa
de `netron-browser` funciona en cualquier framework.

## Sistema de diseño — `@omnitron-dev/prism` (opcional, React) {#design-system--omnitron-devprism-optional-react}

Más de 50 componentes de MUI v9, formularios conscientes del esquema y tema. **Solo para React**
porque MUI v9 es para React.

```bash
pnpm add @omnitron-dev/prism
```

→ Referencia completa: [Prism](../frontend/prism).

## Publicación de documentación — Lumen (opcional) {#documentation-publishing--lumen}

```bash
pnpm add @omnitron-dev/lumen @omnitron-dev/lumen-ast @omnitron-dev/lumen-ui
# Optional Docusaurus migration CLI and Titan-hosted document services:
pnpm add -D @omnitron-dev/lumen-migrate
pnpm add @omnitron-dev/titan-lumen
```

→ Referencia completa: [Descripción general de Lumen](../lumen/overview.md).

## Utilidades (opcional) {#utilities-optional}

Seis paquetes agnósticos de framework usados internamente y reutilizables:

```bash
pnpm add @omnitron-dev/access         # dependency-free roles, permission catalogs and compiled checks
pnpm add @omnitron-dev/common         # type predicates, promise helpers, data structures
pnpm add @omnitron-dev/cuid           # collision-resistant URL-safe IDs
pnpm add @omnitron-dev/eventemitter   # async event emitter (parallel/serial/reduce)
pnpm add @omnitron-dev/msgpack        # MessagePack + native JS types (Date, Map, Set, …)
pnpm add @omnitron-dev/kb             # knowledge-base framework (server-side)
```

→ Referencia completa: [Utilidades](../utilities).

## Utilidades de pruebas (solo desarrollo) {#testing-utilities-dev-only}

```bash
pnpm add -D @omnitron-dev/testing
```

Primitivas de prueba multientorno — Node + Bun + Deno desde una sola
fuente. → [Pruebas](../testing).

## Supervisor (opcional) — `@omnitron-dev/omnitron` {#supervisor-opt-in--omnitron-devomnitron}

El supervisor de aplicaciones + CLI + consola web + servidor MCP.
**Opcional.** Instálalo solo cuando superes el tamaño de una única
aplicación Titan; consulta
[Titan frente a Omnitron](../foundations/titan-vs-omnitron.md).

Para una CLI local al proyecto, instala el paquete en el espacio de trabajo configurado. Verifica la versión antes de iniciar cualquier servicio.

```bash
pnpm add -D @omnitron-dev/omnitron
pnpm exec omnitron --version
```

Para un comando global, indica el registro explícitamente.

```bash
npm install -g @omnitron-dev/omnitron --registry=https://registry.omnitron.dev/
omnitron --version
```

→ Referencia completa: [Omnitron](../omnitron/overview.md).

## Matrices de instalación — configuraciones comunes {#install-matrices--common-setups}

### Servicio solo de backend (servidor RPC, sin frontend) {#backend-only-service-rpc-server-no-frontend}

```bash
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth
```

Netron del lado del servidor con transportes HTTP + WS + TCP + Unix ya
está dentro de `titan`: no requiere instalación adicional.

### Backend + cliente para navegador (cualquier framework frontend) {#backend--browser-client-any-frontend-framework}

```bash
# Backend:
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth

# Browser (works for Vue / Svelte / Solid / Angular / Lit / vanilla):
pnpm add @omnitron-dev/netron-browser
```

### Backend + frontend React {#backend--react-frontend}

```bash
# Backend:
pnpm add @omnitron-dev/titan @omnitron-dev/titan-database @omnitron-dev/titan-auth

# Frontend (React-specific):
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react @omnitron-dev/prism
```

### Plataforma completa supervisada por operador {#full-operator-supervised-platform}

```bash
pnpm add -D @omnitron-dev/omnitron
```

### De servicio a servicio (una aplicación Titan llamando a otra) {#service-to-service-one-titan-app-calling-another}

No se necesita paquete de cliente. Usa `@omnitron-dev/titan/netron`
directamente en el invocador — la misma API:

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';

// A logger is required; `create` also starts it, which `connect` needs.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('tcp://other-service:4001');
const users  = await peer.queryInterface<UsersService>('users@1.0.0');
```

## Verificar {#verify}

```bash
pnpm list @omnitron-dev/titan --depth 0
node --input-type=module -e "import { Application } from '@omnitron-dev/titan'; console.log(Application.name)"
```

Para Omnitron:

```bash
omnitron --version
omnitron ping
```
