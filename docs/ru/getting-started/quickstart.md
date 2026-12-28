---
sidebar_position: 2
id: "ru/getting-started/quickstart"
slug: "/ru/docs/getting-started/quickstart"
title: "Быстрый старт"
description: "Скомпилируйте сервис Titan, подключите HTTP-транспорт и вызовите его из типизированного клиента."
locale: "ru"
canonicalId: "getting-started/quickstart"
canonicalSha256: "2ddf881942ec0c82"
---

# Ваш первый сервис {#your-first-service}

Запустите два процесса Node на своём ноутбуке. Один слушает `127.0.0.1:3000`.
Другой вызывает `signals.read()` и должен вывести `{ status: 'online' }`.

Вам понадобятся **Node.js 22+**, npm и два терминала. [Реестр разрешает публичное чтение](./package-registry.md#access).
Этот пример работает без базы данных, Docker и супервизора.

## Что происходит внутри вызова {#inside-the-call}

Клиент отправляет `POST`-запрос на `/netron/invoke`. Оба вызова ниже поступили
на один и тот же сервер. Переключайте версии, чтобы сравнить записанные ответы от SDK
0.4.42. Эта страница не отправляет никаких запросов на вашу машину.

<RequestTrace hydrate="visible" locale="ru" />

При обращении к `signals@1.0.0` сервер возвращает HTTP 200, и клиент получает
`{ status: 'online' }`. Если же запросить `signals@2.0.0`, сервер
вернёт HTTP 404. Имя метода корректно в обоих вызовах. Именно версия сервиса
определяет, дойдёт ли запрос до метода.

## 1. Создайте проект {#1-create-the-project}

```bash
mkdir signal-service
cd signal-service
npm init -y
npm pkg set type=module
npm config set registry=https://registry.omnitron.dev/ --location=project
npm install --save-exact @omnitron-dev/titan@0.4.42 @omnitron-dev/netron-browser@0.4.42
npm install -D --save-exact @typescript/typescript6@6.0.2 @types/node@26.6.6
mkdir src
```

Храните `package-lock.json` вместе с URL реестра проекта. Если у вас уже есть
рабочее пространство, проверьте [маршрутизацию областей (scope routing)](./package-registry.md#project). Создайте `tsconfig.json` в корне проекта.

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

Зафиксированный компилятор предоставляет `tsc6` и генерирует метаданные декораторов, которые использует Titan.
Встроенное в Node удаление типов TypeScript не компилирует эти декораторы.

## 2. Объявите сервис {#2-declare-the-service}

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

`@Service` задаёт сетевой идентификатор сервиса. `@Public()` открывает
метод для RPC-вызовов. В этом примере нет аутентификации и аргументов
метода; он предназначен для запуска на вашей локальной машине.

## 3. Зарегистрируйте модуль и транспорт {#3-register-the-module-and-transport}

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

Регистрируйте транспорты **до** вызова `app.start()`. Регистрация сохраняет конфигурацию
сервера; запуск открывает прослушивание порта и публикует экземпляры сервисов.
Приложение по умолчанию устанавливает обработчики корректного завершения работы.

Скомпилируйте и запустите:

```bash
npm exec -- tsc6
node dist/main.js
```

Не закрывайте этот терминал. Сообщение о готовности появится после завершения
запуска. Остановите процесс сочетанием клавиш Ctrl+C, когда закончите.

## 4. Выполните типизированный вызов {#4-make-a-typed-call}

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

Во втором терминале, из той же директории проекта:

```bash
npm exec -- tsc6
node dist/client.js
```

Ожидаемый вывод:

```text
{ status: 'online' }
```

Клиент импортирует только **тип** сервиса. Серверная реализация остаётся на сервере.

Чтобы воспроизвести ошибку 404, измените в клиенте только строку на `signals@2.0.0`,
скомпилируйте код заново и запустите клиент. Сервер должен оставаться запущенным. Верните
исходную версию и перезапустите клиент, чтобы убедиться в восстановлении работы. Остановите сервер
в первом терминале с помощью Ctrl+C.

## Если что-то пошло не так {#if-it-fails}

| Симптом | Что проверить |
| --- | --- |
| Отказано в доступе к пакету | [Проверьте URL реестра и правила областей](./package-registry.md#troubleshooting) перед повторной попыткой. |
| `EADDRINUSE` | Другой процесс уже занял порт 3000. Выберите свободный порт в обоих файлах. |
| Отказ в соединении (Connection refused) | Сначала запустите сервер и дождитесь сообщения о готовности. |
| Сервис не найден | Убедитесь в точном совпадении `signals@1.0.0` и регистрации класса как провайдера. |
| Ошибка компиляции декораторов | Используйте приведённую выше конфигурацию и компилируйте с помощью `tsc6`. |
| `Netron is unavailable` | Оставьте базовые модули Titan включёнными для этого примера. |

## Развитие сервиса {#extend-the-service}

Добавьте [валидацию](../titan/validation/overview.md) до приёма недоверенных
входных данных и [аутентификацию](../titan/netron/authentication.md) перед открытием
защищённых методов. Одни только типы не обеспечивают ни одну из этих границ безопасности.

Продолжите изучение с [жизненного цикла приложения](../titan/application/index.md),
[справочника по транспортам](../titan/netron/transports.md) или
[привязок для React](../frontend/netron/react.md).
