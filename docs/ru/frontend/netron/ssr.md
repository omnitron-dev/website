---
sidebar_position: 11
id: "ru/frontend/netron/ssr"
slug: "/ru/docs/frontend/netron/ssr"
title: "Серверный рендеринг (SSR)"
description: "Серверный рендеринг — дегидратация и гидратация, безопасность гидратации."
locale: "ru"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "5b6dee634960657b"
---

# Серверный рендеринг (SSR) {#ssr}

netron-react поддерживает серверный рендеринг (SSR) за счёт сериализации QueryCache на сервере и повторной гидратации на клиенте.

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

Серверный метод `dehydrate()` возвращает снимок кэша в виде обычного объекта (синхронно — без `await`). Клиентский метод `hydrate()` заполняет кэш нового клиента данными из этого снимка.

## Семантика гидратации {#hydration-semantics}

После гидратации:
- Кэшированные запросы с сервера **не** перезапрашиваются при монтировании (пока не устареют согласно `staleTime`).
- Подписки не переносятся — они переподписываются на стороне клиента.
- Состояние мутаций не дегидратируется (оно локально для запроса).

```tsx
useQuery({
  queryKey: ['users', 'list', { filter: 'active' }],
  queryFn: () => users.list.call({ filter: 'active' }),
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

`useHydration()` возвращает `{ isHydrating, markHydrated }` (`HydrationContextValue`), а не булево значение. Когда клиентскому рендерингу нужно **ветвиться** в зависимости от того, завершена ли гидратация, деструктурируйте `isHydrating`:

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

Это полезно для любого интерфейса, зависящего от состояния, доступного только в браузере (localStorage, `window.matchMedia` и т. п.) — возвращайте `null` до завершения гидратации, чтобы избежать расхождения между SSR и клиентом.

## Потоковый SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

Для потоковой передачи используйте границы `<Suspense>` вокруг секций, привязанных к данным; передайте `{ suspense: true }` в `useQuery`, и интеграция сработает корректно.

## Дегидратация на уровне пользователя {#per-user-dehydration}

Используйте кэш с областью видимости на один запрос для аутентифицированных данных. Для вышестоящего сервиса, принимающего учётные данные bearer, передавайте токен в HTTP-клиент, выполняющий вызов. Храните базовый URL вышестоящего сервиса в доверенной конфигурации сервера.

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

`dehydrate()` не принимает аргументов — он автоматически дегидратирует только **успешные** запросы. Запросы с ошибкой или выполняющиеся в данный момент пропускаются, чтобы клиент выполнил их заново, а состояние мутаций остаётся локальным для запроса. Чтобы не включать чувствительные записи в снимок, удалите их из кэша перед дегидратацией:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Соображения о размере бандла {#bundle-size-considerations}

Браузер и SSR используют одну и ту же точку входа пакета. Выбор `transport: 'http'` задействует HTTP-путь и позволяет избежать открытия сокета на сервере. Размер бандла зависит от импортов и результата работы сборщика.

## Ограничения и нюансы {#caveats}

- **Подписки не сохраняются.** На стороне сервера они не инициируются; управление берёт на себя клиент.
- **Оптимистичные мутации**, выполняющиеся в момент дегидратации, теряются — сначала дождитесь их завершения.
- **Данные, чувствительные ко времени** (часы, «X минут назад»), требуют атрибута `suppressHydrationWarning` на элементе-обёртке или рендеринга, ограниченного через `useHydration`.

## Лучшие практики {#best-practices}

- **Предзагружайте данные первого экрана.** Не дегидратируйте всё приложение — выбирайте запросы, необходимые для начального рендеринга.
- **Отдельные клиенты для каждого пользователя.** Не переиспользуйте серверный клиент между запросами.
- **`staleTime > 0` для дегидратированных запросов.** Иначе клиент выполнит повторный запрос немедленно, сводя пользу SSR на нет.
- **`useHydration` для браузерного UI.** Переключатель темы, геолокация, фича-флаги — ограничивайте их через этот хук.

## Антипаттерны {#anti-patterns}

- **Общий дегидратированный кэш для разных пользователей.** Приводит к утечке данных.
- **Потоковая передача WebSocket на сервере.** WS не работает до гидратации; кэш регидратируется, но живые подписки запускаются уже на клиенте.
- **`client.hydrate()` без соответствующей предзагрузки на сервере.** Кэш пуст; вы только добавили лишнюю сложность.

## Смотрите также {#see-also}

- [Кэширование](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — семантика `useQuery` при SSR
- [Транспорты](./transports.md) — HTTP для edge-сред выполнения
