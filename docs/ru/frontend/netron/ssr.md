---
sidebar_position: 11
id: "ru/frontend/netron/ssr"
slug: "/ru/docs/frontend/netron/ssr"
title: "Серверный рендеринг (SSR)"
description: "Серверный рендеринг — дегидратация и гидратация, безопасность гидратации."
locale: "ru"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "f460542f8c553049"
---

# Серверный рендеринг (SSR) {#ssr}

netron-react поддерживает серверный рендеринг, сериализуя QueryCache на сервере и выполняя повторную гидратацию на клиенте.

## Паттерн в стиле Next.js / Remix {#pattern--nextjs--remix-style}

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

Серверный метод `dehydrate()` возвращает снимок кэша в виде обычного объекта (синхронно — без `await`). Вызов `client.hydrate(dehydratedState)` заполняет кэш перед начальным рендером, а передача `dehydratedState` в `<NetronProvider>` управляет значением `useHydration().isHydrating` и защищает гидратацию от сбросов области видимости запросов (без этого пропа `useHydration().isHydrating` остаётся `false`).

## Семантика гидратации {#hydration-semantics}

После гидратации:
- Кэшированные запросы с сервера **не** выполняются повторно при монтировании (пока не устареют согласно `staleTime`). `DehydratedState` не включает `QueryRead`, а `hydrate()` инициализирует каждую запись с `lastReadRevision: 0` и `isReadConfirmed: false` — гидратированные SSR-снимки никогда не утверждают подтверждение чтения на стороне клиента.
- Подписки не переносятся — они оформляются заново на стороне клиента.
- Состояние мутаций не дегидратируется (оно локально для каждого запроса).

```tsx
useQuery({
  queryKey: ['users', 'list', { filter: 'active' }],
  queryFn: () => users.list.call({ filter: 'active' }),
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

`useHydration()` возвращает `{ isHydrating, markHydrated }` (`HydrationContextValue`), а не булево значение. Когда клиентскому рендерингу требуется **ветвление** в зависимости от того, завершилась ли гидратация, деструктурируйте `isHydrating`:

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

Это полезно для любого пользовательского интерфейса, который зависит от состояния, доступного только в браузере (localStorage, `window.matchMedia` и т. д.), — рендерите `null` до завершения гидратации, чтобы избежать расхождения между SSR и клиентом.

## Потоковый SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

Для потоковой передачи предпочтительнее оборачивать секции, привязанные к данным, в границы `<Suspense>`; передайте `{ suspense: true }` в `useQuery` для бесшовной интеграции.

## Персональная дегидратация для каждого пользователя {#per-user-dehydration}

Используйте кэш с областью видимости на уровне запроса для аутентифицированных данных. Для вышестоящего сервиса, принимающего учётные данные Bearer, передавайте токен через HTTP-клиент, выполняющий вызов. Храните базовый URL вышестоящего сервиса в доверенной конфигурации сервера.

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

Включайте в страницу только те данные, которые разрешено получать запрашивающему пользователю.

## Исключение запросов из дегидратации {#excluding-queries-from-dehydration}

`dehydrate()` не принимает аргументов — он автоматически дегидратирует только **успешные** обычные запросы. Запросы с ошибками, незавершённые запросы и все записи [`useSensitiveQuery`](./react.md#usesensitivequery) (которые во время SSR возвращают состояние простоя и находятся в приватных пространствах имён кэша) исключаются автоматически, а состояние мутаций локально для запроса. Чтобы исключить из снимка дополнительные обычные записи кэша, удалите их перед дегидратацией:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Особенности размера бандла {#bundle-size-considerations}

Браузер и SSR используют одну и ту же точку входа пакета. Выбор `transport: 'http'` задействует HTTP-путь и позволяет избежать открытия сокета на сервере. Размер бандла зависит от используемых импортов и результата сборки бандлера.

## Ограничения и нюансы {#caveats}

- **Подписки не сохраняются.** На стороне сервера они не инициируются; управление берёт на себя клиент.
- **Оптимистичные мутации**, выполняющиеся в момент дегидратации, теряются — сначала дождитесь их завершения.
- **Чувствительные ко времени данные** (часы, «X минут назад») требуют указания `suppressHydrationWarning` на элементе-обёртке или условного рендеринга через `useHydration`.

## Лучшие практики {#best-practices}

- **Предварительно загружайте данные первого экрана.** Не дегидратируйте всё приложение — выбирайте только те запросы, которые заполняют начальный рендер.
- **Отдельный клиент для каждого пользователя.** Не переиспользуйте серверный клиент между запросами.
- **`staleTime > 0` для дегидратированных запросов.** В противном случае клиент немедленно перезапросит данные, сводя на нет преимущества SSR.
- **`useHydration` для интерфейса, зависящего от браузера.** Переключатель темы, геолокация, флаги функций — ограничивайте их рендеринг до завершения гидратации.

## Антипаттерны {#anti-patterns}

- **Общий дегидратированный кэш для разных пользователей.** Приводит к утечке данных.
- **Потоковый WebSocket на сервере.** WS не работает до гидратации; кэш гидратируется, но живые подписки запускаются на клиенте.
- **`client.hydrate()` без соответствующей предварительной загрузки на сервере.** Кэш пуст, а вы лишь напрасно усложнили код.

## Смотрите также {#see-also}

- [Кэширование](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — семантика SSR для `useQuery`
- [Транспорты](./transports.md) — HTTP для edge-сред выполнения
