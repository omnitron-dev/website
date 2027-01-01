---
sidebar_position: 1
id: "uk/frontend/overview"
slug: "/uk/docs/frontend/overview"
title: "Огляд фронтенду"
description: "Три пакети, які покривають усе на боці браузера у застосунку Titan."
locale: "uk"
canonicalId: "frontend/overview"
canonicalSha256: "7be3ba5e6bfd9848"
---

# Огляд фронтенду {#frontend-overview}

> **Серверна частина** Netron міститься всередині самого Titan
> (`@omnitron-dev/titan/netron`, включно з усіма чотирма
> транспортами). Цей розділ охоплює **браузерну частину**.

Пакети для браузера:

| Пакет | Роль | Фреймворк | Розмір |
| ----- | ---- | --------- | ------ |
| [`@omnitron-dev/netron-browser`](./netron/browser.md) | RPC-транспорт (HTTP + WebSocket), middleware, автентифікація, пул із кількох бекендів | **Не залежить від фреймворку** — vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | ~25 kB gz |
| [`@omnitron-dev/netron-react`](./netron/react.md) | React-хуки, кеш запитів і мутацій, захисники автентифікації, інструменти розробника | **Лише для React** — опційний шар поверх netron-browser | ~15 kB gz |
| [`@omnitron-dev/prism`](./prism/index.md) | Дизайн-система: компоненти MUI v9, блоки, макети, форми, хуки | **Лише для React** (MUI v9 працює з React) — опційно | Залежить від вибраних компонентів і peer-залежностей; невикористані модулі відкидаються |

`netron-browser` працює будь-де. Додавайте `netron-react` + `prism`
**лише** для React-застосунків. Для Vue / Svelte / Solid / Angular / Lit
використовуйте `netron-browser` напряму й обгортайте виклики в примітиви
реактивності вашого фреймворку.

## Як вони поєднуються {#how-they-compose}

```mermaid
flowchart LR
  Comp["React component<br/>built with Prism"]
  Hook["netron-react hook<br/>(useQuery / useService)"]
  Client["netron-browser<br/>NetronClient"]
  Wire["HTTP / WebSocket"]
  Server["Titan @Service / @Public"]

  Comp --> Hook --> Client --> Wire --> Server
```

Типовий екран:

```tsx
import { DataGridBlock } from '@omnitron-dev/prism/blocks';
import { useService } from '@omnitron-dev/netron-react';

type User = { id: string; email: string; role: string };
interface UserService {
  list(): Promise<User[]>;
}

function UsersPage() {
  const users = useService<UserService>('users');
  const { data, isLoading, error } = users.list.useQuery([]);
  if (error) return <p role="alert">{error.message}</p>;
  return (
    <DataGridBlock<User>
      rows={data ?? []}
      loading={isLoading}
      columns={[
        { field: 'email', headerName: 'Email', flex: 1 },
        { field: 'role', headerName: 'Role' },
      ]}
    />
  );
}
```

Три пакети, один екран, жодної генерації коду.

## Наскрізні типи {#end-to-end-types}

Тут немає файлу схеми, етапу генерації коду чи ручної синхронізації. Єдиним
джерелом істини виступає компілятор TypeScript:

```typescript
// Shared package — the contract:
export interface UsersService {
  findById(id: string): Promise<User | null>;
}

// Browser — type flows through:
const users = useService<UsersService>('users');
const { data } = users.findById.useQuery([id]);
//      ^? User | null | undefined
```

Зміна сигнатури методу на сервері призводить до помилки збірки у
кожному місці виклику за той самий прохід `tsc`.

## Підключення застосунку з нуля {#wiring-an-app-from-scratch}

```tsx
import { NetronReactClient, NetronProvider }       from '@omnitron-dev/netron-react';
import { AuthenticationClient, MemoryTokenStorage } from '@omnitron-dev/netron-browser';
import { AuthProvider }                             from '@omnitron-dev/netron-react/auth';
import { PrismProvider, ProviderStack }             from '@omnitron-dev/prism/core';
import { RouterProvider }                           from 'react-router-dom';

const auth = new AuthenticationClient({ storage: new MemoryTokenStorage() });
const client = new NetronReactClient({
  url:       import.meta.env.VITE_API_URL,
  transport: 'http',
  auth:      { client: auth },
});

// signIn calls the project's authentication service and returns an AuthResult.
function App() {
  return (
    <ProviderStack
      providers={[
        [NetronProvider, { client }],
        [AuthProvider, { client: auth, onLogin: signIn }],
        [PrismProvider, { defaultSettings: { mode: 'dark' } }],
      ]}
    >
      <RouterProvider router={router} />
    </ProviderStack>
  );
}
```

Маршрутизатор рендерить вибрану сторінку всередині провайдерів мережі, автентифікації та теми. `useService` викликає сервіси, опубліковані підключеним бекендом. API автентифікації складається з `login` / `logout`
(із `useAuth()`) та захисників маршрутів `<AuthGuard>` / `<GuestGuard>` /
`<RoleGuard>` / `<PermissionGuard>` — повний опис інтерфейсу дивіться в
[netron-react / Автентифікація](./netron/auth.md).

