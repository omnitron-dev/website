---
sidebar_position: 11
id: "uk/frontend/netron/ssr"
slug: "/uk/docs/frontend/netron/ssr"
title: "Серверний рендеринг (SSR)"
description: "Серверний рендеринг — дегідратація та гідратація (dehydrate / hydrate), безпека гідратації."
locale: "uk"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "3682854134d75f40"
---

# Серверний рендеринг (SSR) {#ssr}

netron-react підтримує серверний рендеринг шляхом серіалізації QueryCache на сервері та повторної гідратації на клієнті.

## Патерн — у стилі Next.js / Remix {#pattern--nextjs--remix-style}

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

Серверний метод `dehydrate()` повертає знімок кешу у вигляді звичайного об'єкта (синхронно — без `await`). Клієнтський метод `hydrate()` заповнює кеш нового клієнта даними із цього знімка.

## Семантика гідратації {#hydration-semantics}

Після гідратації:
- Кешовані на сервері запити **не** виконуються повторно під час монтування (доки не застаріють відповідно до `staleTime`). `DehydratedState` не містить `QueryRead`, а `hydrate()` ініціалізує кожен запис зі значеннями `lastReadRevision: 0` та `isReadConfirmed: false` — гідратовані SSR-знімки ніколи не стверджують підтвердження читання на стороні клієнта.
- Підписки не переносяться — вони оформлюються повторно на стороні клієнта.
- Стан мутацій не дегідратується (він є локальним для запиту).

```tsx
useQuery({
  queryKey: ['users', 'list', { filter: 'active' }],
  queryFn: () => users.list.call({ filter: 'active' }),
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

`useHydration()` повертає об'єкт `{ isHydrating, markHydrated }` (`HydrationContextValue`), а не булеве значення. Коли клієнтський рендеринг має **розгалужуватися** залежно від того, чи завершилася гідратація, деструктуризуйте `isHydrating`:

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

Це корисно для будь-якого інтерфейсу користувача, що залежить від стану, доступного лише в браузері (localStorage, `window.matchMedia` тощо) — рендерте `null` до завершення гідратації, щоб уникнути розбіжностей між SSR і клієнтом.

## Потоковий SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

Для потокового рендерингу варто використовувати межі `<Suspense>` навколо секцій, прив'язаних до даних; передайте `{ suspense: true }` до `useQuery`, щоб забезпечити безшовну інтеграцію.

## Дегідратація для окремого користувача {#per-user-dehydration}

Використовуйте кеш із областю видимості в межах запиту для автентифікованих даних. Якщо вихідний сервіс приймає облікові дані bearer, передавайте токен через HTTP-клієнт, який виконує виклик. Зберігайте базовий URL вихідного сервісу в довіреній серверній конфігурації.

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

`dehydrate()` не приймає аргументів — метод автоматично дегідратує лише **успішні** звичайні запити. Запити з помилками або в процесі виконання, а також усі записи [`useSensitiveQuery`](./react.md#usesensitivequery) (які повертають стан очікування під час SSR і зберігаються у приватних просторах імен кешу) виключаються автоматично, а стан мутацій є локальним для запиту. Щоб не включати до знімка додаткові звичайні записи кешу, видаліть їх перед дегідратацією:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Особливості розміру бандла {#bundle-size-considerations}

Браузер і SSR використовують одну й ту саму точку входу пакета. Вибір `transport: 'http'` запускає HTTP-шлях і дозволяє уникнути відкриття сокета на сервері. Розмір бандла залежить від імпортів і результату роботи збирача.

## Застереження {#caveats}

- **Підписки не зберігаються.** На стороні сервера вони не ініціюються; керування перебирає клієнт.
- **Оптимістичні мутації**, що виконуються на момент дегідратації, втрачаються — дочекайтеся їхнього завершення.
- **Чутливі до часу дані** (годинники, «X хвилин тому») потребують атрибута `suppressHydrationWarning` на елементі-обгортці або рендерингу, обмеженого через `useHydration`.

## Найкращі практики {#best-practices}

- **Попередньо завантажуйте дані першого екрана.** Не дегідратуйте весь застосунок — обирайте лише ті запити, які наповнюють початковий рендер.
- **Окремі клієнти для кожного користувача.** Не використовуйте один і той самий серверний клієнт повторно між різними запитами.
- **`staleTime > 0` для дегідратованих запитів.** Інакше клієнт одразу виконає повторний запит, нівелюючи переваги SSR.
- **`useHydration` для інтерфейсу, що працює лише в браузері.** Перемикач теми, геолокація, прапорці функціональності — обмежуйте їхній рендеринг.

## Антипатерни {#anti-patterns}

- **Спільне використання дегідратованого кешу між користувачами.** Це призводить до витоку даних.
- **Потоковий WebSocket на сервері.** WS не працює до гідратації; кеш відновлюється, але активні підписки запускаються на клієнті.
- **`client.hydrate()` без відповідного попереднього завантаження на сервері.** Кеш порожній, а ви лише даремно ускладнили код.

## Дивіться також {#see-also}

- [Кешування](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — семантика SSR для `useQuery`
- [Транспорти](./transports.md) — HTTP для edge-середовищ виконання
