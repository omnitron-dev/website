---
sidebar_position: 11
id: "es/frontend/netron/ssr"
slug: "/es/docs/frontend/netron/ssr"
title: "Renderizado del lado del servidor (SSR)"
description: "Renderizado del lado del servidor: deshidratación e hidratación y seguridad en la hidratación."
locale: "es"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "f460542f8c553049"
---

# Renderizado del lado del servidor (SSR) {#ssr}

netron-react admite el renderizado del lado del servidor mediante la serialización de
QueryCache en el servidor y su rehidratación en el cliente.

## Patrón al estilo Next.js / Remix {#pattern--nextjs--remix-style}

```tsx
// server-side route loader:
export async function loader(req) {
  const client = new NetronReactClient({
    url:       process.env.API_URL,
    transport: 'http',
    ssr:       { enabled: true },
  });
  await client.connect();

  // Prefetch everything the page needs via client.invoke():
  await client.prefetchQuery(['users', 'list', { filter: 'active' }], (signal) =>
    client.invoke('users', 'list', [{ filter: 'active' }], { signal }),
  );
  await client.prefetchQuery(['projects', 'getMine'], (signal) =>
    client.invoke('projects', 'getMine', [], { signal }),
  );

  const dehydratedState = client.dehydrate();

  return { dehydratedState };
}

// client-side root:
function App({ dehydratedState }: { dehydratedState: DehydratedState }) {
  const [client] = useState(() => {
    const baseUrl =
      typeof window !== 'undefined'
        ? new URL('/api', window.location.origin).href
        : process.env.API_URL!;
    const c = new NetronReactClient({
      url: baseUrl,
      transport: 'http',
    });
    c.hydrate(dehydratedState);    // populate cache immediately for first render
    return c;
  });

  return (
    <NetronProvider client={client} dehydratedState={dehydratedState}>
      <Outlet />
    </NetronProvider>
  );
}
```

El método `dehydrate()` del servidor devuelve una instantánea en forma de objeto plano
de la caché (de manera síncrona, sin `await`). Llamar a `client.hydrate(dehydratedState)`
rellena la caché antes del renderizado inicial, mientras que pasar `dehydratedState` a
`<NetronProvider>` controla `useHydration().isHydrating` y protege la hidratación
frente a reinicios del ámbito de consultas (sin la propiedad, `useHydration().isHydrating`
permanece en `false`).

## Semántica de hidratación {#hydration-semantics}

Después de la hidratación:
- Las consultas almacenadas en caché desde el servidor **no** se vuelven a obtener al montar el componente
  (hasta que queden obsoletas según `staleTime`). `DehydratedState` omite `QueryRead`
  y `hydrate()` inicializa cada entrada con `lastReadRevision: 0` e
  `isReadConfirmed: false`: las instantáneas SSR hidratadas nunca afirman la confirmación
  de lectura del lado del cliente.
- Las suscripciones no se transfieren: se vuelven a suscribir en el
  lado del cliente.
- El estado de las mutaciones no se deshidrata (es local a la solicitud).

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
no un booleano. Cuando el renderizado del lado del cliente necesita **ramificarse** según si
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

Resulta útil para cualquier interfaz de usuario que dependa de un estado exclusivo del navegador (localStorage,
`window.matchMedia`, etc.): renderiza `null` hasta que se complete la hidratación para
evitar divergencias entre SSR y el cliente.

## SSR en streaming {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

Para streaming, prefiere límites `<Suspense>` alrededor de las secciones vinculadas
a datos; pasa `{ suspense: true }` a `useQuery` y se integrará
de forma limpia.

## Deshidratación por usuario {#per-user-dehydration}

Usa una caché con ámbito por solicitud para los datos autenticados. Para un servicio ascendente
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

Incluye en la página únicamente los datos que el usuario solicitante tenga permiso para recibir.

## Exclusión de consultas de la deshidratación {#excluding-queries-from-dehydration}

`dehydrate()` no recibe argumentos: deshidrata automáticamente
solo las consultas regulares **exitosas**. Las consultas con errores o en curso y todas las
entradas de [`useSensitiveQuery`](./react.md#usesensitivequery) (que devuelven estado inactivo
durante SSR y residen en espacios de nombres de caché privados) se excluyen automáticamente,
y el estado de las mutaciones es local a la solicitud. Para mantener otras entradas ordinarias de caché
fuera de la instantánea, elimínalas antes de deshidratar:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Consideraciones sobre el tamaño del paquete {#bundle-size-considerations}

El navegador y SSR utilizan el mismo punto de entrada del paquete. Seleccionar
`transport: 'http'` ejecuta la ruta HTTP y evita abrir un socket en el servidor.
El tamaño del paquete depende de las importaciones y de la salida del empaquetador.

## Advertencias {#caveats}

- **Las suscripciones no persisten.** En el lado del servidor no se
  inician; el cliente toma el relevo.
- **Las mutaciones optimistas** en curso en el momento de la deshidratación se
  pierden: deja que se completen primero.
- **Los datos sensibles al tiempo** (relojes, «hace X minutos») necesitan
  `suppressHydrationWarning` en el elemento contenedor o un
  renderizado controlado mediante `useHydration`.

## Buenas prácticas {#best-practices}

- **Precarga los datos visibles en la parte superior de la página.** No deshidrates toda la
  aplicación: selecciona las consultas que rellenan el renderizado inicial.
- **Clientes por usuario.** No reutilices un cliente del lado del servidor
  entre solicitudes.
- **`staleTime > 0` para las consultas deshidratadas.** De lo contrario, el
  cliente volverá a obtener los datos inmediatamente, anulando el propósito de SSR.
- **`useHydration` para la interfaz exclusiva del navegador.** Selector de tema, geolocalización,
  banderas de características: protégelos con esta comprobación.

## Antipatrones {#anti-patterns}

- **Compartir una caché deshidratada entre usuarios.** Filtra datos.
- **Usar WebSocket en streaming en el servidor.** WS no funciona
  antes de la hidratación; la caché se rehidrata, pero las suscripciones en vivo
  comienzan en el cliente.
- **`client.hydrate()` sin una precarga equivalente en el servidor.** La
  caché estará vacía; habrás añadido complejidad sin ningún beneficio.

## Véase también {#see-also}

- [Caché](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — semántica SSR de `useQuery`
- [Transportes](./transports.md) — HTTP para entornos de ejecución en el borde
