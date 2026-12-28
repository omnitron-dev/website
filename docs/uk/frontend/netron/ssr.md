---
sidebar_position: 11
id: "uk/frontend/netron/ssr"
slug: "/uk/docs/frontend/netron/ssr"
title: "Серверний рендеринг (SSR)"
description: "Рендеринг на боці сервера — dehydrate / hydrate та безпека гідратації."
locale: "uk"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "5b6dee634960657b"
---

# Серверний рендеринг (SSR) {#ssr}

netron-react підтримує серверний рендеринг, серіалізуючи QueryCache на сервері та повторно гідратуючи його на клієнті.

## Патерн у стилі Next.js / Remix {#pattern--nextjs--remix-style}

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

Серверний метод `dehydrate()` повертає знімок кешу у вигляді звичайного об'єкта (синхронно — без `await`). Клієнтський метод `hydrate()` заповнює кеш щойно створеного клієнта даними з цього знімка.

## Семантика гідратації {#hydration-semantics}

Після гідратації:
- Кешовані на сервері запити **не** виконуються повторно під час монтування (доки не застаріють згідно зі `staleTime`).
- Підписки не переносяться — вони створюються заново на боці клієнта.
- Стан мутацій не дегідратується (він локальний для конкретного запиту).

```tsx
useQuery({
  queryKey: ['users', 'list', { filter: 'active' }],
  queryFn: () => users.list.call({ filter: 'active' }),
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

`useHydration()` повертає `{ isHydrating, markHydrated }` (`HydrationContextValue`), а не булеве значення. Коли рендеринг на боці клієнта має **розгалужуватися** залежно від того, чи завершилася гідратація, деструктуруйте `isHydrating`:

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

Це корисно для будь-якого інтерфейсу, що залежить від стану, доступного лише в браузері (localStorage, `window.matchMedia` тощо) — рендерьте `null` до завершення гідратації, щоб уникнути розбіжностей між SSR і клієнтом.

## Потоковий SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

Для потокового рендерингу надавайте перевагу межам `<Suspense>` навколо секцій, прив'язаних до даних; передайте `{ suspense: true }` до `useQuery`, і він інтегрується безшовно.

## Дегідратація для кожного користувача {#per-user-dehydration}

Використовуйте кеш з областю видимості одного запиту для автентифікованих даних. Для висхідного (upstream) сервісу, що приймає облікові дані Bearer, передайте токен до HTTP-клієнта, який виконує виклик. Зберігайте базовий URL висхідного сервісу в довіреній серверній конфігурації.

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

Включайте на сторінку лише ті дані, які має право отримувати користувач, що зробив запит.

## Виключення запитів із дегідратації {#excluding-queries-from-dehydration}

`dehydrate()` не приймає аргументів — він автоматично дегідратує лише **успішні** запити. Запити з помилками або ті, що ще виконуються, пропускаються, щоб клієнт повторив їх заново, а стан мутацій залишається локальним для запиту. Щоб чутливі записи не потрапили до знімка, видаліть їх із кешу перед дегідратацією:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Розмір бандла {#bundle-size-considerations}

Браузер і SSR використовують одну й ту саму точку входу пакета. Вибір `transport: 'http'` задіює HTTP-шлях і запобігає відкриттю сокета на сервері. Розмір бандла залежить від імпортів і результату роботи збирача.

## Застереження {#caveats}

- **Підписки не зберігаються.** На боці сервера вони не ініціюються; їх бере на себе клієнт.
- **Оптимістичні мутації**, що виконуються на момент дегідратації, втрачаються — спочатку дайте їм завершитися.
- **Дані, чутливі до часу** (годинники, «X хвилин тому»), потребують `suppressHydrationWarning` на елементі-обгортці або рендерингу, обмеженого через `useHydration`.

## Найкращі практики {#best-practices}

- **Попередньо завантажуйте дані першого екрана.** Не дегідратуйте весь застосунок — обирайте запити, які заповнюють початковий рендер.
- **Окремі клієнти для кожного користувача.** Не використовуйте серверний клієнт повторно між запитами.
- **`staleTime > 0` для дегідратованих запитів.** Інакше клієнт одразу виконає повторне отримання даних, що зведе нанівець користь від SSR.
- **`useHydration` для інтерфейсу, доступного лише в браузері.** Перемикач теми, геолокація, фіче-флаги — обмежуйте їхній рендеринг.

## Антипатерни {#anti-patterns}

- **Спільне використання дегідратованого кешу між користувачами.** Це призводить до витоку даних.
- **Потоковий WebSocket на сервері.** WS не працює до гідратації; кеш повторно гідратується, але живі підписки запускаються на клієнті.
- **`client.hydrate()` без відповідного серверного попереднього завантаження.** Кеш порожній; ви лише даремно ускладнили код.

## Див. також {#see-also}

- [Кешування](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — семантика `useQuery` для SSR
- [Транспорти](./transports.md) — HTTP для edge-середовищ
