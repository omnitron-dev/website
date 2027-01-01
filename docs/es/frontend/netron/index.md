---
sidebar_position: 1
id: "es/frontend/netron/index"
slug: "/es/docs/frontend/netron"
title: "Descripción general"
description: "Netron RPC en el navegador — netron-browser + netron-react."
locale: "es"
canonicalId: "frontend/netron/index"
canonicalSha256: "c10bfa3163c828e5"
---

# Netron en el navegador {#netron-in-the-browser}

> **Nota sobre Netron en el servidor:** el servidor reside dentro
> del propio Titan en `@omnitron-dev/titan/netron` —incluidos los
> cuatro transportes (HTTP / WebSocket / TCP / Unix)—. No es necesario
> instalar un paquete separado para el servidor. Esta sección
> cubre únicamente los clientes **del lado del navegador**.

Dos paquetes cubren el lado del navegador de Netron RPC:

| Paquete | Función | Framework |
| ------- | ------- | --------- |
| [`@omnitron-dev/netron-browser`](./browser.md) | Capa de transporte — HTTP, WebSocket, middleware, autenticación, múltiples backends | **Agnóstico del framework** — JS vanilla, Vue, Svelte, Solid, Angular, Lit, React, Web Workers, Electron |
| [`@omnitron-dev/netron-react`](./react.md) | Hooks específicos de React, proveedores, caché, devtools | **Solo React** |

Para aplicaciones React instalas ambos. Para aplicaciones que no usan React instala
únicamente `netron-browser`:

```bash
# React apps:
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react

# Vue / Svelte / Solid / Angular / Lit / vanilla JS:
pnpm add @omnitron-dev/netron-browser
```

## Cómo se relacionan {#how-they-relate}

```mermaid
flowchart LR
  App[Your component]
  Hook[netron-react hook<br/>useQuery / useService]
  Cache[QueryCache]
  Client[netron-browser<br/>NetronClient]
  MW[Middleware pipeline]
  Wire[(HTTP / WS)]
  Server[Titan @Service / @Public]

  App --> Hook --> Cache --> Client --> MW --> Wire --> Server
```

**`netron-browser` es la base** y funciona en cualquier
entorno JavaScript. **`netron-react` es una capa opcional**
que añade integración con React: caché, suspense, proveedores, devtools y
hooks para múltiples backends. Para aplicaciones en Vue / Svelte / Solid / Angular / Lit,
envuelve las llamadas de `netron-browser` directamente en las primitivas de
reactividad de tu framework.

## Análisis en profundidad {#deep-dives}

Referencias centradas en cada tema:

- [Transportes](./transports.md) — cómo elegir un endpoint HTTP o WebSocket, selección en React y comportamiento de reconexión
- [Middleware](./middleware.md) — pipeline de tres etapas, middleware integrado y middleware personalizado
- [Caché](./caching.md) — caché LRU, stale-while-revalidate e invalidación por etiquetas
- [Gestor de autenticación](./auth.md) — rotación de tokens, sincronización entre pestañas y tiempo de espera por inactividad
- [Múltiples backends](./multi-backend.md) — `MultiBackendProvider`, enrutamiento y hooks por backend
- [Manejo de errores](./errors.md) — errores tipados, clasificación de reintentos y circuit breaker
- [Pruebas](./testing.md) — TestNetronProvider y patrones de integración
- [SSR](./ssr.md) — deshidratación / hidratación

## Inicio rápido — un solo backend {#quick-start--single-backend}

```tsx
import { NetronReactClient, NetronProvider, useService }
  from '@omnitron-dev/netron-react';

interface UserService {
  getUser(id: string): Promise<User>;
}

const client = new NetronReactClient({
  url:       'https://api.example.com',
  transport: 'http',
});

function App() {
  return (
    <NetronProvider client={client}>
      <UserCard userId="u_42" />
    </NetronProvider>
  );
}

function UserCard({ userId }: { userId: string }) {
  const users = useService<UserService>('users');
  const { data, isLoading } = users.getUser.useQuery([userId]);
  return isLoading ? <Skeleton /> : <div>{data.email}</div>;
}
```

## Inicio rápido — múltiples backends {#quick-start--multi-backend}

```tsx
import { createMultiBackendClient }
  from '@omnitron-dev/netron-browser';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:    { path: '/auth',    transport: 'http' },
    media:   { path: '/media',   transport: 'http' },
    streams: { path: '/streams', transport: 'websocket' },
  },
  routing: {
    patterns: [
      { pattern: 'users',   backend: 'auth' },
      { pattern: 'objects', backend: 'media' },
      { pattern: 'events',  backend: 'streams' },
    ],
  },
});

<MultiBackendProvider client={client}>
  <Outlet />
</MultiBackendProvider>

function Component() {
  const users = useBackendService<UserService>('auth', 'users');
  const { data } = users.getUser.useQuery([id]);
}
```

## Ver también {#see-also}

- [Integración de Prism / Netron](../prism/index.md#netron-integration--omnitron-devprismnetron) —
  helpers de reexportación a través de Prism
- [Titan / Netron](../../titan/netron.md) — lado del servidor
- [Arquitectura](../../titan/concepts/architecture.md) — visión
  completa entre capas
