---
sidebar_position: 11
id: "uk/frontend/netron/ssr"
slug: "/uk/docs/frontend/netron/ssr"
title: "Серверний рендеринг (SSR)"
description: "Серверний рендеринг — дегідратація та гідратація, безпека гідратації."
locale: "uk"
canonicalId: "frontend/netron/ssr"
canonicalSha256: "01184e44694e36b9"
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

Серверний метод `dehydrate()` повертає знімок кешу у вигляді простого об'єкта
(синхронно — без `await`). Клієнтський метод `hydrate()`
заповнює кеш нового клієнта з цього знімка.

## Семантика гідратації {#hydration-semantics}

Після гідратації:
- Кешовані запити із сервера **не** виконують повторне завантаження при монтуванні
  (поки не застаріють згідно з `staleTime`).
- Підписки не переносяться — вони повторно оформлюються на
  боці клієнта.
- Стан мутацій не дегідратується (він локальний для запиту).

```tsx
useQuery(['users','list', { filter: 'active' }], {
  staleTime: 30_000,
  // Server-fetched + dehydrated; client mount won't refetch unless > 30s stale.
});
```

## `useHydration` {#usehydration}

Коли клієнтський рендеринг має **розгалужуватися** залежно від того, чи
завершилася гідратація:

```tsx
import { useHydration } from '@omnitron-dev/netron-react';

function ColorMode() {
  const isHydrated = useHydration();

  // Avoid a hydration mismatch by deferring browser-only state entirely.
  // Reading it above this line would run it on the server too, where
  // `window` does not exist.
  if (!isHydrated) return null;

  const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  return <Icon name={dark ? 'sun' : 'moon'} />;
}
```

Корисно для будь-якого UI, що залежить від стану, доступного лише у браузері (localStorage,
`window.matchMedia` тощо) — рендерте `null` до завершення гідратації, щоб
уникнути розбіжностей між SSR і клієнтом.

## Потоковий SSR {#streaming-ssr}

```tsx
// Next.js 13+ / React 19 server components:
import { renderToReadableStream } from 'react-dom/server';

const stream = await renderToReadableStream(<App />, {
  onError: console.error,
});
```

Для потокового рендерингу надавайте перевагу межам `<Suspense>` навколо секцій, прив'язаних до даних;
передайте `{ suspense: true }` у `useQuery`, і це
інтегруватиметься безперешкодно.

## Дегідратація для конкретного користувача {#per-user-dehydration}

Використовуйте кеш у межах запиту для автентифікованих даних. Для висхідного сервісу,
який приймає облікові дані bearer, передавайте токен у HTTP-клієнті, що виконує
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

Включайте до сторінки лише ті дані, які має право отримувати користувач, що надіслав запит.

## Виключення запитів із дегідратації {#excluding-queries-from-dehydration}

`dehydrate()` не приймає аргументів — він автоматично дегідратує
лише **успішні** запити. Запити з помилками або ті, що ще виконуються,
пропускаються, щоб клієнт виконав їх заново, а стан мутацій
є локальним для запиту. Щоб не включати чутливі записи до знімка,
видаліть їх із кешу перед дегідратацією:

```typescript
// Drop sensitive queries before serialising:
client.removeQueries({ queryKey: ['admin'] });
client.removeQueries({ queryKey: ['tokens'] });

const dehydratedState = client.dehydrate();
```

## Міркування щодо розміру бандла {#bundle-size-considerations}

Браузер і SSR використовують одну й ту саму точку входу пакета. Вибір
`transport: 'http'` запускає HTTP-шлях і запобігає відкриттю сокета на сервері.
Розмір бандла залежить від імпортів і результату роботи збирача.

## Застереження {#caveats}

- **Підписки не зберігаються.** На боці сервера вони не
  ініціюються; керування переймає клієнт.
- **Оптимістичні мутації**, що виконуються на момент дегідратації,
  втрачаються — спершу дочекайтеся їх завершення.
- **Дані, чутливі до часу** (годинники, «X хвилин тому»), потребують
  `suppressHydrationWarning` на елементі-обгортці або
  рендерингу, обмеженого через `useHydration`.

## Найкращі практики {#best-practices}

- **Попередньо завантажуйте дані першого екрана (above-the-fold).** Не дегідратуйте весь
  застосунок — обирайте запити, які наповнюють початковий рендер.
- **Окремі клієнти для кожного користувача.** Не використовуйте серверний клієнт повторно
  між різними запитами.
- **`staleTime > 0` для дегідратованих запитів.** Інакше
  клієнт одразу виконає повторний запит, нівелюючи переваги SSR.
- **`useHydration` для UI, що працює лише у браузері.** Перемикач теми, геолокація,
  прапорці функцій — обмежуйте їх показ.

## Антипатерни {#anti-patterns}

- **Спільне використання дегідратованого кешу між користувачами.** Призводить до витоку даних.
- **Потоковий WebSocket на сервері.** WS не працює
  до гідратації; кеш відновлюється, але живі підписки
  запускаються на клієнті.
- **`client.hydrate()` без відповідного попереднього завантаження на сервері.**
  Кеш порожній; ви даремно додали зайву складність.

## Дивіться також {#see-also}

- [Кешування](./caching.md) — `dehydrate` / `prefetchQuery`
- [netron-react](./react.md) — семантика SSR для `useQuery`
- [Транспорти](./transports.md) — HTTP для edge-середовищ
