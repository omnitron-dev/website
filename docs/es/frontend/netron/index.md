---
sidebar_position: 1
id: "es/frontend/netron/index"
slug: "/es/docs/frontend/netron"
title: "Descripción general"
description: "Netron RPC en el navegador — netron-browser + netron-react."
locale: "es"
canonicalId: "frontend/netron/index"
canonicalSha256: "579c6809dbf9b4da"
---

# Netron en el navegador {#netron-in-the-browser}

> **Nota sobre Netron en el servidor:** el servidor vive dentro
> del propio Titan en `@omnitron-dev/titan/netron` — incluidos los
> cuatro transportes (HTTP / WebSocket / TCP / Unix). No tienes que
> instalar un paquete independiente para el servidor. Esta sección
> cubre únicamente los clientes **del lado del navegador**.

Dos paquetes cubren el lado del navegador de Netron RPC:

| Paquete | Rol | Framework |
| ------- | --- | --------- |
| [`@omnitron-dev/netron-browser`](./browser.md) | Capa de transporte — HTTP, WebSocket, middleware, autenticación, múltiples backends | **Independiente del framework** — JS vanilla, Vue, Svelte, Solid, Angular, Lit, React, Web Workers, Electron |
| [`@omnitron-dev/netron-react`](./react.md) | Hooks específicos de React, proveedores, caché, herramientas de desarrollo | **Solo React** |

Para aplicaciones React instalas ambos. Para aplicaciones que no usan React, instala
solo `netron-browser`:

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

**`netron-browser` es la base** y funciona en cualquier entorno
JavaScript. **`netron-react` es una capa opcional**
que añade la integración con React: caché, suspense, proveedores, herramientas de desarrollo y
hooks para múltiples backends. Para aplicaciones Vue / Svelte / Solid / Angular / Lit,
envuelve las llamadas de `netron-browser` directamente en las
primitivas de reactividad de tu framework.

## Análisis en profundidad {#deep-dives}

Referencias centradas en temas:

- [Transportes](./transports.md) — elección de un endpoint HTTP o WebSocket, selección en React y comportamiento de reconexión
- [Middleware](./middleware.md) — canalización de tres etapas, middleware integrado, middleware personalizado
- [Almacenamiento en caché](./caching.md) — caché LRU, stale-while-revalidate, invalidación por etiquetas
- [Gestor de autenticación](./auth.md) — rotación de tokens, sincronización entre pestañas, tiempo de espera por inactividad
- [Múltiples backends](./multi-backend.md) — `MultiBackendProvider`, enrutamiento, hooks por backend
- [Manejo de errores](./errors.md) — errores tipados, clasificación de reintentos, disyuntor
- [Pruebas](./testing.md) — TestNetronProvider, patrones de integración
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
      { pattern: 'users.',   backend: 'auth' },
      { pattern: 'objects.', backend: 'media' },
      { pattern: 'events.',  backend: 'streams' },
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

## Véase también {#see-also}

- [Integración con Prism / Netron](../prism/index.md#netron-integration--omnitron-devprismnetron) —
  auxiliares de reexportación a través de Prism
- [Titan / Netron](../../titan/netron.md) — lado del servidor
- [Arquitectura](../../titan/concepts/architecture.md) — panorama completo
  de toda la pila
