---
sidebar_position: 3
id: "uk/foundations/monorepo"
slug: "/uk/docs/foundations/monorepo"
title: "Структура монорепозиторію"
description: "Дізнайтеся, де в репозиторії коду Omnitron розташовані супервізор, публічні пакети, завдання збірки та тести."
locale: "uk"
canonicalId: "foundations/monorepo"
canonicalSha256: "cc18448e529d02ce"
---

# Структура монорепозиторію {#monorepo-layout}

Дерево вихідного коду Omnitron за адресою <https://github.com/omnitron-dev/omni>.

:::filetree{title="omni/"}
- `apps/`
  - `omnitron/` — Супервізор, CLI та площина керування
    - `webapp/` — Консоль, зареєстрована як окремий робочий простір
- `packages/`
  - `titan/` — Життєвий цикл застосунку, впровадження залежностей і ядро Netron
  - `titan-auth/` — Автентифікація
  - `titan-cache/` — Кешування
  - `titan-database/` — Інтеграція з Kysely та міграції
  - `titan-discovery/` — Виявлення сервісів
  - `titan-events/` — Шина подій
  - `titan-health/` — Індикатори стану здоров'я
  - `titan-lock/` — Розподілені блокування
  - `titan-lumen/` — Авторизовані сервіси документації та надійне створення контенту
  - `titan-mailer/` — Доставка електронної пошти
  - `titan-metrics/` — Збір і збереження метрик
  - `titan-notifications/` — Канали сповіщень
  - `titan-pm/` — Керування процесами
  - `titan-ratelimit/` — Обмеження частоти запитів
  - `titan-redis/` — Інтеграція з Redis
  - `titan-scheduler/` — Заплановані завдання
  - `titan-storage/` — Контракти та адаптери сховища
  - `titan-telemetry-relay/` — Надійна передача телеметрії
  - `prism/` — Спільні React-компоненти та дизайн-система
  - `lumen/` — Збірка документації, CLI та генерація статичних сайтів
  - `lumen-ast/` — Компілятор документів і виведення в HTML, Markdown та Typst
  - `lumen-ui/` — Навігація документацією та інтерактивні компоненти
  - `lumen-migrate/` — Інструменти міграції документації
  - `netron-browser/` — Браузерний RPC-клієнт
  - `netron-http-core/` — Спільні контракти HTTP-транспорту
  - `netron-protocol/` — Спільний мережевий протокол обміну даними
  - `netron-react/` — Інтеграція RPC із React
  - `access/` — Спільні примітиви контролю доступу
  - `common/` — Спільні утиліти
  - `cuid/` — Унікальні ідентифікатори
  - `eventemitter/` — Синхронні та асинхронні події
  - `msgpack/` — Серіалізація MessagePack
  - `testing/` — Допоміжні засоби для тестування та адаптери середовища виконання
  - `kb/` — Інструменти бази знань
- `tools/` — Внутрішній інструментарій репозиторію (наприклад, `tools/lint`)
- `.xec/` — Команди репозиторію та релізів
- `pnpm-workspace.yaml` — Політики робочих просторів і залежностей
- `turbo.json` — Граф завдань і конфігурація кешу
- `package.json` — Точки входу репозиторію
:::

## Межі робочих просторів {#workspace-boundaries}

`pnpm-workspace.yaml` оголошує чотири шаблони робочих просторів:

```yaml
packages:
  - apps/*
  - apps/omnitron/webapp
  - packages/*
  - tools/*
```

Вебконсоль зареєстрована явно, оскільки вона розташована в дереві застосунку `omnitron`, але є окремим робочим простором.

## Оркестрація збірки {#build-orchestration}

Xec оркеструє кваліфікацію репозиторію та релізи. Turbo забезпечує граф завдань пакетів і кеш збірки, описаний у `turbo.json`. Скрипти пакетів залишаються доступними для локалізованої розробки:

```bash
pnpm build       # turbo build + turbo build:titan
pnpm test        # turbo test
pnpm lint        # eslint across apps/ + packages/
```

## Незалежність пакетів {#package-independence}

Кожен пакет у `packages/` постачається незалежно. Споживач підключає лише те, що йому потрібно; ніщо в `@omnitron-dev/titan` не імпортує `@omnitron-dev/prism` і навпаки.

Модулі Titan самі оголошують власні залежності та peer-вимоги. Обирайте лише ті інтеграції, які потрібні вашому застосунку; наприклад, `titan-cache` не вимагає `titan-database`. Точний контракт кожного пакета дивіться в його маніфесті.
