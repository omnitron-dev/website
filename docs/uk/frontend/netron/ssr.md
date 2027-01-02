---
sidebar_position: 11
id: "uk/frontend/netron/ssr"
slug: "/uk/docs/frontend/netron/ssr"
title: "Серверний рендеринг (SSR)"
description: "Серверний рендеринг — дегідратація / гідратація (dehydrate / hydrate), безпека гідратації."
locale: "uk"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "f460542f8c553049"
---

# Серверний рендеринг (SSR) {#ssr}

netron-react підтримує серверний рендеринг шляхом серіалізації
QueryCache на сервері та повторної гідратації на клієнті.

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

Серверний метод `dehydrate()` повертає знімок кешу у вигляді звичайного
об'єкта (синхронно — без `await`). Виклик `client.hydrate(dehydratedState)`
заповнює кеш перед початковим рендером, тоді як передача `dehydratedState` до
`<NetronProvider>` керує `useHydration().isHydrating` і захищає гідратацію
від скидання області видимості запитів (без цього параметра `useHydration().isHydrating`
залишається `false`).

## Семантика гідратації {#hydration-semantics}

Після гідратації:
- Кешовані запити із сервера **не** перезапитуються під час монтування
  (доки не застаріють згідно зі `staleTime`). `DehydratedState` не містить `QueryRead`,
  а `hydrate()` ініціалізує кожен запис зі значеннями `lastReadRevision: 0` та
  `isReadConfirmed: false` — гідратовані знімки SSR ніколи не стверджують про
  підтвердження читання на боці клієнта.
- Підписки не переносяться — вони повторно оформлюються на боці
  клієнта.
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
а не булеве значення. Коли клієнтському рендерингу потрібно **розгалужуватися** залежно від
того, чи завершилася гідратація, деструктуруйте `isHydrating`:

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

Корисно для будь-якого UI, що залежить від стану, доступного лише в браузері (localStorage,
`window.matchMedia` тощо) — рендерьте `null` до завершення гідратації, щоб
уникнути розбіжностей між SSR та клієнтом.

## Потоковий SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

Для потокового рендерингу використовуйте межі `<Suspense>` навколо секцій,
прив'язаних до даних; передайте `{ suspense: true }` у `useQuery`, і це
інтегрується без зайвих зусиль.

## Дегідратація для кожного користувача {#per-user-dehydration}

Використовуйте кеш із областю видимості запиту для автентифікованих даних. Для висхідного сервісу,
що приймає bearer-облікові дані, передавайте токен в HTTP-клієнт, який виконує
виклик. Зберігайте базовий URL висхідного сервісу в довіреній серверній конфігурації.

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

Включайте у сторінку лише ті дані, які дозволено отримувати користувачу, що робить запит.

## Виключення запитів із дегідратації {#excluding-queries-from-dehydration}

`dehydrate()` не приймає аргументів — вона автоматично дегідратує
лише **успішні** звичайні запити. Запити з помилками / у процесі виконання та всі записи
[`useSensitiveQuery`](./react.md#usesensitivequery) (які повертають стан очікування
під час SSR і живуть у приватних просторах імен кешу) виключаються автоматично,
а стан мутацій є локальним для запиту. Щоб не включати до знімка додаткові звичайні записи кешу,
видаліть їх перед дегідратацією:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Міркування щодо розміру бандла {#bundle-size-considerations}

Браузер і SSR використовують ту саму точку входу пакета. Вибір
`transport: 'http'` запускає HTTP-шлях і запобігає відкриттю сокета на сервері.
Розмір бандла залежить від імпортів і результату збірки бандлера.

## Застереження {#caveats}

- **Підписки не зберігаються.** На боці сервера вони не
  ініціюються; керування перебирає клієнт.
- **Оптимістичні мутації**, що виконуються в момент дегідратації,
  втрачаються — дайте їм завершитися спершу.
- **Чутливі до часу дані** (годинники, «X хвилин тому») потребують
  `suppressHydrationWarning` на елементі-обгортці або
  рендерингу, обмеженого через `useHydration`.

## Найкращі практики {#best-practices}

- **Попередньо завантажуйте дані першого екрана.** Не дегідратуйте весь
  застосунок — оберіть запити, які наповнюють початковий рендер.
- **Окремі клієнти для кожного користувача.** Не використовуйте серверний клієнт
  повторно між запитами.
- **`staleTime > 0` для дегідратованих запитів.** Інакше
  клієнт негайно виконає повторний запит, нівелюючи переваги SSR.
- **`useHydration` для браузерного UI.** Перемикач теми, геолокація,
  прапорці функцій — обмежуйте їх показ до завершення гідратації.

## Антипатерни {#anti-patterns}

- **Спільне використання дегідратованого кешу між користувачами.** Призводить до витоку даних.
- **Потоковий WebSocket на сервері.** WS не працює
  до гідратації; кеш відновлюється, але живі підписки
  запускаються на клієнті.
- **`client.hydrate()` без відповідного попереднього завантаження на сервері.**
  Кеш порожній; ви додали складності даремно.

## Див. також {#see-also}

- [Кешування](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — семантика `useQuery` в SSR
- [Транспорти](./transports.md) — HTTP для edge-середовищ виконання
