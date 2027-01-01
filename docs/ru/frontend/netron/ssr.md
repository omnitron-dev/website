---
sidebar_position: 11
id: "ru/frontend/netron/ssr"
slug: "/ru/docs/frontend/netron/ssr"
title: "Серверный рендеринг (SSR)"
description: "Серверный рендеринг — дегидратация и гидратация, безопасность гидратации."
locale: "ru"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "d39da7ff6cfb0f07"
---

# Серверный рендеринг (SSR) {#ssr}

netron-react поддерживает серверный рендеринг путём сериализации QueryCache на сервере и повторной гидратации на клиенте.

## Паттерн — в стиле Next.js / Remix {#pattern--nextjs--remix-style}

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

Серверный метод `dehydrate()` возвращает снимок кеша в виде обычного объекта (синхронно — без `await`). Клиентский метод `hydrate()` заполняет свежий кеш клиента из этого снимка.

## Семантика гидратации {#hydration-semantics}

После гидратации:
- Кешированные с сервера запросы **не** перезапрашиваются при монтировании (пока не устареют согласно `staleTime`). `DehydratedState` опускает `QueryRead`, а `hydrate()` инициализирует каждую запись с `lastReadRevision: 0` и `isReadConfirmed: false` — гидратированные снимки SSR никогда не заявляют о подтверждении чтения на стороне клиента.
- Подписки не переносятся — они оформляются заново на стороне клиента.
- Состояние мутаций не дегидратируется (оно локально для конкретного запроса).

```tsx
useQuery({
  queryKey: ['users', 'list', { filter: 'active' }],
  queryFn: () => users.list.call({ filter: 'active' }),
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

`useHydration()` возвращает `{ isHydrating, markHydrated }` (`HydrationContextValue`), а не булево значение. Когда клиентскому рендерингу нужно **ветвиться** в зависимости от того, завершилась ли гидратация, деструктурируйте `isHydrating`:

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

Полезно для любого интерфейса, который зависит от состояния, доступного только в браузере (localStorage, `window.matchMedia` и т. д.) — рендерите `null` до завершения гидратации, чтобы избежать расхождений между SSR и клиентом.

## Потоковый SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

Для потокового рендеринга используйте границы `<Suspense>` вокруг секций, связанных с данными; передайте `{ suspense: true }` в `useQuery`, и интеграция пройдёт гладко.

## Дегидратация для каждого пользователя {#per-user-dehydration}

Используйте кеш, ограниченный областью видимости запроса, для аутентифицированных данных. Для вышестоящего сервиса, принимающего учётные данные bearer, передавайте токен в HTTP-клиент, выполняющий вызов. Храните базовый URL вышестоящего сервиса в доверенной конфигурации сервера.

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

Включайте в страницу только те данные, которые запрашивающий пользователь имеет право получать.

## Исключение запросов из дегидратации {#excluding-queries-from-dehydration}

`dehydrate()` не принимает аргументов — он автоматически дегидратирует только **успешные** обычные запросы. Запросы с ошибками, выполняющиеся в данный момент запросы и все записи [`useSensitiveQuery`](./react.md#usesensitivequery) (которые возвращают состояние простоя во время SSR и находятся в приватных пространствах имён кеша) исключаются автоматически, а состояние мутаций локально для запроса. Чтобы исключить из снимка дополнительные обычные записи кеша, удалите их перед дегидратацией:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Особенности размера бандла {#bundle-size-considerations}

Браузер и SSR используют одну и ту же точку входа пакета. Выбор `transport: 'http'` задействует HTTP-путь и позволяет избежать открытия сокета на сервере. Размер бандла зависит от используемых импортов и результата сборки бандлера.

## Оговорки {#caveats}

- **Подписки не сохраняются.** На стороне сервера они не инициируются; управление берёт на себя клиент.
- **Оптимистичные мутации**, выполняющиеся в момент дегидратации, теряются — сначала дайте им завершиться.
- **Данные, зависящие от времени** (часы, «X минут назад»), требуют указания `suppressHydrationWarning` на элементе-обёртке или рендеринга, ограниченного с помощью `useHydration`.

## Рекомендации {#best-practices}

- **Предварительно загружайте данные первого экрана.** Не дегидратируйте всё приложение целиком — выбирайте только те запросы, которые заполняют первоначальный рендер.
- **Отдельный клиент для каждого пользователя.** Не переиспользуйте серверный клиент между запросами.
- **`staleTime > 0` для дегидратированных запросов.** Иначе клиент немедленно выполнит повторный запрос, сводя на нет преимущества SSR.
- **`useHydration` для интерфейса, работающего только в браузере.** Переключатель темы, геолокация, фича-флаги — ограничивайте их отрисовку до завершения гидратации.

## Антипаттерны {#anti-patterns}

- **Общий дегидратированный кеш между пользователями.** Приводит к утечке данных.
- **Потоковый WebSocket на сервере.** WS не работает до гидратации; кеш гидратируется повторно, но живые подписки запускаются только на клиенте.
- **`client.hydrate()` без соответствующей серверной предзагрузки.** Кеш оказывается пустым; вы усложнили код впустую.

## См. также {#see-also}

- [Кеширование](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — семантика SSR для `useQuery`
- [Транспорты](./transports.md) — HTTP для edge-сред выполнения
