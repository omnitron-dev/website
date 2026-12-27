---
sidebar_position: 3
id: "ru/getting-started/project-structure"
slug: "/ru/docs/getting-started/project-structure"
title: "Структура проекта"
description: "Организация приложения Titan, его контрактов сервисов, клиентов и тестов в рабочем пространстве проекта."
locale: "ru"
canonicalId: "getting-started/project-structure"
canonicalSha256: "67b8b9d66bdf7c27"
---

# Структура проекта {#project-structure}

Эталонная структура проекта на базе Titan. Сам монорепозиторий Omnitron следует этому формату; потребительским проектам не обязательно быть монорепозиторием, чтобы использовать те же соглашения.

## Структура одиночного приложения {#single-app-layout}

:::filetree{title="my-app/"}
- `src/`
  - `modules/`
    - `users/`
      - `users.service.ts`
      - `users.module.ts`
      - `users.types.ts`
    - `orders/`
  - `app.module.ts` — Корневой модуль, импортирующий остальные
  - `main.ts` — Application.create и запуск
- `tsconfig.json`
- `package.json`
:::

## Структура монорепозитория {#monorepo-layout}

Для мультисервисных проектов придерживайтесь структуры, аналогичной монорепозиторию Omnitron:

:::filetree{title="my-monorepo/"}
- `apps/`
  - `api/` — Сервис Titan, доступный по HTTP/WS
  - `worker/` — Сервис Titan, доступный только по TCP
  - `web/` — Фронтенд на React (Prism + netron-react)
- `packages/`
  - `shared-types/` — Интерфейсы сервисов, общие для всех приложений
  - `shared-modules/` — Переиспользуемые модули Titan
- `pnpm-workspace.yaml`
- `turbo.json`
:::

### `pnpm-workspace.yaml` {#pnpm-workspaceyaml}

```yaml
packages:
  - apps/*
  - packages/*
```

### Совместное использование типов сервисов {#sharing-service-types}

Интерфейсы сервисов следует размещать в общем пакете, чтобы и серверная реализация, и клиентский вызов `queryInterface<T>()` работали с одним и тем же типом:

:::filetree{title="packages/shared-types/"}
- `src/`
  - `users.contract.ts` — `interface UsersContract { … }`
  - `orders.contract.ts`
- `package.json`
:::

Серверный класс реализует контракт; клиент параметризует им `queryInterface<UsersContract>()`.

## Конфигурация {#configuration}

Модуль `ConfigModule` в Titan считывает настройки из любой комбинации файлов, переменных окружения и переопределений, проходящих валидацию по схеме. Типичный проект:

:::filetree{title="my-app/"}
- `config/`
  - `default.yaml` — Значения по умолчанию, применяемые везде
  - `development.yaml` — Переопределения для локальной разработки
  - `production.yaml` — Переопределения для продакшена
- `src/`
  - `app.module.ts` — Корневой модуль и регистрация конфигурации
:::

См. [ConfigModule](../titan/modules/config.mdx), чтобы узнать об источниках конфигурации, валидации и приоритетах.

## Соглашения {#conventions}

- **Один модуль на ограниченный контекст.** Группируйте сервисы, репозитории и схемы по доменам, а не по слоям.
- **Контракты в общем пакете.** Следите, чтобы файлы `*.contract.ts` не содержали рантайм-импортов — тогда бандл браузера не подтянет серверный код.
- **Один `main.ts` на приложение.** Корневой файл запускает `Application.create`; он должен быть единственной точкой входа, выполняющей побочные эффекты во время импорта.
