---
id: "uk/frontend/prism/cli"
slug: "/uk/docs/frontend/prism/cli"
title: "CLI для компонентів"
description: "Ініціалізуйте, перевіряйте, копіюйте та супроводжуйте компоненти Prism за допомогою вбудованого CLI."
locale: "uk"
canonicalId: "frontend/prism/cli"
canonicalSha256: "b369b4af994aba3e"
---

# CLI для компонентів {#component-cli}

Виконуваний файл `prism` постачається разом із `@omnitron-dev/prism`. Використовуйте імпорт із пакета для компонентів, які ви хочете оновлювати разом із бібліотекою. Використовуйте CLI, коли вам потрібна локальна копія, вихідний код якої належить вашому застосунку.

У проєкті зі встановленим Prism:

```bash
pnpm exec prism init
pnpm exec prism list --components
pnpm exec prism add card
pnpm exec prism add block:auth-forms
pnpm exec prism doctor
```

Доступні команди: `init`, `add`, `remove`, `list`, `diff`, `update` та
`doctor` (`-v, --version` виводить `PRISM_VERSION`). Назви елементів є позиційними
аргументами для `add`; `component` не є проміжною підкомандою. Додавайте префікс
`block:` до назв блоків (наприклад, `block:auth-forms`) у `add`, `diff`, `update`
та `remove`. `init` створює `prism.config.json`, а `add` / `update` / `remove`
відстежують встановлені версії у `prism.lock.json`.

## Довідник команд {#command-reference}

| Команда | Призначення | Корисні параметри |
| --- | --- | --- |
| `init` | Ініціалізувати `prism.config.json` | `-d, --defaults`, `-y, --yes`, `--cwd` |
| `list` | Переглянути доступні елементи | `-c, --components`, `-b, --blocks`, `--category`, `--json` |
| `add [items...]` | Згенерувати локальні файли компонентів/блоків | `-a, --all`, `-p, --path`, `-i, --install`, `-o, --overwrite`, `-y, --yes`, `--cwd` |
| `diff [items...]` | Порівняти версії у файлі блокування та відсутні/зайві файли | `--cwd` |
| `update [items...]` | Перегенерувати встановлені елементи, версія яких змінилася | `-a, --all`, `-o, --overwrite`, `-y, --yes`, `--cwd` |
| `remove <items...>` | Видалити встановлені елементи | `-f, --force`, `-y, --yes`, `--cwd` |
| `doctor` | Діагностувати налаштування проєкту | `--cwd` |

Виконайте `pnpm exec prism <command> --help`, щоб дізнатися точні параметри для версії,
встановленої у вашому файлі блокування.

## Робота з локальними змінами {#work-with-local-changes}

Зафіксуйте в Git або іншим чином збережіть локальні зміни перед запуском `update` чи
`remove`:

- **`add`** генерує початкові файли компонентів/блоків у вашому проєкті та відмовляється
  замінювати наявний каталог, якщо не передано `-o, --overwrite`. Передавання
  `-i, --install` або `-y, --yes` автоматично встановлює npm-залежності вибраних
  елементів — перегляньте зміни в пакеті та файлі блокування разом із
  згенерованим вихідним кодом.
- **`diff`** перевіряє зафіксовані версії у `prism.lock.json`, а також відсутні чи
  зайві файли в кожному каталозі елемента (це не построкове порівняння патчів).
- **`update`** перегенеровує елементи, версія яких у файлі блокування відрізняється від реєстру
  CLI. Без `--overwrite` наявні файли спочатку копіюються до
  `.prism-backup/`; передавання `--overwrite` пропускає створення цієї резервної копії.
- **`remove`** безумовно видаляє каталог цільового елемента — навіть без
  `--force` або `--yes` вона **не** запитує підтвердження й не перевіряє наявність локальних змін у
  `v0.4.46`.

## Програмне використання {#programmatic-use}

`@omnitron-dev/prism/cli` експортує `createCli`, `cli`, окремі фабрики команд
(`initCommand`, `addCommand`, `removeCommand`, `listCommand`,
`diffCommand`, `updateCommand`, `doctorCommand`), `PRISM_VERSION`,
`DEFAULT_CONFIG`, `PrismConfigSchema` та типи `PrismConfig`. Це точка входу для
Node.js. Не включайте її до графа імпортів браузерного застосунку.

Для самих API компонентів зверніться до
[каталогу компонентів](./components.md), [блоків](./blocks.md) та
[макетів](./layouts.md). У [індексі API](../../reference/api-index.mdx)
перелічено оголошені точки входу пакетів.
