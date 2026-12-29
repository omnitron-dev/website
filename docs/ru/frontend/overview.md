---
sidebar_position: 1
id: "ru/frontend/overview"
slug: "/ru/docs/frontend/overview"
title: "Обзор фронтенда"
description: "Три пакета, охватывающие всю браузерную часть приложения на Titan."
locale: "ru"
canonicalId: "frontend/overview"
canonicalSha256: "a3b250199e984b5c"
---

# Обзор фронтенда {#frontend-overview}

> **Серверная** часть Netron находится внутри самого Titan
> (`@omnitron-dev/titan/netron`, включая все четыре
> транспорта). В этом разделе рассматривается **браузерная часть**.

Браузерные пакеты:

| Пакет | Роль | Фреймворк | Размер |
| ----- | ---- | --------- | ------ |
| [`@omnitron-dev/netron-browser`](./netron/browser.md) | RPC-транспорт (HTTP + WebSocket), middleware, аутентификация, пул нескольких бэкендов | **Не зависит от фреймворка** — чистый JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | ~25 kB gz |
| [`@omnitron-dev/netron-react`](./netron/react.md) | React-хуки, кэш запросов/мутаций, защитники маршрутов аутентификации, инструменты разработчика | **Только для React** — опциональный слой поверх netron-browser | ~15 kB gz |
| [`@omnitron-dev/prism`](./prism/index.md) | Дизайн-система: компоненты MUI v9, блоки, макеты, формы, хуки | **Только для React** (MUI v9 основан на React) — опционально | Зависит от выбранных компонентов и peer-зависимостей; неиспользуемые модули отбрасываются |

`netron-browser` работает везде. Добавляйте `netron-react` + `prism`
**только** для React-приложений. Для Vue / Svelte / Solid / Angular / Lit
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

Нет ни файла схемы, ни шага кодогенерации, ни ручной синхронизации.
Источником истины выступает компилятор TypeScript:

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

Изменение сигнатуры метода на сервере приводит к ошибке сборки
во всех местах вызова за один и тот же проход `tsc`.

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

Маршрутизатор отрисовывает выбранную страницу внутри провайдеров сети, аутентификации и темы. `useService` вызывает сервисы, опубликованные подключённым бэкендом. API аутентификации включает `login` / `logout`
(из `useAuth()`) и защитники маршрутов `<AuthGuard>` / `<GuestGuard>` /
`<RoleGuard>` / `<PermissionGuard>` — полное описание смотрите в разделе
[netron-react / Аутентификация](./netron/auth.md).

## Работа с несколькими бэкендами из коробки {#multi-backend-out-of-the-box}

Общаетесь с несколькими серверами Netron? Замените `NetronProvider` на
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

| Вам нужно… | Используйте |
| ---------- | ----------- |
| Тема, цвета, типографика | `@omnitron-dev/prism/theme` |
| Каркас дашборда / аутентификации / таблицы данных | `@omnitron-dev/prism/blocks` |
| Макет с боковой панелью + верхней панелью | `@omnitron-dev/prism/layouts` |
| Карточка / Таблица / Выдвижная панель / Поле формы | `@omnitron-dev/prism` или `@omnitron-dev/prism/components` |
| Формы на основе схем | `@omnitron-dev/prism/forms` |
| Сохраняемое состояние UI (открытая боковая панель, тёмная тема) | `@omnitron-dev/prism/state` |
| Обычные React-хуки (`useArray`, `useFocusTrap`, …) | `@omnitron-dev/prism/hooks` |
| Типобезопасный RPC-вызов внутри компонента | `useService` из `@omnitron-dev/netron-react` |
| Данные в реальном времени через WebSocket | `useSubscription` из `@omnitron-dev/netron-react` |
| Процесс входа + защитники маршрутов | `@omnitron-dev/netron-react/auth` + `<AuthGuard>` |
| Настройка нескольких бэкендов | `MultiBackendProvider` из `@omnitron-dev/netron-react` |
| Низкоуровневый RPC-клиент (без React) | `createClient` из `@omnitron-dev/netron-browser` |
| Синхронизация аутентификации между вкладками | `AuthenticationClient` из `@omnitron-dev/netron-browser` |
| Кэш, повторные попытки, предохранитель (circuit breaker) | `@omnitron-dev/netron-browser` (fluent HTTP-интерфейс) / `@omnitron-dev/netron-http-core` |

## Стратегия формирования бандла {#bundle-strategy}

| Этап | Цель для бандла |
| ---- | --------------- |
| Первая отрисовка (экран входа) | Загрузить экран входа и его провайдеры |
| Авторизованная оболочка | Добавить макет дашборда и общую навигацию после аутентификации |
| Страница для конкретного маршрута | Лениво загружать с помощью `React.lazy()` и измерять сгенерированные чанки маршрутов |
| Графики / редактор / карты | Загружать движки и стили вместе с маршрутами, которые их используют |

Именованные импорты из корня пакета и `@omnitron-dev/prism/components` отбрасывают
неиспользуемые модули. Публичные подпути, такие как `components/card`, `components/chart`,
`components/map`, `components/editor` и `components/emoji-picker`, также
доступны для явной композиции и ленивой загрузки. Публичными являются только объявленные экспорты;
автоматического сопоставления (wildcard mapping) для каждого исходного каталога нет.

При необходимости импортируйте задокументированную точку входа CSS каждого компонента. CSS остаётся в
продакшен-сборке. Проверка архива пакета контролирует, что потребитель простого компонента `Card`
не удерживает опциональные движки, а выбранные зависимости календаря, карт и таблиц
стилей сохраняются. Она не даёт гарантий по размеру всего приложения:
измеряйте начальные запросы, чанки маршрутов и общие peer-зависимости в реальной
продакшен-сборке.

## Продакшен-пример {#production-reference}

Консоль Omnitron (`apps/omnitron/webapp/`) полностью построена
на этих трёх пакетах. ~20 страниц, поддержка нескольких бэкендов, полный RBAC,
подписки в реальном времени, инструменты разработчика — карту маршрутов
смотрите в документации [Console](../omnitron/console.md).

## Читайте далее {#read-on}

- [Prism](./prism/index.md) — подробнее о дизайн-системе
- [netron-browser](./netron/browser.md) — транспортный клиент
- [netron-react](./netron/react.md) — React-хуки
