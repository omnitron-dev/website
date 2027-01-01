---
sidebar_position: 11
id: "uk/frontend/netron/ssr"
slug: "/uk/docs/frontend/netron/ssr"
title: "Серверний рендеринг (SSR)"
description: "Серверний рендеринг — дегідратація та гідратація, безпека гідратації."
locale: "uk"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "d39da7ff6cfb0f07"
---

# Серверний рендеринг (SSR) {#ssr}

`netron-react` підтримує серверний рендеринг (SSR), серіалізуючи `QueryCache` на сервері та виконуючи повторну гідратацію на клієнті.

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

Серверний метод `dehydrate()` повертає знімок кешу у вигляді звичайного об'єкта (синхронно — без `await`). Клієнтський метод `hydrate()` заповнює кеш нового клієнта з цього знімка.

## Семантика гідратації {#hydration-semantics}

Після гідратації:
- Кешовані запити із сервера **не** виконуються повторно під час монтування
  (доки не застаріють згідно зі `staleTime`). `DehydratedState` не містить `QueryRead`,
  а `hydrate()` ініціалізує кожен запис зі значеннями `lastReadRevision: 0` та
  `isReadConfirmed: false` — гідратовані SSR-знімки ніколи не стверджують про
  підтвердження читання на боці клієнта.
- Підписки не переносяться — вони створюються заново на боці клієнта.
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

Це корисно для будь-якого інтерфейсу, що залежить від стану, доступного лише у браузері (`localStorage`,
`window.matchMedia` тощо) — рендерьте `null` до завершення гідратації, щоб
уникнути розбіжностей між SSR і клієнтом.

## Потоковий SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

Для потокового передавання використовуйте межі `<Suspense>` навколо секцій, прив'язаних до даних; передайте `{ suspense: true }` до `useQuery`, і це інтегрується без проблем.

## Дегідратація для кожного користувача {#per-user-dehydration}

Використовуйте кеш із областю видимості запиту для автентифікованих даних. Для висхідного сервісу,
який приймає облікові дані bearer, передавайте токен у HTTP-клієнт, що виконує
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

Включайте до сторінки лише ті дані, які має право отримувати користувач, що зробив запит.

## Виключення запитів із дегідратації {#excluding-queries-from-dehydration}

`dehydrate()` не приймає жодних аргументів — він автоматично дегідратує
лише **успішні** звичайні запити. Запити з помилкою, запити в процесі виконання та всі
записи [`useSensitiveQuery`](./react.md#usesensitivequery) (які повертають стан idle
під час SSR і зберігаються в приватних просторах імен кешу) виключаються автоматично,
а стан мутацій є локальним для запиту. Щоб не включати до знімка додаткові звичайні
записи кешу, видаліть їх перед дегідратацією:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Розмір бандлу {#bundle-size-considerations}

Браузер і SSR використовують ту саму точку входу пакета. Вибір
`transport: 'http'` запускає HTTP-шлях і запобігає відкриттю сокета на сервері.
Розмір бандлу залежить від імпортів і результату роботи збирача.

## Застереження {#caveats}

- **Підписки не зберігаються.** На боці сервера вони не
  ініціюються; керування перебирає на себе клієнт.
- **Оптимістичні мутації**, що виконуються в момент дегідратації,
  втрачаються — дайте їм завершитися перед цим.
- **Чутливі до часу дані** (годинники, «X хвилин тому») потребують
  `suppressHydrationWarning` на елементі-обгортці або
  рендерингу, захищеного через `useHydration`.

## Найкращі практики {#best-practices}

- **Попередньо завантажуйте дані першого екрана.** Не дегідратуйте весь
  застосунок — оберіть запити, які наповнюють початковий рендер.
- **Окремі клієнти для кожного користувача.** Не використовуйте повторно серверний клієнт
  між запитами.
- **`staleTime > 0` для дегідратованих запитів.** Інакше
  клієнт негайно виконає повторний запит, нівелюючи переваги SSR.
- **`useHydration` для інтерфейсу, доступного лише у браузері.** Перемикач теми, геолокація,
  прапорці функцій — обмежуйте їх через `useHydration`.

## Антипатерни {#anti-patterns}

- **Спільне використання дегідратованого кешу між користувачами.** Це призводить до витоку даних.
- **Потоковий WebSocket на сервері.** WS не працює
  до гідратації; кеш відновлюється, але живі підписки
  запускаються на клієнті.
- **`client.hydrate()` без відповідного попереднього завантаження на сервері.** Кеш
  порожній; ви лише додали зайву складність.

## Дивіться також {#see-also}

- [Кешування](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — семантика SSR для `useQuery`
- [Транспорти](./transports.md) — HTTP для edge-середовищ