## Підтримка кількох бекендів «з коробки» {#multi-backend-out-of-the-box}

Потрібно звертатися до кількох серверів Netron? Замініть `NetronProvider` на
`MultiBackendProvider`:

```tsx
import { createMultiBackendClient }
  from '@omnitron-dev/netron-browser';
import { MultiBackendProvider, useBackendService }
  from '@omnitron-dev/netron-react';

const client = createMultiBackendClient({
  baseUrl: 'https://api.example.com',
  backends: {
    auth:      { path: '/auth',      transport: 'http' },
    media:     { path: '/media',     transport: 'http' },
    analytics: { path: '/analytics', transport: 'http' },
  },
  routing: {
    patterns: [
      { pattern: 'users',   backend: 'auth' },
      { pattern: 'objects', backend: 'media' },
      { pattern: 'reports', backend: 'analytics' },
    ],
  },
});

<MultiBackendProvider client={client}>
  <Outlet />
</MultiBackendProvider>

// In components:
const users = useBackendService<UserService>('auth', 'users');
```

→ [netron-react / Кілька бекендів](./netron/react.md#multi-backend-support).

## Що де знаходиться {#what-lives-where}

| Вам потрібно… | Використовуйте |
| ------------- | -------------- |
| Тема, кольори, типографіка | `@omnitron-dev/prism/theme` |
| Каркас дашборду / автентифікації / таблиці даних | `@omnitron-dev/prism/blocks` |
| Макет із бічною панеллю та верхньою панеллю | `@omnitron-dev/prism/layouts` |
| Card / Table / Drawer / поле форми | `@omnitron-dev/prism` або `@omnitron-dev/prism/components` |
| Форми з підтримкою схем | `@omnitron-dev/prism/forms` |
| Збережений стан UI (відкрита бічна панель, темна тема) | `@omnitron-dev/prism/state` |
| Звичайні React-хуки (`useArray`, `useFocusTrap`, …) | `@omnitron-dev/prism/hooks` |
| Типобезпечний RPC-виклик усередині компонента | `useService` з `@omnitron-dev/netron-react` |
| Дані в реальному часі через WebSocket | `useSubscription` з `@omnitron-dev/netron-react` |
| Сценарій входу + захисники маршрутів | `@omnitron-dev/netron-react/auth` + `<AuthGuard>` |
| Налаштування кількох бекендів | `MultiBackendProvider` з `@omnitron-dev/netron-react` |
| Низькорівневий RPC-клієнт (без React) | `createClient` з `@omnitron-dev/netron-browser` |
| Синхронізація автентифікації між вкладками | `AuthenticationClient` з `@omnitron-dev/netron-browser` |
| Кеш, повторні спроби, автоматичний запобіжник (circuit breaker) | `@omnitron-dev/netron-browser` (fluent HTTP-інтерфейс) / `@omnitron-dev/netron-http-core` |

## Стратегія формування бандлу {#bundle-strategy}

| Етап | Мета бандлу |
| ---- | ----------- |
| Перше відтворення (екран автентифікації) | Завантажити екран автентифікації та його провайдери |
| Автентифікована оболонка | Додати макет дашборду та спільну навігацію після автентифікації |
| Сторінка на маршрут | Ліниво завантажувати через `React.lazy()` та вимірювати згенеровані чанки маршрутів |
| Графіки / редактор / карти | Завантажувати рушії та стилі разом із маршрутами, які їх використовують |

Іменовані імпорти з кореня та `@omnitron-dev/prism/components` відкидають невикористані
модулі. Для явної композиції та лінивого завантаження також доступні публічні підшляхи,
такі як `components/card`, `components/chart`,
`components/map`, `components/editor` і `components/emoji-picker`. Публічними є лише
оголошені експорти; зіставлення через підстановку (wildcard) для кожного вихідного каталогу відсутнє.

За потреби імпортуйте задокументовану точку входу CSS для кожного компонента. CSS залишається в
продакшен-виводі. Перевірка архіву пакета засвідчує, що простий споживач `Card`
не утримує опційні рушії, а вибрані залежності календаря, карти та
таблиць стилів зберігаються. Вона не дає гарантії щодо розміру всього застосунку:
вимірюйте початкові запити, чанки маршрутів і спільні peer-залежності у фактичній
продакшен-збірці.

## Робочий приклад у продакшені {#production-reference}

Консоль Omnitron (`apps/omnitron/webapp/`) повністю побудована
на основі цих трьох пакетів. ~20 сторінок, підтримка кількох бекендів, повний RBAC,
підписки в реальному часі, інструменти розробника — карту маршрутів дивіться в
[Консоль](../omnitron/console.md).

## Читайте далі {#read-on}

- [Prism](./prism/index.md) — детальний огляд дизайн-системи
- [netron-browser](./netron/browser.md) — транспортний клієнт
- [netron-react](./netron/react.md) — React-хуки
