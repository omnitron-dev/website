---
sidebar_position: 3
id: "uk/foundations/monorepo"
slug: "/uk/docs/foundations/monorepo"
title: "Структура монорепозиторію"
description: "Де розташовані супервізор, публічні пакети, завдання збірки та тести у вихідному репозиторії Omnitron."
locale: "uk"
canonicalId: "foundations/monorepo"
canonicalSha256: "465ea11dada4d0c3"
---

# Структура монорепозиторію {#monorepo-layout}

Дерево вихідного коду Omnitron за адресою <https://github.com/omnitron-dev/omni>.

:::filetree{title="omni/"}
- `apps/`
  - `omnitron/` — супервізор, CLI та площина керування
    - `webapp/` — Console, зареєстрована як окремий робочий простір (workspace)
- `packages/`
  - `titan/` — життєвий цикл застосунку, впровадження залежностей (DI) і ядро Netron
  - `titan-auth/` — автентифікація
  - `titan-cache/` — кешування
  - `titan-database/` — інтеграція з Kysely та міграції
  - `titan-discovery/` — виявлення сервісів
  - `titan-events/` — шина подій
  - `titan-health/` — індикатори стану (health indicators)
  - `titan-lock/` — розподілені блокування
  - `titan-lumen/` — авторизовані сервіси документів і довготривале редагування (durable authoring)
  - `titan-mailer/` — доставка електронної пошти
  - `titan-metrics/` — збір і збереження метрик
  - `titan-notifications/` — канали сповіщень
  - `titan-pm/` — керування процесами
  - `titan-ratelimit/` — обмеження частоти запитів (rate limiting)
  - `titan-redis/` — інтеграція з Redis
  - `titan-scheduler/` — заплановані завдання
  - `titan-storage/` — контракти та адаптери сховищ
  - `titan-telemetry-relay/` — надійна доставка телеметрії
  - `prism/` — спільні React-компоненти та дизайн-система
  - `lumen/` — збірки документації, CLI та генерація статичних сайтів
  - `lumen-ast/` — компілятор документів і вивід у HTML, Markdown та Typst
  - `lumen-ui/` — навігація по документації та інтерактивні компоненти
  - `lumen-migrate/` — інструменти міграції документації
  - `netron-browser/` — браузерний RPC-клієнт
  - `netron-http-core/` — спільні контракти HTTP-транспорту
  - `netron-protocol/` — спільний мережевий протокол (wire protocol)
  - `netron-react/` — інтеграція RPC із React
  - `access/` — спільні примітиви контролю доступу
  - `common/` — спільні утиліти
  - `cuid/` — унікальні ідентифікатори
  - `eventemitter/` — синхронні та асинхронні події
  - `msgpack/` — серіалізація MessagePack
  - `testing/` — допоміжні інструменти для тестування та адаптери середовища виконання
  - `kb/` — інструменти бази знань
- `.xec/` — команди репозиторію та релізів
- `pnpm-workspace.yaml` — робочі простори (workspaces) та політики залежностей
- `turbo.json` — граф завдань і конфігурація кешу
- `package.json` — точки входу репозиторію
:::

## Межі робочих просторів {#workspace-boundaries}

Файл `pnpm-workspace.yaml` оголошує три шаблони (glob) робочих просторів:

```yaml
packages:
  - apps/*
  - apps/omnitron/webapp
  - packages/*
```

Вебконсоль зареєстрована явно, оскільки вона розташована всередині дерева
застосунку `omnitron`, але є окремим робочим простором.

## Оркестрація збірки {#build-orchestration}

Xec оркеструє кваліфікацію репозиторію та релізи. Turbo забезпечує
граф завдань пакетів і кеш збірки, описані в `turbo.json`. Скрипти пакетів
залишаються доступними для точкової розробки:

```bash
pnpm build       # turbo build + turbo build:titan
pnpm test        # turbo test
pnpm lint        # eslint across apps/ + packages/
```

## Незалежність пакетів {#package-independence}

Кожен пакет у `packages/` постачається незалежно. Споживач підключає
лише те, що йому потрібно; нічого в `@omnitron-dev/titan` не імпортує
`@omnitron-dev/prism` і навпаки.

Модулі Titan оголошують власні залежності та вимоги до peer-залежностей. Обирайте
інтеграції, які потрібні застосунку; наприклад, `titan-cache` не
вимагає `titan-database`. Дивіться маніфест кожного пакета, щоб дізнатися його точний контракт.
