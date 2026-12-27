---
sidebar_position: 1
id: "ru/frontend/overview"
slug: "/ru/docs/frontend/overview"
title: "Обзор фронтенда"
description: "Три пакета, которые покрывают всю браузерную часть приложения Titan."
locale: "ru"
canonicalId: "frontend/overview"
canonicalSha256: "f49bd8d3d3386e72"
---

# Обзор фронтенда {#frontend-overview}

> **Серверная часть** Netron находится внутри самого Titan
> (`@omnitron-dev/titan/netron`, включая все четыре
> транспорта). В этом разделе рассматривается **браузерная сторона**.

Браузерные пакеты:

| Пакет | Роль | Фреймворк | Размер |
| ------- | ---- | --------- | ---- |
| [`@omnitron-dev/netron-browser`](./netron/browser.md) | RPC-транспорт (HTTP + WebSocket), middleware, аутентификация, пул нескольких бэкендов | **Не зависит от фреймворка** — ванильный JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | ~25 КБ gz |
| [`@omnitron-dev/netron-react`](./netron/react.md) | React-хуки, кэш запросов и мутаций, гарды аутентификации, devtools | **Только для React** — опциональный слой поверх netron-browser | ~15 КБ gz |
| [`@omnitron-dev/prism`](./prism/index.md) | Дизайн-система: компоненты MUI v9, блоки, макеты, формы, хуки | **Только для React** (MUI v9 работает на React) — опционально | Зависит от выбранных компонентов и peer-зависимостей; неиспользуемые модули отбрасываются |

`netron-browser` работает везде. Добавляйте `netron-react` + `prism`
**только** в React-приложения. Для Vue, Svelte, Solid, Angular и Lit
используйте `netron-browser` напрямую и оборачивайте вызовы в примитивы
реактивности вашего фреймворка.

## Как они сочетаются {#how-they-compose}

```mermaid
flowchart LR
  Comp["React component<br/>built with Prism"]
  Hook["netron-react hook<br/>(useQuery / useService)"]
  Client["netron-browser<br/>NetronClient"]
  Wire["HTTP / WebSocket"]
  Server["Titan @Service / @Public"]

  Comp --> Hook --> Client --> Wire --> Server
```

Типичный экран:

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

Три пакета, один экран, никакой кодогенерации.

## Сквозная типизация {#end-to-end-types}

Никаких файлов схем, этапа кодогенерации или ручной синхронизации. Единственным
источником истины выступает компилятор TypeScript:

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

Изменение сигнатуры метода на сервере вызовет ошибку сборки
во всех местах вызова за тот же проход `tsc`.

## Сборка приложения с нуля {#wiring-an-app-from-scratch}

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

Маршрутизатор отрисовывает выбранную страницу внутри провайдеров сети, аутентификации и темы. `useService` вызывает сервисы, опубликованные подключённым бэкендом. API аутентификации представлен методами `login` / `logout`
(из `useAuth()`) вместе с гардами маршрутов `<AuthGuard>` / `<GuestGuard>` /
`<RoleGuard>` / `<PermissionGuard>` — полный перечень возможностей смотрите в
[netron-react / Аутентификация](./netron/auth.md).

## Несколько бэкендов из коробки {#multi-backend-out-of-the-box}

Взаимодействуете сразу с несколькими серверами Netron? Замените `NetronProvider` на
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

→ [netron-react / Несколько бэкендов](./netron/react.md#multi-backend-support).

## Что где находится {#what-lives-where}

| Если вам нужно… | Используйте |
| --------- | --------- |
| Тема, цвета, типографика | `@omnitron-dev/prism/theme` |
| Каркас дашборда / аутентификации / таблицы данных | `@omnitron-dev/prism/blocks` |
| Макет с боковой и верхней панелями | `@omnitron-dev/prism/layouts` |
| Карточка / Таблица / Выдвижная панель / Поле формы | `@omnitron-dev/prism` или `@omnitron-dev/prism/components` |
| Формы на основе схем | `@omnitron-dev/prism/forms` |
| Сохраняемое состояние интерфейса (открыта ли боковая панель, тёмная тема) | `@omnitron-dev/prism/state` |
| Обычные React-хуки (`useArray`, `useFocusTrap`, …) | `@omnitron-dev/prism/hooks` |
| Типобезопасный RPC-вызов внутри компонента | `useService` из `@omnitron-dev/netron-react` |
| Данные в реальном времени через WebSocket | `useSubscription` из `@omnitron-dev/netron-react` |
| Сценарий входа + гарды маршрутов | `@omnitron-dev/netron-react/auth` + `<AuthGuard>` |
| Конфигурация с несколькими бэкендами | `MultiBackendProvider` из `@omnitron-dev/netron-react` |
| Низкоуровневый RPC-клиент (без React) | `createClient` из `@omnitron-dev/netron-browser` |
| Синхронизация аутентификации между вкладками | `AuthenticationClient` из `@omnitron-dev/netron-browser` |
| Кэширование, повторы запросов, автоматический предохранитель (circuit breaker) | `@omnitron-dev/netron-browser/middleware` |

## Стратегия сборки бандла {#bundle-strategy}

| Этап | Цель для бандла |
| ----- | ----------- |
| Первая отрисовка (экран входа) | Загрузить экран аутентификации и его провайдеры |
| Авторизованная оболочка | Добавить макет дашборда и общую навигацию после аутентификации |
| Страница маршрута | Лениво загружать через `React.lazy()` и замерять итоговые чанки маршрутов |
| Графики / редактор / карты | Загружать движки и стили вместе с использующими их маршрутами |

Именованные импорты из корня пакета и `@omnitron-dev/prism/components` отбрасывают
неиспользуемые модули. Публичные подпути, такие как `components/card`, `components/chart`,
`components/map`, `components/editor` и `components/emoji-picker`, также
доступны для явной композиции и ленивой загрузки. Публичными являются только объявленные
экспорты; автоматического экспорта всех исходных каталогов по маске нет.

Импортируйте документированную CSS-точку входа каждого компонента, когда это требуется. CSS сохраняется в
продакшн-сборке. Проверка архива пакета подтверждает, что простой потребитель `Card`
не тянет за собой опциональные движки, а выбранные зависимости календаря, карт и
таблиц стилей остаются на месте. Она не гарантирует общий размер всего приложения:
замеряйте начальные запросы, чанки маршрутов и общие peer-зависимости в реальной
продакшн-сборке.

## Пример продакшн-приложения {#production-reference}

Консоль Omnitron (`apps/omnitron/webapp/`) полностью построена
на этих трёх пакетах. Около 20 страниц, работа с несколькими бэкендами, полноценный RBAC,
подписки в реальном времени, devtools — карту маршрутов смотрите в разделе
[Консоль](../omnitron/console.md).

## Читайте далее {#read-on}

- [Prism](./prism/index.md) — подробнее о дизайн-системе
- [netron-browser](./netron/browser.md) — транспортный клиент
- [netron-react](./netron/react.md) — хуки для React
