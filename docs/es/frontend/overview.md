---
sidebar_position: 1
id: "es/frontend/overview"
slug: "/es/docs/frontend/overview"
title: "Resumen del frontend"
description: "Tres paquetes que cubren todo el lado del navegador en una aplicación Titan."
locale: "es"
canonicalId: "frontend/overview"
canonicalSha256: "f49bd8d3d3386e72"
---

# Resumen del frontend {#frontend-overview}

> El Netron del **lado del servidor** reside dentro del propio Titan
> (`@omnitron-dev/titan/netron`, incluidos los cuatro
> transportes). Esta sección cubre el **lado del navegador**.

Paquetes del lado del navegador:

| Paquete | Función | Framework | Tamaño |
| ------- | ------- | --------- | ------ |
| [`@omnitron-dev/netron-browser`](./netron/browser.md) | Transporte RPC (HTTP + WebSocket), middleware, autenticación, pool multibackend | **Agnóstico del framework** — JS puro, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | ~25 kB gz |
| [`@omnitron-dev/netron-react`](./netron/react.md) | Hooks de React, caché de consultas/mutaciones, guardias de autenticación, herramientas de desarrollo | **Solo React** — capa opcional sobre netron-browser | ~15 kB gz |
| [`@omnitron-dev/prism`](./prism/index.md) | Sistema de diseño: componentes MUI v9, bloques, diseños, formularios, hooks | **Solo React** (MUI v9 es de React) — opcional | Depende de los componentes seleccionados y de las dependencias peer; los módulos no utilizados se descartan |

`netron-browser` funciona en cualquier entorno. Agrega `netron-react` + `prism`
**únicamente** en aplicaciones React. Para Vue / Svelte / Solid / Angular / Lit,
usa `netron-browser` directamente y envuelve las llamadas con las primitivas de
reactividad de tu framework.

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

No hay archivo de esquema, ni paso de generación de código, ni sincronización manual. El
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

Un cambio en la firma de un método en el servidor provoca que la compilación falle en
cada punto de llamada dentro de la misma ejecución de `tsc`.

## Conectar una aplicación desde cero {#wiring-an-app-from-scratch}

```tsx
import { NetronReactClient, NetronProvider }   from '@omnitron-dev/netron-react';
import { AuthProvider }                        from '@omnitron-dev/netron-react/auth';
import { PrismProvider, ProviderStack }        from '@omnitron-dev/prism/core';
import { RouterProvider }                      from 'react-router-dom';

const client = new NetronReactClient({
  url:       import.meta.env.VITE_API_URL,
  transport: 'http',
});

// signIn calls the project's authentication service and returns an AuthResult.
function App() {
  return (
    <ProviderStack
      providers={[
        [NetronProvider, { client }],
        [AuthProvider, { config: { storage: 'memory' }, onLogin: signIn }],
        [PrismProvider, { defaultSettings: { mode: 'dark' } }],
      ]}
    >
      <RouterProvider router={router} />
    </ProviderStack>
  );
}
```

El enrutador renderiza la página seleccionada dentro de los proveedores de red, autenticación y tema. `useService` invoca servicios publicados por el backend conectado. La API de autenticación es `login` / `logout`
(de `useAuth()`) con guardias de ruta `<AuthGuard>` / `<GuestGuard>` /
`<RoleGuard>` / `<PermissionGuard>`; consulta
[netron-react / Autenticación](./netron/auth.md) para ver la superficie completa.

## Multibackend listo para usar {#multi-backend-out-of-the-box}

¿Necesitas comunicarte con varios servidores Netron? Reemplaza `NetronProvider` por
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
      { pattern: 'users.',   backend: 'auth' },
      { pattern: 'objects.', backend: 'media' },
      { pattern: 'reports.', backend: 'analytics' },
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

## Qué se encuentra en cada paquete {#what-lives-where}

| Qué necesitas… | Usa |
| -------------- | --- |
| Tema, colores, tipografía | `@omnitron-dev/prism/theme` |
| Estructura base de panel / autenticación / tabla de datos | `@omnitron-dev/prism/blocks` |
| Diseño con barra lateral y barra superior | `@omnitron-dev/prism/layouts` |
| Card / Table / Drawer / Campo de formulario | `@omnitron-dev/prism` o `@omnitron-dev/prism/components` |
| Formularios basados en esquemas | `@omnitron-dev/prism/forms` |
| Estado de interfaz persistente (barra lateral abierta, modo oscuro) | `@omnitron-dev/prism/state` |
| Hooks simples de React (`useArray`, `useFocusTrap`, …) | `@omnitron-dev/prism/hooks` |
| Llamada RPC con seguridad de tipos dentro de un componente | `useService` de `@omnitron-dev/netron-react` |
| Datos en tiempo real por WebSocket | `useSubscription` de `@omnitron-dev/netron-react` |
| Flujo de inicio de sesión + guardias de ruta | `@omnitron-dev/netron-react/auth` + `<AuthGuard>` |
| Configuración multibackend | `MultiBackendProvider` de `@omnitron-dev/netron-react` |
| Cliente RPC directo (sin React) | `createClient` de `@omnitron-dev/netron-browser` |
| Sincronización de autenticación entre pestañas | `AuthenticationClient` de `@omnitron-dev/netron-browser` |
| Caché, reintentos, disyuntor | `@omnitron-dev/netron-browser/middleware` |

## Estrategia de empaquetado {#bundle-strategy}

| Etapa | Objetivo del paquete |
| ----- | -------------------- |
| Primer renderizado (pantalla de autenticación) | Cargar la pantalla de autenticación y sus proveedores |
| Estructura autenticada | Agregar el diseño del panel y la navegación compartida tras autenticar |
| Página por ruta | Carga diferida con `React.lazy()` y medición de los fragmentos emitidos por ruta |
| Gráficos / editor / mapas | Cargar motores y estilos junto con las rutas que los utilizan |

Las importaciones con nombre desde la raíz y desde `@omnitron-dev/prism/components` descartan los módulos
no utilizados. Las subrutas públicas como `components/card`, `components/chart`,
`components/map`, `components/editor` y `components/emoji-picker` también están
disponibles para composición explícita y carga diferida. Solo las exportaciones declaradas son
públicas; no existe un mapeo con comodín desde cada directorio fuente.

Importa la entrada CSS documentada de cada componente cuando sea necesario. El CSS permanece en la
salida de producción. La comprobación del archivo del paquete verifica que un consumidor simple de `Card`
no retenga motores opcionales y que las dependencias seleccionadas de calendario, mapas y
hojas de estilo se conserven. Esto no establece una garantía de tamaño para toda la aplicación:
mide las solicitudes iniciales, los fragmentos de ruta y las dependencias peer compartidas en la
compilación de producción real.

## Referencia en producción {#production-reference}

La consola de Omnitron (`apps/omnitron/webapp/`) está construida íntegramente
con estos tres paquetes. ~20 páginas, multibackend, RBAC completo,
suscripciones en tiempo real, herramientas de desarrollo — consulta
[Consola](../omnitron/console.md) para ver el mapa de rutas.

## Lecturas adicionales {#read-on}

- [Prism](./prism/index.md) — el sistema de diseño en profundidad
- [netron-browser](./netron/browser.md) — el cliente de transporte
- [netron-react](./netron/react.md) — hooks de React
