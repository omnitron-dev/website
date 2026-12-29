---
sidebar_position: 11
id: "ru/frontend/netron/ssr"
slug: "/ru/docs/frontend/netron/ssr"
title: "Серверный рендеринг (SSR)"
description: "Рендеринг на стороне сервера — дегидратация / гидратация, безопасность гидратации."
locale: "ru"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "05d05fa15bc76ea4"
---

# Серверный рендеринг (SSR) {#ssr}

`netron-react` поддерживает рендеринг на стороне сервера (SSR), сериализуя `QueryCache` на сервере и выполняя повторную гидратацию на клиенте.

## Шаблон — стиль Next.js / Remix {#pattern--nextjs--remix-style}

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

Серверный метод `dehydrate()` возвращает снимок кэша в виде обычного объекта (синхронно — без `await`). Клиентский метод `hydrate()` заполняет кэш нового клиента данными из этого снимка.

## Семантика гидратации {#hydration-semantics}

После гидратации:
- Кэшированные на сервере запросы **не** запрашиваются повторно при монтировании (пока они не устареют согласно `staleTime`).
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

Это полезно для любого интерфейса, который зависит от состояния, доступного только в браузере (`localStorage`, `window.matchMedia` и т. д.) — рендерите `null` до завершения гидратации, чтобы избежать расхождения между SSR и клиентом.

## Потоковый SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

Для потокового рендеринга предпочтительно оборачивать разделы, привязанные к данным, в границы `<Suspense>`; передайте `{ suspense: true }` в `useQuery`, и интеграция будет работать корректно.

## Дегидратация на уровне пользователя {#per-user-dehydration}

Используйте кэш с областью видимости запроса (request-scoped) для аутентифицированных данных. Если вышестоящий сервис принимает bearer-учётные данные, передавайте токен в HTTP-клиент, который выполняет вызов. Храните базовый URL вышестоящего сервиса в доверенной серверной конфигурации.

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

`dehydrate()` не принимает аргументов — он автоматически дегидратирует только **успешные** обычные запросы. Запросы с ошибкой или находящиеся в процессе выполнения, а также все записи [`useSensitiveQuery`](./react.md#usesensitivequery) (которые во время SSR возвращают состояние ожидания и хранятся в приватных пространствах имён кэша) исключаются автоматически, а состояние мутаций остаётся локальным для запроса. Чтобы не включать в снимок дополнительные обычные записи кэша, удалите их перед дегидратацией:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Особенности размера бандла {#bundle-size-considerations}

Браузер и SSR используют одну и ту же точку входа пакета. Выбор `transport: 'http'` задействует HTTP-путь и позволяет избежать открытия сокета на сервере. Размер бандла зависит от используемых импортов и результата работы сборщика.

## Предостережения {#caveats}

- **Подписки не сохраняются.** На стороне сервера они не инициируются; управление берёт на себя клиент.
- **Оптимистичные мутации**, выполняющиеся в момент дегидратации, будут потеряны — дайте им завершиться до неё.
- **Данные, зависящие от времени** (часы, «X минут назад»), требуют добавления `suppressHydrationWarning` на элемент-обёртку или рендеринга с проверкой через `useHydration`.

## Рекомендации {#best-practices}

- **Предзагружайте данные первого экрана.** Не дегидратируйте всё приложение целиком — выбирайте только те запросы, которые заполняют начальный рендер.
- **Отдельные клиенты для каждого пользователя.** Не переиспользуйте серверный клиент между запросами.
- **`staleTime > 0` для дегидратированных запросов.** В противном случае клиент немедленно перезапросит данные, сводя пользу SSR на нет.
- **`useHydration` для браузерного UI.** Переключатель темы, геолокация, флаги функций — закрывайте их проверкой гидратации.

## Антипаттерны {#anti-patterns}

- **Использование общего дегидратированного кэша для разных пользователей.** Это приводит к утечке данных.
- **Потоковая передача WebSocket на сервере.** WS не работает до гидратации; кэш гидратируется, но живые подписки запускаются уже на клиенте.
- **Вызов `client.hydrate()` без соответствующей предзагрузки на сервере.** Кэш остаётся пустым; вы лишь добавили лишнюю сложность без пользы.

## Смотрите также {#see-also}

- [Кэширование](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — семантика SSR для `useQuery`
- [Транспорты](./transports.md) — HTTP для edge-сред выполнения
