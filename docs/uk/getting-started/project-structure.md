---
sidebar_position: 3
id: "uk/getting-started/project-structure"
slug: "/uk/docs/getting-started/project-structure"
title: "Структура проєкту"
description: "Організуйте застосунок Titan, його сервісні контракти, клієнтів і тести в робочому просторі проєкту."
locale: "uk"
canonicalId: "getting-started/project-structure"
canonicalSha256: "67b8b9d66bdf7c27"
---

# Структура проєкту {#project-structure}

Еталонна структура проєкту на базі Titan. Монорепозиторій Omnitron сам
дотримується такої форми; споживчим проєктам необов'язково бути монорепозиторієм,
щоб використовувати ті самі домовленості.

## Структура окремого застосунку {#single-app-layout}

:::filetree{title="my-app/"}
- `src/`
  - `modules/`
    - `users/`
      - `users.service.ts`
      - `users.module.ts`
      - `users.types.ts`
    - `orders/`
  - `app.module.ts` — Кореневий модуль, який імпортує решту
  - `main.ts` — Application.create + запуск
- `tsconfig.json`
- `package.json`
:::

## Структура монорепозиторію {#monorepo-layout}

Для багатосервісних проєктів повторюйте структуру монорепозиторію Omnitron:

:::filetree{title="my-monorepo/"}
- `apps/`
  - `api/` — Сервіс Titan, відкритий через HTTP/WS
  - `worker/` — Сервіс Titan, відкритий лише через TCP
  - `web/` — Фронтенд на React (Prism + netron-react)
- `packages/`
  - `shared-types/` — Інтерфейси сервісів, спільні для всіх застосунків
  - `shared-modules/` — Модулі Titan для повторного використання
- `pnpm-workspace.yaml`
- `turbo.json`
:::

### `pnpm-workspace.yaml` {#pnpm-workspaceyaml}

```yaml
packages:
  - apps/*
  - packages/*
```

### Спільне використання типів сервісів {#sharing-service-types}

Інтерфейси сервісів варто розміщувати у спільному пакеті, щоб і серверна
реалізація, і клієнтський виклик `queryInterface<T>()` бачили один і той самий тип:

:::filetree{title="packages/shared-types/"}
- `src/`
  - `users.contract.ts` — `interface UsersContract { … }`
  - `orders.contract.ts`
- `package.json`
:::

Серверний клас реалізує контракт; клієнт параметризує
`queryInterface<UsersContract>()` відповідно до нього.

## Конфігурація {#configuration}

`ConfigModule` у Titan зчитує дані з будь-якої комбінації файлів, змінних середовища та
перевизначень, перевірених за схемою. Типовий проєкт:

:::filetree{title="my-app/"}
- `config/`
  - `default.yaml` — Стандартні значення, що діють усюди
  - `development.yaml` — Перевизначення для локальної розробки
  - `production.yaml` — Перевизначення для продакшену
- `src/`
  - `app.module.ts` — Кореневий модуль і реєстрація конфігурації
:::

Див. [ConfigModule](../titan/modules/config.mdx), щоб дізнатися про джерела конфігурації, валідацію та пріоритет.

## Домовленості {#conventions}

- **Модуль на кожен обмежений контекст.** Групуйте сервіси, репозиторії та
  схеми за доменом, а не за шаром.
- **Контракти у спільному пакеті.** Залишайте файли `*.contract.ts` без
  імпортів часу виконання, щоб браузерний бандл не підтягував серверний код.
- **Один `main.ts` на застосунок.** Кореневий файл запускає `Application.create`;
  він має бути єдиною точкою входу, що виконує побічні ефекти під час
  імпорту.
