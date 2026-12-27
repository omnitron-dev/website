---
sidebar_position: 1
id: "uk/intro"
slug: "/uk/docs/intro"
title: "Вступ"
description: "Виберіть посібник, перевірте запущений вузол, простежте за розгортанням або знайдіть публічний API."
locale: "uk"
canonicalId: "intro"
canonicalSha256: "d2e2f69bd6d8d16b"
---

# Початок роботи з Omnitron {#get-started-with-omnitron}

Створіть сервіс на TypeScript, підключіть клієнт або запускайте сервіси на власних машинах.
Почніть зі [швидкого старту](./getting-started/quickstart.md), щоб побачити, як клієнт викликає
`signals.read()` через HTTP. Запустіть приклад на власній машині за допомогою Node.js
і npm. Обліковий запис, база даних, Docker чи демон не потрібні.

## Виберіть точку старту {#choose-a-starting-point}

| Я хочу… | Почніть тут | Перевірте результат |
| --- | --- | --- |
| Встановити пакет | [Реєстр пакетів](./getting-started/package-registry.md) | Прочитайте конкретну версію Titan без входу в обліковий запис |
| Навчатися на практиці | [Посібник зі створення застосунку](./tutorial/index.md) | Викличте сервіс із клієнта на React |
| Перевірити запущений вузол | [Стан CLI](./omnitron/cli.md#check-a-running-node) | Звірте власника, збірку та дочірні процеси |
| Дослідити окремий стек | [Створити команду лише для читання](./omnitron/cli.md#inspect-one-stack) | Порівняйте працездатність застосунку з готовністю інфраструктури |
| Простежити за релізом | [Перевірки розгортання](./omnitron/cli.md#trace-a-deployment) | Перевірте вибраний реліз і кожне запущене покоління |
| Знайти пакет або символ | [Індекс API](./reference/api-index.mdx) | Порівняйте шлях імпорту та вихідний код із вашою збіркою |
| Вирішити, де запускати систему | [Приватність і володіння даними](./foundations/privacy.md) | Визначте кожне сховище даних і зовнішнє з'єднання |

## Стек {#the-stack}

[Titan](./titan/overview.md) запускає ваш сервіс. [Netron](./titan/netron.md) підключає його до
браузерного клієнта через HTTP або WebSocket.
[Prism](./frontend/prism/index.md) надає компоненти React.
[Lumen](./lumen/overview.md) публікує документацію.

[Супервізор Omnitron](./omnitron/overview.md) є необов'язковим. Він керує
процесами та інфраструктурою через CLI і Console.
[Дослідіть вузол](./omnitron/architecture.md), щоб простежити шлях команди через бекенд,
власника та guardian.

## Контракти по мережі {#contracts-across-the-wire}

Спільний тип TypeScript виявляє помилки, коли обидві сторони компілюються з тим самим
контрактом. Під час виконання [валідуйте вхідні дані](./titan/validation/overview.md),
[автентифікуйте клієнтів](./titan/netron/authentication.md) і
[версіонуйте сервіси](./titan/netron/services.md), які розгортаються незалежно.

## Додавайте можливості усвідомлено {#add-capabilities-deliberately}

Оберіть наступне завдання з [мапи розробника](./getting-started/developer-map.md).
Вона поєднує кожен посібник із конкретною перевіркою. Щоб дізнатися вимоги до життєвого циклу та конфігурацію
окремих пакетів, скористайтеся [мапою модулів Titan](./titan/modules/module-map.mdx).

## Перевіряйте статус реалізації перед упровадженням проєкту {#read-implementation-status-before-adopting-a-design}

**Design RFC** описує пропозицію. Наприклад,
[проєкт авторизації](./auth/index.md) охоплює більше, ніж
[ролі операторів](./omnitron/auth-rbac.md) супервізора. Перевірте [сумісність](./reference/compatibility.md)
та [примітки до релізу](./community/changelog.md) для версії, яку ви використовуєте.

## Робота з вихідним кодом {#work-from-source}

[Платформа](https://github.com/omnitron-dev/omni) та
[документація](https://github.com/omnitron-dev/website) мають окремі репозиторії.
У [посібнику з участі в розробці](./community/contributing.md) пояснюється, як перевірити обидва.
