---
sidebar_position: 11
id: "uk/frontend/netron/ssr"
slug: "/uk/docs/frontend/netron/ssr"
title: "Серверний рендеринг (SSR)"
description: "Рендеринг на боці сервера — dehydrate / hydrate, безпека гідратації."
locale: "uk"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "05d05fa15bc76ea4"
---

# Серверний рендеринг (SSR) {#ssr}

netron-react підтримує серверний рендеринг шляхом серіалізації
QueryCache на сервері та повторної гідратації на клієнті.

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

Метод `dehydrate()` на сервері повертає знімок кешу у вигляді
простого об'єкта (синхронно — без `await`). Метод `hydrate()` на клієнті
заповнює кеш нового клієнта даними з цього знімка.

## Семантика гідратації {#hydration-semantics}

Після гідратації:
- Кешовані запити із сервера **не** виконують повторне отримання даних під час монтування
  (доки не застаріють відповідно до `staleTime`).
- Підписки не переносяться — вони повторно підписуються на
  боці клієнта.
- Стан мутацій не дегідратується (він локальний для запиту).

```tsx
useQuery({
  queryKey: ['users', 'list', { filter: 'active' }],
  queryFn: () => users.list.call({ filter: 'active' }),
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

`useHydration()` повертає `{ isHydrating, markHydrated }` (`HydrationContextValue`),
а не булеве значення. Коли клієнтському рендерингу потрібно **розгалужуватися** залежно від того,
чи завершилася гідратація, деструктуруйте `isHydrating`:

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

Це корисно для будь-якого інтерфейсу, що залежить від стану, доступного лише в браузері (localStorage,
`window.matchMedia` тощо) — рендерте `null` до завершення гідратації, щоб
уникнути розбіжностей між SSR та клієнтом.

## Потоковий SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

Для потокового передавання надавайте перевагу межам `<Suspense>` навколо секцій, прив'язаних
до даних; передайте `{ suspense: true }` у `useQuery`, і це забезпечить
чисту інтеграцію.

## Дегідратація для кожного користувача {#per-user-dehydration}

Використовуйте кеш з областю дії запиту для автентифікованих даних. Для вихідного сервісу,
який приймає bearer-облікові дані, передайте токен в HTTP-клієнт, що виконує
виклик. Зберігайте базову URL-адресу вихідного сервісу в довіреній серверній конфігурації.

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

Додавайте на сторінку лише ті дані, які має право отримувати користувач, що надіслав запит.

## Виключення запитів із дегідратації {#excluding-queries-from-dehydration}

`dehydrate()` не приймає аргументів — він автоматично дегідратує
лише **успішні** звичайні запити. Запити з помилками або ті, що виконуються, а також усі
записи [`useSensitiveQuery`](./react.md#usesensitivequery) (які повертають стан очікування
під час SSR і зберігаються в приватних просторах імен кешу) виключаються автоматично,
а стан мутацій є локальним для запиту. Щоб не включати до знімка додаткові звичайні записи кешу,
видаліть їх перед дегідратацією:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Особливості розміру бандла {#bundle-size-considerations}

Браузер і SSR використовують одну й ту саму точку входу пакета. Вибір
`transport: 'http'` запускає HTTP-шлях і дає змогу уникнути відкриття сокета на сервері.
Розмір бандла залежить від імпортів і результату роботи збирача.

## Застереження {#caveats}

- **Підписки не зберігаються.** На боці сервера вони не
  ініціюються; керування перебирає клієнт.
- **Оптимістичні мутації**, що виконуються під час дегідратації,
  втрачаються — спершу дайте їм завершитися.
- **Чутливі до часу дані** (годинники, «X хвилин тому») потребують
  `suppressHydrationWarning` на елементі-обгортці або
  рендерингу з обмеженням через `useHydration`.

## Найкращі практики {#best-practices}

- **Попередньо завантажуйте дані першого екрана.** Не дегідратуйте весь
  застосунок — обирайте ті запити, які заповнюють початковий рендер.
- **Окремі клієнти для кожного користувача.** Не використовуйте серверний клієнт повторно
  між різними запитами.
- **`staleTime > 0` для дегідратованих запитів.** Інакше
  клієнт негайно виконає повторне отримання даних, що зведе нанівець переваги SSR.
- **`useHydration` для інтерфейсу, що залежить від браузера.** Перемикач теми, геолокація,
  прапорці функцій — обмежуйте їх через цей хук.

## Антипатерни {#anti-patterns}

- **Спільне використання дегідратованого кешу між користувачами.** Це призводить до витоку даних.
- **Потоковий WebSocket на сервері.** WS не працює
  до гідратації; кеш відновлюється через гідратацію, але живі підписки
  запускаються на клієнті.
- **`client.hydrate()` без відповідного серверного попереднього завантаження.**
  Кеш порожній; ви даремно ускладнили код.

## Дивіться також {#see-also}

- [Кешування](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — семантика `useQuery` у SSR
- [Транспорти](./transports.md) — HTTP для edge-середовищ
