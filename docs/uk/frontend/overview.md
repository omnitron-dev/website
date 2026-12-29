---
sidebar_position: 1
id: "uk/frontend/overview"
slug: "/uk/docs/frontend/overview"
title: "Огляд фронтенду"
description: "Три пакети, які охоплюють усе на боці браузера в застосунку Titan."
locale: "uk"
canonicalId: "frontend/overview"
canonicalSha256: "a3b250199e984b5c"
---

# Огляд фронтенду {#frontend-overview}

> **Серверна** частина Netron працює безпосередньо всередині Titan
> (`@omnitron-dev/titan/netron`, включно з усіма чотирма
> транспортами). Цей розділ присвячено **клієнтській частині в браузері**.

Пакети для браузера:

| Пакет | Призначення | Фреймворк | Розмір |
| ----- | ----------- | --------- | ------ |
| [`@omnitron-dev/netron-browser`](./netron/browser.md) | RPC-транспорт (HTTP + WebSocket), проміжне ПЗ, автентифікація, пул із кількома бекендами | **Незалежний від фреймворку** — чистий JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | ~25 kB gz |
| [`@omnitron-dev/netron-react`](./netron/react.md) | React-хуки, кеш запитів і мутацій, захист маршрутів для автентифікації, інструменти розробника | **Лише для React** — опційний шар поверх netron-browser | ~15 kB gz |
| [`@omnitron-dev/prism`](./prism/index.md) | Дизайн-система: компоненти MUI v9, блоки, макети, форми, хуки | **Лише для React** (MUI v9 працює з React) — опційний | Залежить від вибраних компонентів і peer-залежностей; невикористані модулі відкидаються |

`netron-browser` працює будь-де. Додавайте `netron-react` + `prism`
**лише** для React-застосунків. Для Vue / Svelte / Solid / Angular / Lit
використовуйте `netron-browser` напряму та обгортайте виклики в примітиви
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

## Наскрізна типізація {#end-to-end-types}

Тут немає файлу схеми, етапу генерації коду чи ручної синхронізації. Єдиним
джерелом істини є компілятор TypeScript:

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

Зміна сигнатури методу на сервері призводить до помилки збірки в кожному
місці виклику за той самий прохід `tsc`.

## Налаштування застосунку з нуля {#wiring-an-app-from-scratch}

```tsx
import { NetronReactClient, NetronProvider }   from '@omnitron-dev/netron-react';
import { AuthProvider }                        from '@omnitron-dev/netron-react/auth';
import { PrismProvider, ProviderStack }        from '@omnitron-dev/prism/core';
import { RouterProvider }                      from 'react-router-dom';

const client = new NetronReactClient({
  url:       import.meta.env.VITE_API_URL,
  transport: 'http',
});

// signIn calls the project's authentication service and returns an AuthResult.
function App() {
  return (
    <ProviderStack
      providers={[
        [NetronProvider, { client }],
        [AuthProvider, { config: { storage: 'memory' }, onLogin: signIn }],
        [PrismProvider, { defaultSettings: { mode: 'dark' } }],
      ]}
    >
      <RouterProvider router={router} />
    </ProviderStack>
  );
}
```

Маршрутизатор рендерить вибрану сторінку всередині провайдерів мережі, автентифікації та теми. `useService` викликає сервіси, опубліковані підключеним бекендом. API автентифікації надає `login` / `logout`
(із `useAuth()`) разом із захисниками маршрутів `<AuthGuard>` / `<GuestGuard>` /
`<RoleGuard>` / `<PermissionGuard>` — повний перелік дивіться в
[netron-react / Автентифікація](./netron/auth.md).

## Підтримка кількох бекендів із коробки {#multi-backend-out-of-the-box}

Потрібно працювати з кількома серверами Netron? Замініть `NetronProvider` на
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
      { pattern: 'users.',   backend: 'auth' },
      { pattern: 'objects.', backend: 'media' },
      { pattern: 'reports.', backend: 'analytics' },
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

