---
sidebar_position: 1
id: "es/frontend/overview"
slug: "/es/docs/frontend/overview"
title: "Descripción general del frontend"
description: "Tres paquetes que cubren todo lo del lado del navegador en una aplicación Titan."
locale: "es"
canonicalId: "frontend/overview"
canonicalSha256: "7be3ba5e6bfd9848"
---

# Descripción general del frontend {#frontend-overview}

> El Netron del **lado del servidor** vive dentro del propio Titan
> (`@omnitron-dev/titan/netron`, incluidos los cuatro
> transportes). Esta sección cubre el **lado del navegador**.

Paquetes del lado del navegador:

| Paquete | Rol | Framework | Tamaño |
| ------- | --- | --------- | ------ |
| [`@omnitron-dev/netron-browser`](./netron/browser.md) | Transporte RPC (HTTP + WebSocket), middleware, autenticación, pool multibackend | **Independiente del framework** — JS vanilla, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | ~25 kB gz |
| [`@omnitron-dev/netron-react`](./netron/react.md) | Hooks de React, caché de consultas/mutaciones, guardias de autenticación, devtools | **Solo React** — capa opcional sobre netron-browser | ~15 kB gz |
| [`@omnitron-dev/prism`](./prism/index.md) | Sistema de diseño: componentes de MUI v9, bloques, layouts, formularios, hooks | **Solo React** (MUI v9 es de React) — opcional | Depende de los componentes y peers seleccionados; los módulos no utilizados se descartan |

`netron-browser` funciona en cualquier entorno. Agregue `netron-react` + `prism`
**solo** para aplicaciones React. Para Vue / Svelte / Solid / Angular / Lit,
use `netron-browser` directamente y envuelva las llamadas en las primitivas de
reactividad de su framework.

## Cómo se componen {#how-they-compose}

```mermaid
flowchart LR
  Comp["React component<br/>built with Prism"]
  Hook["netron-react hook<br/>(useQuery / useService)"]
  Client["netron-browser<br/>NetronClient"]
  Wire["HTTP / WebSocket"]
  Server["Titan @Service / @Public"]

  Comp --> Hook --> Client --> Wire --> Server
```

Una pantalla típica:

```tsx
import { DataGridBlock } from '@omnitron-dev/prism/blocks';
import { useService } from '@omnitron-dev/netron-react';

type User = { id: string; email: string; role: string };
interface UserService {
  list(): Promise<User[]>;
}

function UsersPage() {
  const users = useService<UserService>('users');
  const { data, isLoading, error } = users.list.useQuery([]);
  if (error) return <p role="alert">{error.message}</p>;
  return (
    <DataGridBlock<User>
      rows={data ?? []}
      loading={isLoading}
      columns={[
        { field: 'email', headerName: 'Email', flex: 1 },
        { field: 'role', headerName: 'Role' },
      ]}
    />
  );
}
```

Tres paquetes, una pantalla, sin generación de código.

## Tipos de extremo a extremo {#end-to-end-types}

No hay archivo de esquema, no hay paso de generación de código ni sincronización manual. El
compilador de TypeScript es la fuente de verdad:

```typescript
// Shared package — the contract:
export interface UsersService {
  findById(id: string): Promise<User | null>;
}

// Browser — type flows through:
const users = useService<UsersService>('users');
const { data } = users.findById.useQuery([id]);
//      ^? User | null | undefined
```

Un cambio de firma de método en el servidor falla la compilación en
cada llamador en la misma pasada de `tsc`.

## Conectar una aplicación desde cero {#wiring-an-app-from-scratch}

```tsx
import { NetronReactClient, NetronProvider }       from '@omnitron-dev/netron-react';
import { AuthenticationClient, MemoryTokenStorage } from '@omnitron-dev/netron-browser';
import { AuthProvider }                             from '@omnitron-dev/netron-react/auth';
import { PrismProvider, ProviderStack }             from '@omnitron-dev/prism/core';
import { RouterProvider }                           from 'react-router-dom';

const auth = new AuthenticationClient({ storage: new MemoryTokenStorage() });
const client = new NetronReactClient({
  url:       import.meta.env.VITE_API_URL,
  transport: 'http',
  auth:      { client: auth },
});

// signIn calls the project's authentication service and returns an AuthResult.
function App() {
  return (
    <ProviderStack
      providers={[
        [NetronProvider, { client }],
        [AuthProvider, { client: auth, onLogin: signIn }],
        [PrismProvider, { defaultSettings: { mode: 'dark' } }],
      ]}
    >
      <RouterProvider router={router} />
    </ProviderStack>
  );
}
```

