---
sidebar_position: 11
id: "es/frontend/netron/ssr"
slug: "/es/docs/frontend/netron/ssr"
title: "Renderizado en el servidor (SSR)"
description: "Renderizado en el servidor: dehydrate / hydrate y seguridad en la hidratación."
locale: "es"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "5b6dee634960657b"
---

# Renderizado en el servidor (SSR) {#ssr}

netron-react admite el renderizado en el servidor serializando el
QueryCache en el servidor y rehidratándolo en el cliente.

## Patrón — estilo Next.js / Remix {#pattern--nextjs--remix-style}

```tsx
// server-side route loader:
export async function loader(req) {
  const client = new NetronReactClient({
    url:       process.env.API_URL,
    transport: 'http',
    ssr:       { enabled: true },
  });
  await client.connect();

  // Prefetch everything the page needs:
  const users    = client.service<UserService>('users');
  const projects = client.service<ProjectService>('projects');
  await client.prefetchQuery(['users', 'list', { filter: 'active' }], () => users.list.call({ filter: 'active' }));
  await client.prefetchQuery(['projects', 'getMine'], () => projects.getMine.call());

  const dehydratedState = client.dehydrate();

  return { dehydratedState };
}

// client-side root:
function App({ dehydratedState }: { dehydratedState: DehydratedState }) {
  const [client] = useState(() => {
    const c = new NetronReactClient({
      url: new URL('/api', window.location.origin).href,
      transport: 'http',
    });
    c.hydrate(dehydratedState);    // populate cache from server
    return c;
  });

  return (
    <NetronProvider client={client}>
      <Outlet />
    </NetronProvider>
  );
}
```

El método `dehydrate()` del servidor devuelve una instantánea de objeto plano
de la caché (de forma síncrona, sin `await`). El método `hydrate()` del cliente
rellena la caché del nuevo cliente a partir de esa instantánea.

## Semántica de la hidratación {#hydration-semantics}

Después de la hidratación:
- Las consultas en caché provenientes del servidor **no** se vuelven a obtener al montar el componente
  (hasta que queden obsoletas según `staleTime`).
- Las suscripciones no se transfieren; se vuelven a suscribir en el
  lado del cliente.
- El estado de las mutaciones no se deshidrata (es local a la petición).

```tsx
useQuery({
  queryKey: ['users', 'list', { filter: 'active' }],
  queryFn: () => users.list.call({ filter: 'active' }),
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

`useHydration()` devuelve `{ isHydrating, markHydrated }` (`HydrationContextValue`),
no un booleano. Cuando el renderizado en el cliente necesita **ramificarse** según si
la hidratación se ha completado, desestructura `isHydrating`:

```tsx
import { useHydration } from '@omnitron-dev/netron-react';

function ColorMode() {
  const { isHydrating } = useHydration();

  // Avoid a hydration mismatch by deferring browser-only state while hydrating
  // (or on the server, where `window` does not exist).
  if (isHydrating || typeof window === 'undefined') return null;

  const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  return <span>{dark ? 'dark' : 'light'}</span>;
}
```

Es útil para cualquier interfaz de usuario que dependa de estado exclusivo del navegador (localStorage,
`window.matchMedia`, etc.): renderiza `null` hasta que esté hidratado para
evitar divergencias entre SSR y el cliente.

## SSR en streaming {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

Para el streaming, es preferible colocar límites `<Suspense>` alrededor de las secciones
vinculadas a datos; pasa `{ suspense: true }` a `useQuery` y se integrará
sin problemas.

## Deshidratación por usuario {#per-user-dehydration}

Usa una caché con ámbito de petición para datos autenticados. Para un servicio ascendente
que acepte credenciales bearer, coloca el token en el cliente HTTP que realiza
la llamada. Mantén la URL base del servicio ascendente en una configuración de servidor de confianza.

```typescript
import { HttpClient } from '@omnitron-dev/netron-browser';
import { NetronReactClient } from '@omnitron-dev/netron-react';

async function prefetchWorkspace(apiUrl: string, accessToken: string) {
  const rpc = new HttpClient({
    url: apiUrl,
    redirect: 'error',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const client = new NetronReactClient({ url: apiUrl, transport: 'http' });
  await rpc.connect();
  try {
    await client.prefetchQuery(['workspace', 'current'], () =>
      rpc.invoke('Workspace', 'current', []),
    );
    return client.dehydrate();
  } finally {
    await rpc.disconnect();
  }
}
```

Incluye en la página únicamente los datos que el usuario que realiza la petición pueda recibir.

## Exclusión de consultas de la deshidratación {#excluding-queries-from-dehydration}

`dehydrate()` no recibe argumentos: deshidrata automáticamente
solo las consultas **exitosas**. Las consultas con errores o en curso se
omiten para que el cliente las reintente desde cero, y el estado de las mutaciones es
local a la petición. Para dejar entradas confidenciales fuera de la instantánea,
elimínalas de la caché antes de deshidratar:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Consideraciones sobre el tamaño del paquete {#bundle-size-considerations}

El navegador y el SSR usan el mismo punto de entrada del paquete. Seleccionar
`transport: 'http'` ejecuta la ruta HTTP y evita abrir un socket en el servidor.
El tamaño del paquete depende de las importaciones y de la salida del empaquetador.

## Advertencias {#caveats}

- **Las suscripciones no persisten.** En el lado del servidor no se
  inician; el cliente toma el control.
- **Las mutaciones optimistas** en curso en el momento de la deshidratación se
  pierden: deja que se completen primero.
- **Los datos sensibles al tiempo** (relojes, «hace X minutos») necesitan
  `suppressHydrationWarning` en el elemento contenedor o
  renderizado condicionado por `useHydration`.

## Buenas prácticas {#best-practices}

- **Precarga los datos visibles sin desplazamiento.** No deshidrates toda la
  aplicación: elige las consultas que completan el renderizado inicial.
- **Clientes por usuario.** No reutilices un cliente del lado del servidor
  entre peticiones.
- **`staleTime > 0` para consultas deshidratadas.** De lo contrario, el
  cliente vuelve a obtener los datos de inmediato, anulando el propósito del SSR.
- **`useHydration` para interfaz de usuario exclusiva del navegador.** Selector de tema, geolocalización,
  indicadores de funcionalidades: protégelos con esta comprobación.

## Antipatrones {#anti-patterns}

- **Compartir una caché deshidratada entre usuarios.** Filtra datos.
- **Transmitir WebSocket en el servidor.** WS no funciona
  antes de la hidratación; la caché se rehidrata, pero las suscripciones en vivo
  comienzan en el cliente.
- **`client.hydrate()` sin una precarga correspondiente en el servidor.** La
  caché queda vacía; has añadido complejidad sin motivo.

## Véase también {#see-also}

- [Almacenamiento en caché](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — Semántica de `useQuery` en SSR
- [Transportes](./transports.md) — HTTP para entornos de ejecución en el edge
