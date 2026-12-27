---
sidebar_position: 11
id: "es/frontend/netron/ssr"
slug: "/es/docs/frontend/netron/ssr"
title: "Renderizado del lado del servidor (SSR)"
description: "Renderizado del lado del servidor — dehydrate / hydrate y seguridad de hidratación."
locale: "es"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "01184e44694e36b9"
---

# Renderizado del lado del servidor (SSR) {#ssr}

netron-react admite el renderizado del lado del servidor mediante la serialización de
QueryCache en el servidor y su rehidratación en el cliente.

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

El método `dehydrate()` del servidor devuelve una instantánea en objeto plano de
la caché (de forma síncrona — sin `await`). El método `hydrate()` del cliente
rellena la caché del cliente nuevo a partir de esa instantánea.

## Semántica de hidratación {#hydration-semantics}

Después de la hidratación:
- Las consultas en caché procedentes del servidor **no** se vuelven a obtener al montar
  (hasta que queden obsoletas según `staleTime`).
- Las suscripciones no se transfieren — se vuelven a suscribir en el
  lado del cliente.
- El estado de las mutaciones no se deshidrata (es local a cada petición).

```tsx
useQuery(['users','list', { filter: 'active' }], {
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

Cuando el renderizado en el cliente necesita **ramificarse** según si
la hidratación se ha completado:

```tsx
import { useHydration } from '@omnitron-dev/netron-react';

function ColorMode() {
  const isHydrated = useHydration();

  // Avoid a hydration mismatch by deferring browser-only state entirely.
  // Reading it above this line would run it on the server too, where
  // `window` does not exist.
  if (!isHydrated) return null;

  const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  return <Icon name={dark ? 'sun' : 'moon'} />;
}
```

Resulta útil para cualquier interfaz que dependa de estado exclusivo del navegador (localStorage,
`window.matchMedia`, etc.) — renderice `null` hasta que esté hidratada para
evitar divergencias entre SSR y cliente.

## SSR con streaming {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

Para el streaming, prefiera límites `<Suspense>` alrededor de las secciones vinculadas
a datos; pase `{ suspense: true }` a `useQuery` y se
integrará limpiamente.

## Deshidratación por usuario {#per-user-dehydration}

Use una caché con ámbito de petición para datos autenticados. Para un servicio ascendente
que acepte credenciales bearer, coloque el token en el cliente HTTP que realiza
la llamada. Mantenga la URL base ascendente en una configuración de servidor de confianza.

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

Incluya en la página únicamente los datos que el usuario solicitante pueda recibir.

## Exclusión de consultas de la deshidratación {#excluding-queries-from-dehydration}

`dehydrate()` no recibe argumentos — deshidrata automáticamente
solo las consultas **exitosas**. Las consultas con error o en curso se
omiten para que el cliente las reintente desde cero, y el estado de las mutaciones es
local a la petición. Para mantener las entradas sensibles fuera de la instantánea,
elimínelas de la caché antes de deshidratar:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Consideraciones sobre el tamaño del bundle {#bundle-size-considerations}

El navegador y el SSR utilizan el mismo punto de entrada del paquete. Seleccionar
`transport: 'http'` ejecuta la ruta HTTP y evita abrir un socket en el servidor.
El tamaño del bundle depende de las importaciones y de la salida del empaquetador.

## Advertencias {#caveats}

- **Las suscripciones no persisten.** En el lado del servidor no se
  inician; el cliente toma el relevo.
- **Las mutaciones optimistas** en curso en el momento de la deshidratación se
  pierden — deje que se completen primero.
- **Los datos dependientes del tiempo** (relojes, «hace X minutos») necesitan
  `suppressHydrationWarning` en el elemento contenedor o un
  renderizado controlado por `useHydration`.

## Buenas prácticas {#best-practices}

- **Precargue los datos visibles sin desplazamiento.** No deshidrate toda la
  aplicación — elija las consultas que completan el renderizado inicial.
- **Clientes por usuario.** No reutilice un cliente del lado del servidor
  entre peticiones.
- **`staleTime > 0` para consultas deshidratadas.** De lo contrario, el
  cliente vuelve a obtener los datos de inmediato, anulando el propósito del SSR.
- **`useHydration` para interfaz exclusiva del navegador.** Selector de tema, geolocalización,
  banderas de funcionalidades — contrólelos con él.

## Antipatrones {#anti-patterns}

- **Compartir una caché deshidratada entre usuarios.** Filtra datos.
- **Transmitir WebSocket en el servidor.** WS no funciona
  antes de la hidratación; la caché se rehidrata, pero las suscripciones en vivo
  comienzan en el cliente.
- **`client.hydrate()` sin una precarga correspondiente en el servidor.** La
  caché queda vacía; ha añadido complejidad sin beneficio alguno.

## Véase también {#see-also}

- [Caché](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — semántica de SSR de `useQuery`
- [Transportes](./transports.md) — HTTP para entornos edge