## Що де розташовано {#what-lives-where}

| Що вам потрібно… | Що використовувати |
| ---------------- | ------------------ |
| Тема, кольори, типографіка | `@omnitron-dev/prism/theme` |
| Оболонка дашборду / автентифікації / таблиці даних | `@omnitron-dev/prism/blocks` |
| Макет із бічною панеллю та верхньою панеллю | `@omnitron-dev/prism/layouts` |
| Card / Table / Drawer / поле форми | `@omnitron-dev/prism` або `@omnitron-dev/prism/components` |
| Форми з урахуванням схеми | `@omnitron-dev/prism/forms` |
| Збережений стан UI (відкрита бічна панель, темний режим) | `@omnitron-dev/prism/state` |
| Звичайні React-хуки (`useArray`, `useFocusTrap`, …) | `@omnitron-dev/prism/hooks` |
| Типобезпечний RPC-виклик усередині компонента | `useService` з `@omnitron-dev/netron-react` |
| Дані в реальному часі через WebSocket | `useSubscription` з `@omnitron-dev/netron-react` |
| Сценарій входу + захисники маршрутів | `@omnitron-dev/netron-react/auth` + `<AuthGuard>` |
| Налаштування кількох бекендів | `MultiBackendProvider` з `@omnitron-dev/netron-react` |
| Низькорівневий RPC-клієнт (без React) | `createClient` з `@omnitron-dev/netron-browser` |
| Синхронізація автентифікації між вкладками | `AuthenticationClient` з `@omnitron-dev/netron-browser` |
| Кеш, повторні спроби, автоматичний запобіжник (circuit breaker) | `@omnitron-dev/netron-browser` (fluent HTTP-інтерфейс) / `@omnitron-dev/netron-http-core` |

## Стратегія формування бандла {#bundle-strategy}

| Етап | Ціль бандла |
| ---- | ----------- |
| Перше відмалювання (екран автентифікації) | Завантажити екран автентифікації та його провайдери |
| Автентифікована оболонка | Додати макет дашборду та спільну навігацію після автентифікації |
| Сторінка на рівні маршруту | Завантажувати ліниво через `React.lazy()` і вимірювати згенеровані чанки маршрутів |
| Діаграми / редактор / мапи | Завантажувати рушії та стилі разом із маршрутами, які їх використовують |

Іменовані імпорти з кореня та `@omnitron-dev/prism/components` відкидають невикористані
модулі. Публічні підшляхи, такі як `components/card`, `components/chart`,
`components/map`, `components/editor` і `components/emoji-picker`, також
доступні для явної композиції та лінивого завантаження. Публічними є лише оголошені експорти;
автоматичного зіставлення за шаблоном для всіх каталогів вихідного коду немає.

Імпортуйте задокументований CSS-файл кожного компонента, коли це потрібно. CSS залишається у
продакшн-збірці. Перевірка архіву пакета підтверджує, що простий споживач `Card`
не утримує опційних рушіїв, а вибрані залежності календаря, мапи та
таблиць стилів зберігаються. Вона не дає гарантії щодо розміру всього застосунку:
вимірюйте початкові запити, чанки маршрутів і спільні peer-залежності в реальній
продакшн-збірці.

## Приклад у продакшені {#production-reference}

Omnitron Console (`apps/omnitron/webapp/`) повністю побудована
на цих трьох пакетах. ~20 сторінок, підтримка кількох бекендів, повний RBAC,
підписки в реальному часі, інструменти розробника — дивіться
[Console](../omnitron/console.md), щоб ознайомитися з картою маршрутів.

## Читайте далі {#read-on}

- [Prism](./prism/index.md) — детальний огляд дизайн-системи
- [netron-browser](./netron/browser.md) — транспортний клієнт
- [netron-react](./netron/react.md) — React-хуки
