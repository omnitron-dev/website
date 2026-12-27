---
sidebar_position: 1
id: "uk/frontend/overview"
slug: "/uk/docs/frontend/overview"
title: "Огляд фронтенду"
description: "Три пакети, що охоплюють усе на боці браузера у застосунку Titan."
locale: "uk"
canonicalId: "frontend/overview"
canonicalSha256: "f49bd8d3d3386e72"
---

# Огляд фронтенду {#frontend-overview}

> **Серверна частина** Netron міститься всередині самого Titan
> (`@omnitron-dev/titan/netron`, включно з усіма чотирма
> транспортами). Цей розділ охоплює **браузерну частину**.

Пакети для браузера:

| Пакет | Призначення | Фреймворк | Розмір |
| ------- | ---- | --------- | ---- |
| [`@omnitron-dev/netron-browser`](./netron/browser.md) | RPC-транспорт (HTTP + WebSocket), проміжне ПЗ, автентифікація, пул мультибекенду | **Не залежить від фреймворку** — vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | ~25 kB gz |
| [`@omnitron-dev/netron-react`](./netron/react.md) | React-хуки, кеш запитів і мутацій, захисники автентифікації, інструменти розробника | **Лише React** — опційний шар поверх netron-browser | ~15 kB gz |
| [`@omnitron-dev/prism`](./prism/index.md) | Дизайн-система: компоненти MUI v9, блоки, макети, форми, хуки | **Лише React** (MUI v9 призначено для React) — опційний | Залежить від вибраних компонентів і peer-залежностей; невикористані модулі відкидаються |

`netron-browser` працює скрізь. Додавайте `netron-react` + `prism`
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

Три пакети, один екран, жодної кодогенерації.

## Наскрізна типізація {#end-to-end-types}

Немає жодного файлу схеми, етапу кодогенерації чи ручної синхронізації. Єдиним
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

Зміна сигнатури методу на сервері спричиняє помилку збірки в кожному
місці виклику під час того самого проходу `tsc`.

## Підключення застосунку з нуля {#wiring-an-app-from-scratch}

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
(з `useAuth()`) разом із захисниками маршрутів `<AuthGuard>` / `<GuestGuard>` /
`<RoleGuard>` / `<PermissionGuard>` — повний перелік дивіться у
[netron-react / Автентифікація](./netron/auth.md).

## Мультибекенд із коробки {#multi-backend-out-of-the-box}

Працюєте з кількома серверами Netron? Замініть `NetronProvider` на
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

→ [netron-react / Мультибекенд](./netron/react.md#multi-backend-support).

## Де що розташовано {#what-lives-where}

| Вам потрібно… | Використовуйте |
| --------- | --------- |
| Тема, кольори, типографіка | `@omnitron-dev/prism/theme` |
| Оболонка дашборду / автентифікації / таблиці даних | `@omnitron-dev/prism/blocks` |
| Макет із бічною та верхньою панелями | `@omnitron-dev/prism/layouts` |
| Card / Table / Drawer / поле форми | `@omnitron-dev/prism` або `@omnitron-dev/prism/components` |
| Форми з підтримкою схем | `@omnitron-dev/prism/forms` |
| Збережений стан UI (відкрита бічна панель, темна тема) | `@omnitron-dev/prism/state` |
| Звичайні React-хуки (`useArray`, `useFocusTrap`, …) | `@omnitron-dev/prism/hooks` |
| Типобезпечний RPC-виклик усередині компонента | `useService` із `@omnitron-dev/netron-react` |
| Живі дані через WebSocket | `useSubscription` із `@omnitron-dev/netron-react` |
| Сценарій входу + захисники маршрутів | `@omnitron-dev/netron-react/auth` + `<AuthGuard>` |
| Налаштування мультибекенду | `MultiBackendProvider` із `@omnitron-dev/netron-react` |
| Необроблений RPC-клієнт (без React) | `createClient` із `@omnitron-dev/netron-browser` |
| Синхронізація автентифікації між вкладками | `AuthenticationClient` із `@omnitron-dev/netron-browser` |
| Кеш, повторні спроби, автоматичний вимикач (circuit breaker) | `@omnitron-dev/netron-browser/middleware` |

## Стратегія бандлінгу {#bundle-strategy}

| Етап | Мета бандлу |
| ----- | ----------- |
| Перше відтворення (екран автентифікації) | Завантажити екран автентифікації та його провайдери |
| Автентифікована оболонка | Додати макет дашборду та спільну навігацію після автентифікації |
| Сторінка маршруту | Виконувати відкладене завантаження через `React.lazy()` і вимірювати згенеровані чанки маршрутів |
| Графіки / редактор / мапи | Завантажувати рушії та стилі разом із маршрутами, які їх використовують |

Іменовані імпорти з кореня та `@omnitron-dev/prism/components` відкидають
невикористані модулі. Публічні підшляхи, як-от `components/card`, `components/chart`,
`components/map`, `components/editor` і `components/emoji-picker`, також
доступні для явної композиції та відкладеного завантаження. Публічними є лише
оголошені експорти; автоматичного відображення для кожного вихідного каталогу
немає.

За потреби імпортуйте задокументовану точку входу CSS для кожного компонента. CSS
залишається у фінальній збірці. Перевірка архіву пакета гарантує, що простий
споживач `Card` не утримує опційних рушіїв, а вибрані залежності календаря,
мап і таблиць стилів зберігаються. Вона не встановлює гарантії розміру для
всього застосунку: вимірюйте початкові запити, чанки маршрутів і спільні
peer-залежності безпосередньо у реальній продакшн-збірці.

## Еталон у продакшні {#production-reference}

Omnitron Console (`apps/omnitron/webapp/`) повністю побудована на
основі цих трьох пакетів. ~20 сторінок, мультибекенд, повний RBAC,
підписки в реальному часі, інструменти розробника — карту маршрутів
дивіться у розділі [Консоль](../omnitron/console.md).

## Читайте далі {#read-on}

- [Prism](./prism/index.md) — дизайн-система в деталях
- [netron-browser](./netron/browser.md) — транспортний клієнт
- [netron-react](./netron/react.md) — React-хуки
