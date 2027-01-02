---
sidebar_position: 2
id: "ru/tutorial/scaffold"
slug: "/ru/docs/tutorial/scaffold"
title: "1. Создание каркаса"
description: "Пустая папка → рабочий монорепозиторий → приложение Titan «hello world»."
locale: "ru"
canonicalId: "tutorial/scaffold"
canonicalSha256: "06911835983a7146"
---

# Шаг 1 — Создание каркаса {#step-1-scaffold}

[Проверьте доступ к пакетам](../getting-started/package-registry.md#access) перед началом работы. Включите [настройку реестра](../getting-started/package-registry.md#pnpm) в файл рабочей области, который вы создадите ниже.

По итогам этого шага пустая папка превратится в рабочую область pnpm
с одним приложением Titan, которое отвечает «hello».

## Создание монорепозитория {#create-the-monorepo}

```bash
mkdir my-platform && cd my-platform
git init
echo "node_modules/" > .gitignore
echo "dist/" >> .gitignore
echo ".env" >> .gitignore
```

Инициализируйте рабочую область pnpm:

```bash
pnpm init
```

Отредактируйте сгенерированный `package.json`:

```json
{
  "name":    "my-platform",
  "packageManager": "pnpm@12.31.0",
  "private": true,
  "type":    "module",
  "scripts": {
    "dev":      "pnpm -F api dev",
    "build":    "pnpm -r build",
    "test":     "pnpm -r test"
  },
  "engines": { "node": ">=22.18.0" }
}
```

(`>=22.18.0` удовлетворяет минимальным требованиям к версиям Node.js для Titan `>=22`,
`netron-react` / `@omnitron-dev/testing` `>=22.12.0` и `@omnitron-dev/omnitron`
`>=22.14.0`; см. [Требования к установке](../getting-started/installation.md#prerequisites).)

Создайте `pnpm-workspace.yaml`:

```yaml
packages:
  - 'apps/*'
  - 'packages/*'
registries:
  https://registry.omnitron.dev/:
    scopes: ["@", "@omnitron-dev", "@xec-sh", "@kysera"]
```

Создайте корневой `tsconfig.json`:

```json
{
  "compilerOptions": {
    "target":                       "ES2022",
    "module":                       "ESNext",
    "moduleResolution":             "bundler",
    "strict":                       true,
    "esModuleInterop":              true,
    "skipLibCheck":                 true,
    "isolatedModules":              true,
    "experimentalDecorators":       true,
    "emitDecoratorMetadata":        true,
    "useDefineForClassFields":      false,
    "lib":                          ["ES2022"],
    "types":                        ["node"],
    "resolveJsonModule":            true,
    "allowImportingTsExtensions":   false
  }
}
```

Флаги декораторов обязательны для Titan.

## Создание первого приложения {#create-the-first-app}

```bash
mkdir -p apps/api/src
cd apps/api
```

`apps/api/package.json`:

```json
{
  "name":    "api",
  "private": true,
  "type":    "module",
  "main":    "dist/main.js",
  "scripts": {
    "dev":   "pnpm build && node --watch dist/main.js",
    "build": "tsc6 -p tsconfig.json",
    "start": "node dist/main.js"
  },
  "dependencies": {
    "@omnitron-dev/titan": "0.4.48"
  },
  "devDependencies": {
    "@types/node": "26.6.6",
    "@typescript/typescript6": "6.0.2"
  }
}
```

`apps/api/tsconfig.json`:

```json
{
  "extends": "../../tsconfig.json",
  "compilerOptions": {
    "outDir":  "./dist",
    "rootDir": "./src"
  },
  "include": ["src/**/*.ts"]
}
```

## Первое приложение Titan {#the-first-titan-app}

`apps/api/src/main.ts`:

```typescript
import { Application, Module, Service } from '@omnitron-dev/titan';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
import { Public } from '@omnitron-dev/titan/decorators';

// 1. A trivial service.
@Service('greetings@1.0.0')
class GreetingsService {
  @Public()
  async hello(name: string): Promise<string> {
    return `Hello, ${name}!`;
  }
}

// 2. Wire it in a module.
@Module({ providers: [GreetingsService] })
class AppModule {}

// 3. Boot.
const app = await Application.create(AppModule);
if (!app.netron) throw new Error('Netron is unavailable');
app.netron.registerTransport('http', () => new HttpTransport());
app.netron.registerTransportServer('http', {
  name: 'api',
  options: { port: 3001, host: '127.0.0.1' },
});
await app.start();
console.log('api ready on http://127.0.0.1:3001');

// Application installs graceful shutdown handlers by default.
```

Установка и запуск:

```bash
cd ../..
pnpm install
pnpm dev
```

Вы должны увидеть:

```
api ready on http://127.0.0.1:3001
```

Команда разработки компилирует декораторы вместе с их метаданными перед
запуском Node. Во втором терминале выполните `pnpm -F api exec tsc6 --watch`,
чтобы перекомпилировать изменения; Node перезапустится при обновлении
сгенерированного JavaScript.

## Проверка {#verify}

В другом терминале из корня рабочей области:

```bash
pnpm add -wD --save-exact @omnitron-dev/netron-browser@0.4.48
node --input-type=module <<'JS'
import { createClient } from '@omnitron-dev/netron-browser';
const client = createClient({ url: 'http://127.0.0.1:3001' });
try {
  await client.connect();
  console.log(await client.invoke('greetings@1.0.0', 'hello', ['World']));
} finally {
  await client.disconnect();
}
JS
```

Вывод:

```text
Hello, World!
```

Сигнатура сервиса прошла сквозь всю цепочку: серверный метод
`hello(name: string): Promise<string>` можно вызывать отовсюду, откуда
доступен порт `:3001`.

## Что только что произошло {#what-just-happened}

Последовательность запуска включает четыре явные зоны ответственности:

| Ваша строка | Что она запустила |
| ----------- | ----------------- |
| `@Service('greetings@1.0.0')` | Зарегистрировала класс как RPC-сервис Netron с идентификатором `greetings@1.0.0` |
| `@Public()` | Открыла метод по сети (по умолчанию: разрешён анонимный доступ) |
| `@Module({providers: [...]})` | Зарегистрировала класс в DI-контейнере |
| `Application.create` → регистрация транспортов → `app.start()` | Создаёт граф модулей, затем запускает хуки жизненного цикла и открывает зарегистрированный слушатель |

Эта настройка обеспечивает:
- RPC с явным идентификатором сервиса
- HTTP-запросы с JSON-полезной нагрузкой, как в [записанных вызовах](../getting-started/quickstart.md#inside-the-call)
- ✓ DI-контейнер
- ✓ Управление жизненным циклом
- ✓ Настройку корректного завершения работы

## Коммит {#commit}

```bash
git add .
git commit -m "step 1: scaffold pnpm workspace + first Titan app"
```

## Устранение неполадок {#troubleshooting}

| Симптом | Решение |
| ------- | ------- |
| `Cannot use import statement outside a module` | Убедитесь, что в `apps/api/package.json` указано `"type": "module"` |
| `Decorators are not valid here` | Проверьте наличие `experimentalDecorators` и `emitDecoratorMetadata` в `tsconfig.json` |
| `EADDRINUSE :::3001` | Порт 3001 занят другим процессом; выберите свободный порт в настройках сервера и клиента |
| Ошибки TypeScript в `@Service` | Снова выполните `pnpm install`; убедитесь, что пакет `@omnitron-dev/titan` разрешён корректно |
