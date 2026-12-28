---
sidebar_position: 3
id: "ru/foundations/monorepo"
slug: "/ru/docs/foundations/monorepo"
title: "Структура монорепозитория"
description: "Найдите супервизор, публичные пакеты, задачи сборки и тесты в репозитории исходного кода Omnitron."
locale: "ru"
canonicalId: "foundations/monorepo"
canonicalSha256: "cc18448e529d02ce"
---

# Структура монорепозитория {#monorepo-layout}

Дерево исходного кода Omnitron находится по адресу <https://github.com/omnitron-dev/omni>.

:::filetree{title="omni/"}
- `apps/`
  - `omnitron/` — Супервизор, CLI и плоскость управления
    - `webapp/` — Console, зарегистрированная как отдельная рабочая область
- `packages/`
  - `titan/` — Жизненный цикл приложения, внедрение зависимостей и ядро Netron
  - `titan-auth/` — Аутентификация
  - `titan-cache/` — Кэширование
  - `titan-database/` — Интеграция с Kysely и миграции
  - `titan-discovery/` — Обнаружение сервисов
  - `titan-events/` — Шина событий
  - `titan-health/` — Индикаторы состояния
  - `titan-lock/` — Распределённые блокировки
  - `titan-lumen/` — Авторизованные сервисы документации и надёжное редактирование
  - `titan-mailer/` — Отправка электронной почты
  - `titan-metrics/` — Сбор и хранение метрик
  - `titan-notifications/` — Каналы уведомлений
  - `titan-pm/` — Управление процессами
  - `titan-ratelimit/` — Ограничение частоты запросов
  - `titan-redis/` — Интеграция с Redis
  - `titan-scheduler/` — Планировщик задач
  - `titan-storage/` — Контракты и адаптеры хранилища
  - `titan-telemetry-relay/` — Надёжная доставка телеметрии
  - `prism/` — Общие React-компоненты и дизайн-система
  - `lumen/` — Сборка документации, CLI и генерация статических сайтов
  - `lumen-ast/` — Компилятор документов и вывод в HTML, Markdown и Typst
  - `lumen-ui/` — Навигация по документации и интерактивные компоненты
  - `lumen-migrate/` — Инструменты миграции документации
  - `netron-browser/` — Браузерный RPC-клиент
  - `netron-http-core/` — Общие контракты HTTP-транспорта
  - `netron-protocol/` — Общий сетевой протокол
  - `netron-react/` — Интеграция RPC с React
  - `access/` — Общие примитивы контроля доступа
  - `common/` — Общие утилиты
  - `cuid/` — Уникальные идентификаторы
  - `eventemitter/` — Синхронные и асинхронные события
  - `msgpack/` — Сериализация MessagePack
  - `testing/` — Вспомогательные средства для тестирования и адаптеры среды выполнения
  - `kb/` — Инструменты базы знаний
- `tools/` — Внутренние инструменты репозитория (например, `tools/lint`)
- `.xec/` — Команды репозитория и релизов
- `pnpm-workspace.yaml` — Политики рабочих областей и зависимостей
- `turbo.json` — Граф задач и конфигурация кэша
- `package.json` — Точки входа репозитория
:::

## Границы рабочих областей {#workspace-boundaries}

`pnpm-workspace.yaml` объявляет четыре шаблона рабочих областей:

```yaml
packages:
  - apps/*
  - apps/omnitron/webapp
  - packages/*
  - tools/*
```

Веб-консоль зарегистрирована явно, поскольку она расположена внутри дерева приложения `omnitron`, но является отдельной рабочей областью.

## Оркестрация сборки {#build-orchestration}

Xec оркестрирует квалификацию репозитория и релизы. Turbo обеспечивает граф задач пакетов и кэш сборки, описанные в `turbo.json`. Скрипты отдельных пакетов остаются доступными для точечной разработки:

```bash
pnpm build       # turbo build + turbo build:titan
pnpm test        # turbo test
pnpm lint        # eslint across apps/ + packages/
```

## Независимость пакетов {#package-independence}

Каждый пакет в `packages/` поставляется независимо. Потребитель подключает только то, что ему нужно; ничто в `@omnitron-dev/titan` не импортирует `@omnitron-dev/prism`, и наоборот.

Модули Titan объявляют собственные зависимости и одноранговые (peer) требования. Выбирайте только те интеграции, которые нужны приложению: например, `titan-cache` не требует `titan-database`. Точный контракт каждого пакета смотрите в его манифесте.
