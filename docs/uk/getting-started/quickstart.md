---
sidebar_position: 2
id: "uk/getting-started/quickstart"
slug: "/uk/docs/getting-started/quickstart"
title: "Швидкий старт"
description: "Скомпілюйте сервіс Titan, прив'яжіть HTTP-транспорт і викличте його з типізованого клієнта."
locale: "uk"
canonicalId: "getting-started/quickstart"
canonicalSha256: "174707079b24c189"
---

# Ваш перший сервіс {#your-first-service}

Запустіть два процеси Node на своєму ноутбуці. Один слухає на `127.0.0.1:3000`.
Інший викликає `signals.read()` і має вивести `{ status: 'online' }`.

Вам знадобляться **Node.js 22+**, npm і два термінали. [Реєстр дозволяє публічне читання](./package-registry.md#access).
Цей приклад працює без бази даних, Docker чи супервізора.

## Що відбувається під час виклику {#inside-the-call}

Клієнт надсилає `POST`-запит на `/netron/invoke`. Обидва виклики нижче надійшли на
той самий сервер. Перемикайте версії, щоб порівняти записані відповіді від SDK
0.4.41. Ця сторінка не надсилає жодних запитів на вашу машину.

<RequestTrace hydrate="visible" locale="uk" />

Для `signals@1.0.0` сервер повертає HTTP 200, а клієнт отримує
`{ status: 'online' }`. Якщо натомість запросити `signals@2.0.0`, сервер
повертає HTTP 404. Назва методу коректна в обох викликах. Саме версія сервісу
визначає, чи дійде запит до методу.

## 1. Створіть проєкт {#1-create-the-project}

```bash
mkdir signal-service
cd signal-service
npm init -y
npm pkg set type=module
npm config set registry=https://registry.omnitron.dev/ --location=project
npm install --save-exact @omnitron-dev/titan@0.4.41 @omnitron-dev/netron-browser@0.4.41
npm install -D --save-exact @typescript/typescript6@6.0.2 @types/node@26.6.6
mkdir src
```

Зберігайте `package-lock.json` і URL реєстру проєкту разом. Для наявного
робочого простору перевірте [маршрутизацію областей](./package-registry.md#project). Створіть `tsconfig.json` у корені проєкту.

```json title="tsconfig.json"
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "rootDir": "src",
    "outDir": "dist",
    "strict": true,
    "skipLibCheck": true,
    "experimentalDecorators": true,
    "emitDecoratorMetadata": true,
    "useDefineForClassFields": false
  },
  "include": ["src/**/*.ts"]
}
```

Зафіксована версія компілятора надає `tsc6` і генерує метадані декораторів, які використовує Titan.
Вбудоване в Node видалення типів TypeScript не компілює ці декоратори.

## 2. Оголосіть сервіс {#2-declare-the-service}

```typescript title="src/signals.service.ts"
import { Service, Public } from '@omnitron-dev/titan/decorators';

@Service('signals@1.0.0')
export class SignalsService {
  @Public()
  async read(): Promise<{ status: string }> {
    return { status: 'online' };
  }
}
```

`@Service` надає сервісу його мережевий ідентифікатор. `@Public()` відкриває
метод для викликів RPC. У цьому прикладі немає автентифікації та аргументів;
він призначений для запуску на вашій локальній машині.

## 3. Зареєструйте модуль і транспорт {#3-register-the-module-and-transport}

```typescript title="src/main.ts"
import { Application, Module } from '@omnitron-dev/titan';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
import { SignalsService } from './signals.service.js';

@Module({ providers: [SignalsService] })
class AppModule {}

const app = await Application.create(AppModule);
const netron = app.netron;
if (!netron) throw new Error('Netron is unavailable');

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', {
  name: 'api',
  options: { host: '127.0.0.1', port: 3000 },
});

await app.start();
console.log('Signals service ready at http://127.0.0.1:3000');
```

Реєструйте транспорти **до** виклику `app.start()`. Реєстрація зберігає
конфігурацію сервера, а запуск відкриває слухача та оприлюднює екземпляри сервісів.
За замовчуванням застосунок встановлює обробники плавного завершення роботи.

Скомпілюйте та запустіть:

```bash
npm exec -- tsc6
node dist/main.js
```

Залиште цей термінал запущеним. Повідомлення про готовність з'явиться після завершення
запуску. Коли закінчите, зупиніть процес за допомогою Ctrl+C.

## 4. Виконайте типізований виклик {#4-make-a-typed-call}

```typescript title="src/client.ts"
import { createClient } from '@omnitron-dev/netron-browser';
import type { SignalsService } from './signals.service.js';

const client = createClient({ url: 'http://127.0.0.1:3000', transport: 'http' });
try {
  await client.connect();
  const signals = client.service<SignalsService>('signals@1.0.0');
  console.log(await signals.read());
} finally {
  await client.disconnect();
}
```

У другому терміналі, з тієї самої директорії проєкту:

```bash
npm exec -- tsc6
node dist/client.js
```

Очікуваний вивід:

```text
{ status: 'online' }
```

Клієнт імпортує лише **тип** сервісу. Бекенд-реалізація залишається на сервері.

Щоб відтворити помилку 404, змініть лише рядок на клієнті на `signals@2.0.0`,
знову скомпілюйте та запустіть клієнт. Сервер має залишатися запущеним. Поверніть
початкову версію та повторно запустіть клієнт, щоб перевірити відновлення роботи. Зупиніть сервер
у першому терміналі за допомогою Ctrl+C.

## Якщо щось не працює {#if-it-fails}

| Симптом | Перевірка |
| --- | --- |
| Відмова в доступі до пакета | [Перевірте URL реєстру та правила областей](./package-registry.md#troubleshooting) перед повторною спробою. |
| `EADDRINUSE` | Порт 3000 зайнятий іншим процесом. Оберіть вільний порт в обох файлах. |
| Відмовлено у з'єднанні | Спочатку запустіть сервер і переконайтеся, що з'явилося повідомлення про готовність. |
| Сервіс не знайдено | Точно вкажіть `signals@1.0.0` і зареєструйте клас як провайдер. |
| Помилка компіляції декораторів | Використовуйте наведену вище конфігурацію та компілюйте за допомогою `tsc6`. |
| `Netron is unavailable` | Для цього прикладу залиште базові модулі Titan увімкненими. |

## Розширення сервісу {#extend-the-service}

Додайте [валідацію](../titan/validation/overview.md), перш ніж приймати недовірені
вхідні дані, та [автентифікацію](../titan/netron/authentication.md), перш ніж відкривати
захищені методи. Самі лише типи не забезпечують жодної з цих меж.

Далі ознайомтеся з [життєвим циклом застосунку](../titan/application/index.md),
[довідником транспортів](../titan/netron/transports.md) або
[прив'язками для React](../frontend/netron/react.md).
