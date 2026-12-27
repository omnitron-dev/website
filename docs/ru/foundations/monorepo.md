---
sidebar_position: 3
id: "ru/foundations/monorepo"
slug: "/ru/docs/foundations/monorepo"
title: "Структура монорепозитория"
description: "Расположение супервизора, публичных пакетов, задач сборки и тестов в исходном репозитории Omnitron."
locale: "ru"
canonicalId: "foundations/monorepo"
canonicalSha256: "465ea11dada4d0c3"
---

# Структура монорепозитория {#monorepo-layout}

Дерево исходного кода Omnitron находится по адресу <https://github.com/omnitron-dev/omni>.

:::filetree{title="omni/"}
- `apps/`
  - `omnitron/` — Супервизор, CLI и плоскость управления
    - `webapp/` — Консоль, зарегистрированная как отдельное рабочее пространство
- `packages/`
  - `titan/` — Жизненный цикл приложения, внедрение зависимостей и ядро Netron
  - `titan-auth/` — Аутентификация
  - `titan-cache/` — Кэширование
  - `titan-database/` — Интеграция с Kysely и миграции
  - `titan-discovery/` — Обнаружение сервисов
  - `titan-events/` — Шина событий
  - `titan-health/` — Индикаторы состояния
  - `titan-lock/` — Распределённые блокировки
  - `titan-lumen/` — Авторизованные сервисы документов и надёжное редактирование
  - `titan-mailer/` — Отправка электронной почты
  - `titan-metrics/` — Сбор и сохранение метрик
  - `titan-notifications/` — Каналы уведомлений
  - `titan-pm/` — Управление процессами
  - `titan-ratelimit/` — Ограничение частоты запросов
  - `titan-redis/` — Интеграция с Redis
  - `titan-scheduler/` — Запланированные задачи
  - `titan-storage/` — Контракты и адаптеры хранилищ
  - `titan-telemetry-relay/` — Надёжная доставка телеметрии
  - `prism/` — Общие компоненты React и дизайн-система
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
- `.xec/` — Команды репозитория и релизов
- `pnpm-workspace.yaml` — Политики рабочих пространств и зависимостей
- `turbo.json` — Граф задач и конфигурация кэша
- `package.json` — Точки входа репозитория
:::

## Границы рабочих пространств {#workspace-boundaries}

`pnpm-workspace.yaml` объявляет три glob-шаблона рабочих пространств:

```yaml
packages:
  - apps/*
  - apps/omnitron/webapp
  - packages/*
```

Веб-консоль зарегистрирована явно, поскольку она расположена внутри дерева
приложения `omnitron`, но представляет собой самостоятельное рабочее пространство.

## Оркестрация сборки {#build-orchestration}

Xec оркеструет квалификацию репозитория и выпуск релизов. Turbo предоставляет
граф задач пакетов и кэш сборки, объявленные в `turbo.json`. Скрипты отдельных
пакетов по-прежнему доступны для точечной разработки:

```bash
pnpm build       # turbo build + turbo build:titan
pnpm test        # turbo test
pnpm lint        # eslint across apps/ + packages/
```

## Независимость пакетов {#package-independence}

Каждый пакет в `packages/` поставляется независимо. Потребитель подключает
только то, что ему нужно; ни один модуль в `@omnitron-dev/titan` не импортирует
`@omnitron-dev/prism`, и наоборот.

Модули Titan объявляют собственные зависимости и требования к peer-зависимостям.
Выбирайте те интеграции, которые необходимы вашему приложению; например, `titan-cache`
не требует `titan-database`. Точный контракт каждого пакета указан в его манифесте.
