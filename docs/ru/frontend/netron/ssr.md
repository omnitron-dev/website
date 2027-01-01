---
sidebar_position: 11
id: "ru/frontend/netron/ssr"
slug: "/ru/docs/frontend/netron/ssr"
title: "Серверный рендеринг (SSR)"
description: "Серверный рендеринг (SSR) — дегидратация и гидратация, безопасность гидратации."
locale: "ru"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "3682854134d75f40"
---

# Серверный рендеринг (SSR) {#ssr}

netron-react поддерживает серверный рендеринг за счёт сериализации
QueryCache на сервере и повторной гидратации на клиенте.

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

Серверный метод `dehydrate()` возвращает снимок кэша в виде обычного
объекта (синхронно — без `await`). Клиентский метод `hydrate()`
заполняет свежий кэш клиента данными из этого снимка.

## Семантика гидратации {#hydration-semantics}

После гидратации:
- Кэшированные запросы с сервера **не** выполняются повторно при монтировании
  (пока не устареют согласно `staleTime`). `DehydratedState` не включает `QueryRead`,
  а `hydrate()` инициализирует каждую запись значениями `lastReadRevision: 0` и
  `isReadConfirmed: false` — гидратированные SSR-снимки никогда не заявляют о
  подтверждении чтения на стороне клиента.
- Подписки не переносятся — они переподписываются на стороне клиента.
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

`useHydration()` возвращает `{ isHydrating, markHydrated }` (`HydrationContextValue`),
а не булево значение. Когда клиентскому рендерингу требуется **ветвление** в зависимости
от того, завершилась ли гидратация, деструктурируйте `isHydrating`:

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

Полезно для любого интерфейса, зависящего от состояния, доступного только в браузере
(localStorage, `window.matchMedia` и т. д.) — рендерите `null` до завершения гидратации,
чтобы избежать расхождения между SSR и клиентом.

## Потоковый SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

Для потоковой передачи предпочтительно оборачивать связанные с данными секции
в границы `<Suspense>`; передайте `{ suspense: true }` в `useQuery`, и интеграция
будет работать чисто.

## Дегидратация на уровне пользователя {#per-user-dehydration}

Используйте кэш с областью видимости на один запрос для аутентифицированных данных.
Для вышестоящего сервиса, принимающего учётные данные bearer, передайте токен
HTTP-клиенту, который выполняет вызов. Храните базовый URL вышестоящего сервиса
в доверенной серверной конфигурации.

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

Включайте в страницу только те данные, которые имеет право получать запрашивающий пользователь.

## Исключение запросов из дегидратации {#excluding-queries-from-dehydration}

`dehydrate()` не принимает аргументов — метод автоматически дегидратирует
только **успешно завершённые** обычные запросы. Запросы с ошибкой или находящиеся
в процессе выполнения, а также все записи [`useSensitiveQuery`](./react.md#usesensitivequery)
(которые во время SSR возвращают состояние простоя и живут в приватных пространствах имён кэша)
исключаются автоматически, а состояние мутаций локально для запроса. Чтобы не включать в снимок
дополнительные обычные записи кэша, удалите их перед дегидратацией:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Соображения по размеру бандла {#bundle-size-considerations}

Браузер и SSR используют одну и ту же точку входа пакета. Выбор
`transport: 'http'` запускает HTTP-маршрут и позволяет не открывать сокет на сервере.
Размер бандла зависит от импортов и выходных данных сборщика.

## Оговорки {#caveats}

- **Подписки не сохраняются.** На стороне сервера они не
  инициируются; управление берёт на себя клиент.
- **Оптимистичные мутации**, выполняющиеся в момент дегидратации,
  теряются — сначала дайте им завершиться.
- **Данные, чувствительные ко времени** (часы, «X минут назад»), требуют
  `suppressHydrationWarning` на элементе-обёртке или рендеринга,
  ограниченного через `useHydration`.

## Лучшие практики {#best-practices}

- **Предзагружайте данные первого экрана.** Не дегидратируйте всё
  приложение целиком — выбирайте только те запросы, которые заполняют начальный рендер.
- **Отдельные клиенты для каждого пользователя.** Не переиспользуйте
  серверный клиент между запросами.
- **`staleTime > 0` для дегидратированных запросов.** Иначе
  клиент сразу выполнит повторный запрос, сводя на нет пользу SSR.
- **`useHydration` для браузерного UI.** Переключатель темы, геолокация,
  флаги функций — ограничивайте их рендеринг.

## Антипаттерны {#anti-patterns}

- **Общий дегидратированный кэш между пользователями.** Приводит к утечке данных.
- **Потоковая передача WebSocket на сервере.** WS не работает
  до гидратации; кэш проходит повторную гидратацию, а живые подписки
  запускаются на клиенте.
- **`client.hydrate()` без соответствующей предзагрузки на сервере.** Кэш
  пуст; вы добавили сложность впустую.

## Смотрите также {#see-also}

- [Кэширование](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — семантика SSR для `useQuery`
- [Транспорты](./transports.md) — HTTP для edge-сред выполнения