El enrutador renderiza la página seleccionada dentro de los proveedores de red, autenticación y tema. `useService` llama a servicios publicados por el backend conectado. La API de autenticación es `login` / `logout`
(de `useAuth()`) con los guardias de ruta `<AuthGuard>` / `<GuestGuard>` /
`<RoleGuard>` / `<PermissionGuard>` — consulte
[netron-react / Autenticación](./netron/auth.md) para conocer la superficie completa.

## Multibackend listo para usar {#multi-backend-out-of-the-box}

¿Se comunica con varios servidores Netron? Cambie `NetronProvider` por
`MultiBackendProvider`:

```tsx
import { createMultiBackendClient }
  from '@omnitron-dev/netron-browser';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:      { path: '/auth',      transport: 'http' },
    media:     { path: '/media',     transport: 'http' },
    analytics: { path: '/analytics', transport: 'http' },
  },
  routing: {
    patterns: [
      { pattern: 'users',   backend: 'auth' },
      { pattern: 'objects', backend: 'media' },
      { pattern: 'reports', backend: 'analytics' },
    ],
  },
});

<MultiBackendProvider client={client}>
  <Outlet />
</MultiBackendProvider>

// In components:
const users = useBackendService<UserService>('auth', 'users');
```

→ [netron-react / Multibackend](./netron/react.md#multi-backend-support).

## Qué está en cada lugar {#what-lives-where}

| Necesita… | Use |
| --------- | --- |
| Tema, colores, tipografía | `@omnitron-dev/prism/theme` |
| Panel de control / autenticación / carcasa de tabla de datos | `@omnitron-dev/prism/blocks` |
| Diseño con barra lateral + barra superior | `@omnitron-dev/prism/layouts` |
| Tarjeta / Tabla / Cajón lateral / Campo de formulario | `@omnitron-dev/prism` o `@omnitron-dev/prism/components` |
| Formularios basados en esquemas | `@omnitron-dev/prism/forms` |
| Estado de interfaz persistido (barra lateral abierta, modo oscuro) | `@omnitron-dev/prism/state` |
| Hooks simples de React (`useArray`, `useFocusTrap`, …) | `@omnitron-dev/prism/hooks` |
| Llamada RPC con seguridad de tipos dentro de un componente | `useService` de `@omnitron-dev/netron-react` |
| Datos en tiempo real mediante WebSocket | `useSubscription` de `@omnitron-dev/netron-react` |
| Flujo de inicio de sesión + guardias de ruta | `@omnitron-dev/netron-react/auth` + `<AuthGuard>` |
| Configuración multibackend | `MultiBackendProvider` de `@omnitron-dev/netron-react` |
| Cliente RPC sin procesar (sin React) | `createClient` de `@omnitron-dev/netron-browser` |
| Sincronización de autenticación entre pestañas | `AuthenticationClient` de `@omnitron-dev/netron-browser` |
| Caché, reintentos, disyuntor | `@omnitron-dev/netron-browser` (interfaz HTTP fluida) / `@omnitron-dev/netron-http-core` |

## Estrategia de empaquetado {#bundle-strategy}

| Etapa | Objetivo del paquete |
| ----- | -------------------- |
| Primer pintado (pantalla de autenticación) | Cargar la pantalla de autenticación y sus proveedores |
| Carcasa autenticada | Agregar el diseño del panel y la navegación compartida después de la autenticación |
| Página por ruta | Carga diferida con `React.lazy()` y medición de los fragmentos de ruta emitidos |
| Gráficos / editor / mapas | Cargar motores y estilos junto con las rutas que los usan |

Las importaciones con nombre desde la raíz y `@omnitron-dev/prism/components` descartan
los módulos no utilizados. También están disponibles subrutas públicas como `components/card`, `components/chart`,
`components/map`, `components/editor` y `components/emoji-picker`
para composición explícita y carga diferida. Solo las exportaciones declaradas son
públicas; no existe un mapeo comodín desde cada directorio de código fuente.

Importe la entrada CSS documentada de cada componente cuando sea necesario. El CSS permanece en la
salida de producción. La verificación del archivo del paquete comprueba que un consumidor simple de `Card`
no retenga motores opcionales y que se conserven las dependencias seleccionadas de calendario, mapas y
hojas de estilo. No establece una promesa de tamaño para toda la aplicación:
mida las solicitudes iniciales, los fragmentos de ruta y las dependencias peer compartidas en la
compilación de producción real.

## Referencia en producción {#production-reference}

La Consola de Omnitron (`apps/omnitron/webapp/`) está construida por completo
con estos tres paquetes. ~20 páginas, multibackend, RBAC completo,
suscripciones en tiempo real, devtools — consulte
[Console](../omnitron/console.md) para ver el mapa de rutas.

## Seguir leyendo {#read-on}

- [Prism](./prism/index.md) — sistema de diseño en profundidad
- [netron-browser](./netron/browser.md) — el cliente de transporte
- [netron-react](./netron/react.md) — hooks de React
